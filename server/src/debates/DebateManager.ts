import { randomUUID } from 'node:crypto';
import type {
  ChatMessage,
  Choice,
  DebateSnapshot,
  DebateStatus,
  EndReason,
  ReportReason,
  ServerToClientEvents,
} from '@shared';
import { nextTopic, questionFor, type Topic } from '../questions/QuestionEngine.ts';
import { publicIdentity, type Session } from '../sessions/SessionStore.ts';
import { nextKind, type Pace } from './pacing.ts';
import type { QuestionStats } from './QuestionStats.ts';
import type { ReportSink } from './reports.ts';

const REPORTED_MESSAGES = 30;
/** After a "no", the same person has to wait this long before asking again. */
const TOPIC_REQUEST_COOLDOWN_MS = 5_000;

interface StoredMessage {
  id: number;
  /** Session id of the author, or null for system messages. */
  from: string | null;
  text: string;
  at: number;
  clientId?: string;
}

interface Participant {
  session: Session;
  connected: boolean;
  graceTimer?: NodeJS.Timeout;
  topicRequestsFrom: number;
}

interface Debate {
  id: string;
  participants: [Participant, Participant];
  topic: Topic;
  /** The daily question they were matched on, and how each session voted. */
  daily: { topicId: string; votes: Map<string, Choice> } | null;
  usedTopics: Set<string>;
  pace: Pace;
  /** On the current topic: how often the speaker has changed, and who spoke last. */
  turns: number;
  lastSpeaker: string | null;
  /** Set when the conversation has gone quiet, and a new question might help. */
  quiet: boolean;
  quietTimer?: NodeJS.Timeout;
  round: number;
  /** Session id of whoever is waiting for an answer. */
  topicRequestBy: string | null;
  messages: StoredMessage[];
  nextMessageId: number;
  ended: boolean;
  reportedBy: Set<string>;
}

export type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string };

/** Delivers an event to a session's live socket, if it has one. */
export type Emit = <E extends keyof ServerToClientEvents>(
  session: Session,
  event: E,
  ...args: Parameters<ServerToClientEvents[E]>
) => void;

export interface DebateManagerOptions {
  emit: Emit;
  report: ReportSink;
  stats: QuestionStats;
  quietAfterMs: number;
  reconnectGraceMs: number;
  messageHistoryLimit: number;
  reportWindowMs: number;
}

const fail = (error: string) => ({ ok: false, error }) as const;
const OVER = fail('This debate is over.');

/**
 * Owns every debate. All methods take the authenticated session and work out the debate from it,
 * so a client can never act on a room it does not belong to.
 */
export class DebateManager {
  private readonly debates = new Map<string, Debate>();

  constructor(private readonly options: DebateManagerOptions) {}

  /** Debates in memory, including ended ones still inside the report window. */
  get size(): number {
    return this.debates.size;
  }

  /**
   * Opens on today's question if the two disagree about it, or on one about their countries if
   * not. `reserved` topics are kept out of the debate, so that tomorrow's stays a surprise.
   */
  start(a: Session, b: Session, today: Topic, reserved: string[] = []): void {
    if (a === b || a.debateId || b.debateId) throw new Error('Session cannot join this debate');
    const usedTopics = new Set([today.id, ...reserved]);
    const opposed = a.vote && b.vote && a.vote.choice !== b.vote.choice;
    const debate: Debate = {
      id: randomUUID(),
      participants: [
        { session: a, connected: true, topicRequestsFrom: 0 },
        { session: b, connected: true, topicRequestsFrom: 0 },
      ],
      topic: opposed ? today : nextTopic(usedTopics, null, a.country.code, b.country.code, 'country'),
      daily: opposed
        ? { topicId: today.id, votes: new Map([[a.id, a.vote!.choice], [b.id, b.vote!.choice]]) }
        : null,
      usedTopics,
      pace: { hadCountry: !opposed, good: 0 },
      turns: 0,
      lastSpeaker: null,
      quiet: false,
      round: 1,
      topicRequestBy: null,
      messages: [],
      nextMessageId: 1,
      ended: false,
      reportedBy: new Set(),
    };
    this.debates.set(debate.id, debate);
    this.awaitQuiet(debate);
    for (const [session, opponent] of [[a, b], [b, a]] as const) {
      session.debateId = session.lastDebateId = debate.id;
      session.lastOpponentId = opponent.id;
      session.missedEnd = null;
    }
    for (const { session } of debate.participants) {
      this.options.emit(session, 'debate:started', this.snapshot(debate, session));
    }
  }

  snapshotFor(session: Session): DebateSnapshot | null {
    const debate = session.debateId ? this.debates.get(session.debateId) : undefined;
    return debate && !debate.ended ? this.snapshot(debate, session) : null;
  }

  // --- Conversation -------------------------------------------------------------------------

  sendMessage(
    session: Session,
    debateId: string,
    clientId: string,
    text: string,
  ): Result<{ message: ChatMessage }> {
    const debate = this.active(session, debateId);
    if (!debate) return OVER;

    // A retry of something that did arrive: confirm it again, but do not post it twice.
    const duplicate = debate.messages.find((m) => m.from === session.id && m.clientId === clientId);
    if (duplicate) return { ok: true, message: this.viewMessage(duplicate, session) };

    if (!session.messageLimit.take()) return fail('Slow down a little, then try again.');

    const message = this.append(debate, session.id, text, clientId);
    if (debate.lastSpeaker !== session.id) debate.turns += 1;
    debate.lastSpeaker = session.id;
    this.awaitQuiet(debate);
    const opponent = this.opponentOf(debate, session).session;
    this.options.emit(opponent, 'debate:message', {
      debateId,
      message: this.viewMessage(message, opponent),
    });
    return { ok: true, message: this.viewMessage(message, session) };
  }

  setTyping(session: Session, debateId: string, typing: boolean): void {
    const debate = this.active(session, debateId);
    if (!debate) return;
    if (typing) this.awaitQuiet(debate);
    this.options.emit(this.opponentOf(debate, session).session, 'debate:typing', { debateId, typing });
  }

  // --- Topic changes ------------------------------------------------------------------------

  requestTopic(session: Session, debateId: string, round: number): Result {
    const debate = this.active(session, debateId);
    if (!debate) return OVER;
    if (round !== debate.round) return fail('The topic has already changed.');
    if (debate.topicRequestBy === session.id) return { ok: true }; // duplicate click
    // Both sides asked: that is mutual agreement.
    if (debate.topicRequestBy) return this.changeTopic(debate);

    const me = this.participant(debate, session);
    if (Date.now() < me.topicRequestsFrom) {
      return fail('Your opponent just said no. Give it a few seconds.');
    }
    debate.topicRequestBy = session.id;
    debate.quiet = false;
    this.broadcastStatus(debate);
    return { ok: true };
  }

  respondToTopic(session: Session, debateId: string, round: number, accept: boolean): Result {
    const debate = this.active(session, debateId);
    if (!debate) return OVER;
    if (round !== debate.round) return fail('The topic has already changed.');
    if (!debate.topicRequestBy) return fail('There is no topic request to answer.');
    if (debate.topicRequestBy === session.id) return fail('Only your opponent can answer that.');
    if (accept) return this.changeTopic(debate);

    debate.topicRequestBy = null;
    this.opponentOf(debate, session).topicRequestsFrom = Date.now() + TOPIC_REQUEST_COOLDOWN_MS;
    this.awaitQuiet(debate);
    this.broadcastStatus(debate);
    this.announce(debate, 'Topic change declined. Carry on.');
    return { ok: true };
  }

  private changeTopic(debate: Debate): Result {
    const [a, b] = debate.participants;
    const { pace, wanted } = nextKind(debate.pace, debate.turns);
    this.options.stats.record(debate.topic.id, debate.turns);
    debate.pace = pace;
    debate.turns = 0;
    debate.lastSpeaker = null;
    debate.topic = nextTopic(
      debate.usedTopics,
      debate.topic,
      a.session.country.code,
      b.session.country.code,
      wanted,
    );
    this.awaitQuiet(debate);
    debate.round += 1;
    debate.topicRequestBy = null;
    a.topicRequestsFrom = b.topicRequestsFrom = 0;
    this.broadcastStatus(debate);
    this.announce(debate, `New topic: ${debate.topic.subject}`);
    return { ok: true };
  }

  // --- Leaving ------------------------------------------------------------------------------

  resign(session: Session, debateId: string): Result {
    const debate = this.active(session, debateId);
    if (!debate) return OVER;
    this.end(debate, session, 'you-resigned', 'opponent-resigned');
    return { ok: true };
  }

  /** Works during a debate, which it ends, and for a while afterwards. */
  block(session: Session, debateId: string): Result {
    const debate = this.recent(session, debateId);
    if (!debate) return fail('This debate can no longer be found.');
    session.blocked.add(this.opponentOf(debate, session).session.id);
    if (!debate.ended) this.end(debate, session, 'you-left', 'opponent-left');
    return { ok: true };
  }

  async report(session: Session, debateId: string, reason: ReportReason): Promise<Result> {
    const debate = this.recent(session, debateId);
    if (!debate) return fail('This debate can no longer be reported.');
    const reported = this.opponentOf(debate, session).session;
    const messages = debate.messages
      .filter((m) => m.from !== null)
      .slice(-REPORTED_MESSAGES)
      .map((m) => ({
        author: m.from === session.id ? ('reporter' as const) : ('reported' as const),
        text: m.text,
      }));

    // Leave first. Getting away from abuse must not depend on the report being saved.
    this.block(session, debateId);
    if (debate.reportedBy.has(session.id)) return { ok: true };
    if (!session.reportLimit.take()) {
      return fail('You are out of the debate and they are blocked. That is a lot of reports, so this one was not saved.');
    }
    debate.reportedBy.add(session.id);
    try {
      await this.options.report({
        at: new Date().toISOString(),
        reason,
        topicId: debate.topic.id,
        reporterCountry: session.country.code,
        reportedCountry: reported.country.code,
        reportedSession: reported.id,
        messages,
      });
      return { ok: true };
    } catch (error) {
      debate.reportedBy.delete(session.id);
      console.error('Could not save report:', error);
      return fail('You are out of the debate and they are blocked, but the report was not saved.');
    }
  }

  // --- Connection changes -------------------------------------------------------------------

  handleDisconnect(session: Session): void {
    const debate = session.debateId ? this.debates.get(session.debateId) : undefined;
    if (!debate || debate.ended) return;
    const me = this.participant(debate, session);
    if (!me.connected) return;
    me.connected = false;
    me.graceTimer = setTimeout(
      () => this.end(debate, session, 'you-disconnected', 'opponent-disconnected'),
      this.options.reconnectGraceMs,
    );
    const opponent = this.opponentOf(debate, session).session;
    this.options.emit(opponent, 'debate:typing', { debateId: debate.id, typing: false });
    this.options.emit(opponent, 'debate:status', this.status(debate, opponent));
  }

  handleReconnect(session: Session): void {
    const debate = session.debateId ? this.debates.get(session.debateId) : undefined;
    if (!debate || debate.ended) return;
    const me = this.participant(debate, session);
    clearTimeout(me.graceTimer);
    if (me.connected) return;
    me.connected = true;
    const opponent = this.opponentOf(debate, session).session;
    this.options.emit(opponent, 'debate:status', this.status(debate, opponent));
  }

  private end(debate: Debate, actor: Session, forActor: EndReason, forOpponent: EndReason): void {
    if (debate.ended) return;
    debate.ended = true;
    clearTimeout(debate.quietTimer);
    this.options.stats.record(debate.topic.id, debate.turns);
    debate.topicRequestBy = null;
    for (const { session, graceTimer } of debate.participants) {
      clearTimeout(graceTimer);
      const reason = session === actor ? forActor : forOpponent;
      session.debateId = null;
      if (session.socketId) this.options.emit(session, 'debate:ended', { debateId: debate.id, reason });
      else session.missedEnd = reason;
    }
    // Keep the conversation just long enough for it to be reported, then forget it.
    setTimeout(() => this.debates.delete(debate.id), this.options.reportWindowMs).unref();
  }

  // --- Helpers ------------------------------------------------------------------------------

  /** The session's own active debate, provided the event was meant for it. */
  private active(session: Session, debateId: string): Debate | null {
    if (!session.debateId || session.debateId !== debateId) return null;
    const debate = this.debates.get(session.debateId);
    return debate && !debate.ended ? debate : null;
  }

  private recent(session: Session, debateId: string): Debate | null {
    if (!session.lastDebateId || session.lastDebateId !== debateId) return null;
    return this.debates.get(session.lastDebateId) ?? null;
  }

  private participant(debate: Debate, session: Session): Participant {
    const [a, b] = debate.participants;
    return a.session === session ? a : b;
  }

  private opponentOf(debate: Debate, session: Session): Participant {
    const [a, b] = debate.participants;
    return a.session === session ? b : a;
  }

  /** Starts the wait for a silence again, and withdraws any suggestion already showing. */
  private awaitQuiet(debate: Debate): void {
    clearTimeout(debate.quietTimer);
    if (debate.quiet) {
      debate.quiet = false;
      this.broadcastStatus(debate);
    }
    debate.quietTimer = setTimeout(() => {
      const bothHere = debate.participants.every((p) => p.connected);
      if (debate.ended || debate.topicRequestBy || !bothHere) return;
      debate.quiet = true;
      this.broadcastStatus(debate);
    }, this.options.quietAfterMs);
  }

  private append(debate: Debate, from: string | null, text: string, clientId?: string): StoredMessage {
    const message: StoredMessage = { id: debate.nextMessageId++, from, text, at: Date.now(), clientId };
    debate.messages.push(message);
    if (debate.messages.length > this.options.messageHistoryLimit) debate.messages.shift();
    return message;
  }

  private announce(debate: Debate, text: string): void {
    const message = this.append(debate, null, text);
    for (const { session } of debate.participants) {
      this.options.emit(session, 'debate:message', {
        debateId: debate.id,
        message: this.viewMessage(message, session),
      });
    }
  }

  private broadcastStatus(debate: Debate): void {
    for (const { session } of debate.participants) {
      this.options.emit(session, 'debate:status', this.status(debate, session));
    }
  }

  // Views translate internal ids into "you" and "opponent", so no session id ever leaves the server.

  private viewMessage(message: StoredMessage, reader: Session): ChatMessage {
    const { id, text, at, from, clientId } = message;
    if (from === null) return { id, author: 'system', text, at };
    if (from === reader.id) return { id, author: 'you', text, at, clientId };
    return { id, author: 'opponent', text, at };
  }

  private status(debate: Debate, reader: Session): DebateStatus {
    const opponent = this.opponentOf(debate, reader);
    const by = debate.topicRequestBy;
    const votes = debate.daily?.topicId === debate.topic.id ? debate.daily.votes : null;
    return {
      debateId: debate.id,
      you: publicIdentity(reader),
      opponent: publicIdentity(opponent.session),
      opponentConnected: opponent.connected,
      round: debate.round,
      question: questionFor(debate.topic, reader.country, opponent.session.country),
      topicRequest: by === null ? null : by === reader.id ? 'you' : 'opponent',
      goneQuiet: debate.quiet,
      votes: votes && { you: votes.get(reader.id)!, opponent: votes.get(opponent.session.id)! },
    };
  }

  private snapshot(debate: Debate, reader: Session): DebateSnapshot {
    return {
      ...this.status(debate, reader),
      messages: debate.messages.map((m) => this.viewMessage(m, reader)),
    };
  }
}
