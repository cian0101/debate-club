import type { Session } from '../sessions/SessionStore.ts';

interface Entry {
  session: Session;
  since: number;
  /** Willing to argue with someone who voted the same way. */
  anyone: boolean;
}

export interface MatchmakerOptions {
  sameCountryWaitMs: number;
  rematchWaitMs: number;
  onMatch: (a: Session, b: Session) => void;
}

/** FIFO queue: whoever has waited longest gets first pick of the available opponents. */
export class Matchmaker {
  /** Keyed by session id, which makes duplicate entries and self-matches impossible. */
  private readonly queue = new Map<string, Entry>();

  constructor(private readonly options: MatchmakerOptions) {}

  get size(): number {
    return this.queue.size;
  }

  has(session: Session): boolean {
    return this.queue.has(session.id);
  }

  /** Joining again only updates the preference, and keeps the place in the queue. */
  join(session: Session, anyone = false, now = Date.now()): void {
    if (session.debateId) return;
    const since = this.queue.get(session.id)?.since ?? now;
    this.queue.set(session.id, { session, since, anyone });
    this.run(now);
  }

  leave(session: Session): void {
    this.queue.delete(session.id);
  }

  /** For a new daily question, when the votes people queued with no longer count. */
  clear(): void {
    this.queue.clear();
  }

  /** Called on every join, and on a timer so that waiting periods can expire. */
  run(now = Date.now()): void {
    for (const entry of [...this.queue.values()]) {
      if (!this.queue.has(entry.session.id)) continue; // matched earlier in this pass
      const opponent = this.bestOpponent(entry, now);
      if (!opponent) continue;
      this.queue.delete(entry.session.id);
      this.queue.delete(opponent.session.id);
      this.options.onMatch(entry.session, opponent.session);
    }
  }

  private bestOpponent(entry: Entry, now: number): Entry | null {
    let best: Entry | null = null;
    let bestPenalty = Infinity;
    for (const other of this.queue.values()) {
      if (other === entry) continue;
      const penalty = this.penalty(entry, other, now);
      // Strictly lower, so that ties go to whoever has waited longest.
      if (penalty < bestPenalty) {
        best = other;
        bestPenalty = penalty;
      }
    }
    return best;
  }

  /** 0 is ideal, higher is a compromise, Infinity means not allowed (yet). */
  private penalty(a: Entry, b: Entry, now: number): number {
    if (a.session.blocked.has(b.session.id) || b.session.blocked.has(a.session.id)) return Infinity;

    const opposed = a.session.vote?.choice !== b.session.vote?.choice;
    if (!opposed && !(a.anyone && b.anyone)) return Infinity;

    const waited = now - Math.min(a.since, b.since);
    const sameCountry = a.session.country.code === b.session.country.code;
    const rematch =
      a.session.lastOpponentId === b.session.id || b.session.lastOpponentId === a.session.id;

    if (sameCountry && waited < this.options.sameCountryWaitMs) return Infinity;
    if (rematch && waited < this.options.rematchWaitMs) return Infinity;
    return (sameCountry ? 1 : 0) + (rematch ? 2 : 0) + (opposed ? 0 : 4);
  }
}
