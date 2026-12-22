import type { Server, Socket } from 'socket.io';
import type { ClientToServerEvents, ServerToClientEvents } from '@shared';
import type { Config } from '../config.ts';
import type { DebateManager, Result } from '../debates/DebateManager.ts';
import type { Matchmaker } from '../matchmaking/Matchmaker.ts';
import { clientIp, countryFromIp, parseCountry } from '../sessions/country.ts';
import type { Session, SessionStore } from '../sessions/SessionStore.ts';
import { parse } from './validate.ts';

export type AppServer = Server<ClientToServerEvents, ServerToClientEvents>;
type AppSocket = Socket<ClientToServerEvents, ServerToClientEvents>;

interface Dependencies {
  io: AppServer;
  config: Config;
  sessions: SessionStore;
  matchmaker: Matchmaker;
  debates: DebateManager;
}

const TOO_FAST = { ok: false, error: 'Too many requests. Try again in a moment.' } as const;
const INVALID = { ok: false, error: 'That request was not valid.' } as const;

export function registerSockets({ io, config, sessions, matchmaker, debates }: Dependencies): void {
  io.on('connection', (socket) => {
    const session = identify(socket);
    attach(session, socket);
    listen(session, socket);
  });

  function identify(socket: AppSocket): Session {
    const { token, country } = socket.handshake.auth as Record<string, unknown>;
    const override = config.allowCountryOverride ? parseCountry(country) : null;

    const existing = sessions.find(token);
    if (existing) {
      // Never change someone's country in the middle of a debate.
      if (override && !existing.debateId) existing.country = override;
      return existing;
    }
    return sessions.create(
      override ?? countryFromIp(clientIp(socket.request, config.trustProxyHops)),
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
    socket.emit('session:ready', {
      token: session.token,
      country: session.country,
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
    const nothing = () => ({});

    socket.on(
      'queue:join',
      handle(nothing, () => {
        if (session.debateId) return { ok: false, error: 'You are already in a debate.' };
        matchmaker.join(session);
        return { ok: true };
      }),
    );
    socket.on(
      'queue:leave',
      handle(nothing, () => {
        matchmaker.leave(session);
        return { ok: true };
      }),
    );
    socket.on(
      'message:send',
      handle(parse.message, (p) => debates.sendMessage(session, p.debateId, p.clientId, p.text)),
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
