import type { EventEmitter } from 'node:events';
import type { IncomingMessage } from 'node:http';
import type { Server, Socket } from 'socket.io';
import type { ClientToServerEvents, ServerToClientEvents } from '@shared';
import type { Config } from '../config.ts';
import type { DailyPoll } from '../daily/DailyPoll.ts';
import type { DebateManager, Result } from '../debates/DebateManager.ts';
import type { Matchmaker } from '../matchmaking/Matchmaker.ts';
import { clientIp, countryFromIp, parseCountry } from '../sessions/country.ts';
import type { Session, SessionStore } from '../sessions/SessionStore.ts';
import { ConnectionLimit } from './connectionLimit.ts';
import { messageProblem } from './messageFilter.ts';
import { TokenBucket } from './rateLimit.ts';
import { parse } from './validate.ts';

export type AppServer = Server<ClientToServerEvents, ServerToClientEvents>;
type AppSocket = Socket<ClientToServerEvents, ServerToClientEvents>;

interface Dependencies {
  io: AppServer;
  config: Config;
  sessions: SessionStore;
  poll: DailyPoll;
  matchmaker: Matchmaker;
  debates: DebateManager;
}

type RawConnection = EventEmitter & { request: IncomingMessage; close(discard: boolean): void };

/** Browsers always say which page is asking. Other websites may not use this server. */
export function isOwnPage({ headers }: IncomingMessage, { production }: Config): boolean {
  if (!production || !headers.origin) return true;
  const host = URL.canParse(headers.origin) ? new URL(headers.origin).host : null;
  return host !== null && (host === headers.host || host === headers['x-forwarded-host']);
}

const TOO_FAST = { ok: false, error: 'Too many requests. Try again in a moment.' } as const;
const INVALID = { ok: false, error: 'That request was not valid.' } as const;

export function registerSockets({ io, config, sessions, poll, matchmaker, debates }: Dependencies): void {
  const limit = new ConnectionLimit();
  setInterval(() => limit.sweep(), 60_000).unref();
  // Checked before anything is set up, so that a refusal costs next to nothing.
  io.engine.opts.allowRequest = (req, callback) => {
    const allowed =
      io.engine.clientsCount < config.maxConnections &&
      isOwnPage(req, config) &&
      !limit.isFull(clientIp(req, config));
    callback(allowed ? null : 'refused', allowed);
  };
  // Counted from the raw connection, so that one which never says hello counts too.
  io.engine.on('connection', (raw: RawConnection) => {
    const close = limit.open(clientIp(raw.request, config));
    if (close) raw.once('close', close);
    else raw.close(true);
  });

  io.on('connection', (socket) => {
    // Far beyond what the app can send. Includes the events that skip the limiter below.
    const flood = new TokenBucket(100, 40);
    socket.use((_event, next) => {
      if (flood.take()) next();
      else socket.disconnect(true);
    });
    const session = identify(socket);
    attach(session, socket);
    listen(session, socket);
  });

  function identify(socket: AppSocket): Session {
    const { token, country } = socket.handshake.auth as Record<string, unknown>;
    const override = config.allowCountryOverride ? parseCountry(country) : null;

    const existing = sessions.find(token);
    if (existing) {
      if (override && override.code !== existing.detected.code && !existing.debateId) {
        existing.detected = existing.country = override;
      }
      return existing;
    }
    return sessions.create(
      override ?? countryFromIp(clientIp(socket.request, config)),
    );
  }

  function attach(session: Session, socket: AppSocket): void {
    const previous = session.socketId ? io.sockets.sockets.get(session.socketId) : undefined;
    session.socketId = socket.id;
    if (previous) {
      // One live connection per session: the newest tab wins.
      previous.emit('session:replaced');
      previous.disconnect(true);
      matchmaker.leave(session);
    }
    debates.handleReconnect(session);
    if (poll.voteOf(session)) void socket.join(poll.day);
    socket.emit('session:ready', {
      token: session.token,
      detected: session.detected,
      country: session.country,
      showLocation: session.showLocation,
      daily: poll.stateFor(session),
      online: sessions.onlineCount,
      debate: debates.snapshotFor(session),
      missedEnd: session.missedEnd,
    });
    session.missedEnd = null;
  }

  function listen(session: Session, socket: AppSocket): void {
    /** Rate limits, validates and acknowledges an event, so that no handler can forget to. */
    const handle =
      <P>(parser: (payload: unknown) => P | null, run: (payload: P) => Result | Promise<Result>) =>
      async (...args: unknown[]) => {
        const last = args.at(-1);
        const ack = typeof last === 'function' ? (last as (result: Result) => void) : () => {};
        if (session.socketId !== socket.id) return; // replaced by a newer tab
        if (!session.eventLimit.take()) return ack(TOO_FAST);
        const payload = parser(args[0]);
        if (payload === null) return ack(INVALID);
        try {
          ack(await run(payload));
        } catch (error) {
          console.error('Socket handler failed:', error);
          ack({ ok: false, error: 'Something went wrong on our side. Try again.' });
        }
      };
    socket.on(
      'identity:set',
      handle(parse.identity, ({ country, showLocation }) => {
        if (session.debateId) return { ok: false, error: 'You cannot change country during a debate.' };
        poll.changeCountry(session, country);
        session.country = country;
        session.showLocation = showLocation;
        return { ok: true, country };
      }),
    );
    socket.on(
      'daily:vote',
      handle(parse.vote, ({ day, choice }) => {
        if (day !== poll.day) return { ok: false, error: 'That question has closed. Here is the new one.' };
        poll.vote(session, choice);
        void socket.join(poll.day);
        return { ok: true, results: poll.results() };
      }),
    );
    socket.on(
      'queue:join',
      handle(parse.queue, ({ anyone }) => {
        if (session.debateId) return { ok: false, error: 'You are already in a debate.' };
        if (!poll.voteOf(session)) return { ok: false, error: 'Vote first, then argue.' };
        matchmaker.join(session, anyone);
        return { ok: true };
      }),
    );
    socket.on(
      'queue:leave',
      handle(() => ({}), () => {
        matchmaker.leave(session);
        return { ok: true };
      }),
    );
    socket.on(
      'message:send',
      handle(parse.message, (p) => {
        const problem = messageProblem(p.text);
        if (problem) return { ok: false, error: problem };
        return debates.sendMessage(session, p.debateId, p.clientId, p.text);
      }),
    );
    socket.on(
      'typing',
      handle(parse.typing, (p) => {
        debates.setTyping(session, p.debateId, p.typing);
        return { ok: true };
      }),
    );
    socket.on(
      'topic:request',
      handle(parse.topicRequest, (p) => debates.requestTopic(session, p.debateId, p.round)),
    );
    socket.on(
      'topic:respond',
      handle(parse.topicResponse, (p) =>
        debates.respondToTopic(session, p.debateId, p.round, p.accept),
      ),
    );
    // Leaving must always work, so these skip the rate limiter. They are cheap and idempotent.
    socket.on('debate:resign', (payload, ack) => {
      const p = parse.debate(payload);
      const result = p ? debates.resign(session, p.debateId) : INVALID;
      if (typeof ack === 'function') ack(result);
    });
    socket.on('opponent:block', (payload, ack) => {
      const p = parse.debate(payload);
      const result = p ? debates.block(session, p.debateId) : INVALID;
      if (typeof ack === 'function') ack(result);
    });
    socket.on(
      'opponent:report',
      handle(parse.report, (p) => debates.report(session, p.debateId, p.reason)),
    );

    socket.on('disconnect', () => {
      if (session.socketId !== socket.id) return; // a newer tab already took over
      session.socketId = null;
      session.disconnectedAt = Date.now();
      matchmaker.leave(session);
      debates.handleDisconnect(session);
    });
  }
}
