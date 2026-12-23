import { existsSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import express from 'express';
import { Server } from 'socket.io';
import { PROJECT_ROOT, type Config } from './config.ts';
import { DailyPoll } from './daily/DailyPoll.ts';
import { DebateManager, type Emit } from './debates/DebateManager.ts';
import { QuestionStats } from './debates/QuestionStats.ts';
import { fileReportSink, type ReportSink } from './debates/reports.ts';
import { Matchmaker } from './matchmaking/Matchmaker.ts';
import { SessionStore } from './sessions/SessionStore.ts';
import { registerSockets, type AppServer } from './sockets/registerSockets.ts';

const CSP = [
  "default-src 'self'",
  "connect-src 'self' ws: wss:",
  "img-src 'self' data:",
  "style-src 'self' 'unsafe-inline'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'",
].join('; ');

export function createApp(config: Config, report: ReportSink = fileReportSink(config.reportsFile)) {
  const app = express();
  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.setHeader('Content-Security-Policy', CSP);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    if (config.production) res.setHeader('Strict-Transport-Security', 'max-age=31536000');
    if (!config.allowIndexing) res.setHeader('X-Robots-Tag', 'noindex');
    next();
  });
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  const clientDir = path.join(PROJECT_ROOT, 'client/dist');
  if (config.production) {
    if (!existsSync(clientDir)) throw new Error('No client build found. Run "npm run build" first.');
    // File names under /assets change with their content, so they never go stale.
    app.use('/assets', express.static(path.join(clientDir, 'assets'), { immutable: true, maxAge: '1y' }));
    app.use(express.static(clientDir, { extensions: ['html'] }));
  }

  const httpServer = createServer(app);
  const io: AppServer = new Server(httpServer, {
    serveClient: false,
    maxHttpBufferSize: 16 * 1024,
    // Quicker than the defaults, so that a dead connection is noticed within about 18 seconds.
    pingInterval: 10_000,
    pingTimeout: 8_000,
    connectTimeout: 10_000,
  });

  const sessions = new SessionStore(config.sessionTtlMs);
  const emit: Emit = (session, event, ...args) => {
    if (session.socketId) io.sockets.sockets.get(session.socketId)?.emit(event, ...args);
  };
  const stats = new QuestionStats(config.statsFile || null);
  const debates = new DebateManager({ ...config, emit, report, stats });
  const poll = new DailyPoll();
  const matchmaker = new Matchmaker({
    ...config,
    onMatch: (a, b) => debates.start(a, b, poll.topic, [poll.tomorrow.id]),
  });
  registerSockets({ io, config, sessions, poll, matchmaker, debates });

  let lastOnline = -1;
  const timers = [
    setInterval(() => matchmaker.run(), 500),
    setInterval(() => sessions.sweep(), 30_000),
    setInterval(() => stats.save(), 60_000),
    setInterval(() => {
      // Once a second at most, however quickly people come and go.
      const online = sessions.onlineCount;
      if (online !== lastOnline) io.emit('online', online);
      lastOnline = online;

      const closing = poll.day;
      if (poll.rollover()) {
        matchmaker.clear();
        io.socketsLeave(closing);
        io.emit('daily:new', poll.stateFor(null));
      } else if (poll.takeChanged()) {
        io.to(poll.day).emit('daily:results', { day: poll.day, results: poll.results() });
      }
    }, 1_000),
  ];

  return {
    httpServer,
    sessions,
    poll,
    stats,
    debates,
    matchmaker,
    async close() {
      timers.forEach(clearInterval);
      stats.save();
      await io.close();
    },
  };
}
