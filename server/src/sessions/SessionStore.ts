import { randomBytes, randomUUID } from 'node:crypto';
import type { Country, EndReason } from '@shared';
import { TokenBucket } from '../sockets/rateLimit.ts';

export interface Session {
  /** Internal identifier. Never sent to any client. */
  readonly id: string;
  /** Secret held by the owner's browser. */
  readonly token: string;
  country: Country;
  /** Id of the live socket, or null while disconnected. */
  socketId: string | null;
  disconnectedAt: number;
  /** The active debate. A session can only ever be in one. */
  debateId: string | null;
  /** Most recent debate, active or ended, so it can be reported just after it ends. */
  lastDebateId: string | null;
  lastOpponentId: string | null;
  blocked: Set<string>;
  missedEnd: EndReason | null;
  readonly eventLimit: TokenBucket;
  readonly messageLimit: TokenBucket;
}

const TOKEN_PATTERN = /^[\w-]{43}$/;

export class SessionStore {
  private readonly byToken = new Map<string, Session>();
  private readonly byId = new Map<string, Session>();

  constructor(private readonly ttlMs: number) {}

  /** Looks up a client-supplied token. Anything malformed, unknown or expired gives undefined. */
  find(token: unknown): Session | undefined {
    if (typeof token !== 'string' || !TOKEN_PATTERN.test(token)) return undefined;
    return this.byToken.get(token);
  }

  get(id: string): Session | undefined {
    return this.byId.get(id);
  }

  create(country: Country): Session {
    const session: Session = {
      id: randomUUID(),
      token: randomBytes(32).toString('base64url'),
      country,
      socketId: null,
      disconnectedAt: Date.now(),
      debateId: null,
      lastDebateId: null,
      lastOpponentId: null,
      blocked: new Set(),
      missedEnd: null,
      eventLimit: new TokenBucket(30, 10),
      messageLimit: new TokenBucket(6, 1),
    };
    this.byToken.set(session.token, session);
    this.byId.set(session.id, session);
    return session;
  }

  get onlineCount(): number {
    let count = 0;
    for (const session of this.byId.values()) if (session.socketId) count++;
    return count;
  }

  get size(): number {
    return this.byId.size;
  }

  /** Forgets sessions that have been gone longer than the TTL. */
  sweep(now = Date.now()): void {
    for (const session of this.byId.values()) {
      if (session.socketId || session.debateId) continue;
      if (now - session.disconnectedAt < this.ttlMs) continue;
      this.byToken.delete(session.token);
      this.byId.delete(session.id);
      for (const other of this.byId.values()) other.blocked.delete(session.id);
    }
  }
}
