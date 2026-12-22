/** Contract shared by client and server. Types plus the few limits both sides enforce. */

export const MAX_MESSAGE_LENGTH = 1000;

/** Placeholder used when geolocation fails. "XX" is reserved by ISO 3166 for private use. */
export const UNKNOWN_COUNTRY: Country = { code: 'XX', name: 'Unknown country' };

export const REPORT_REASONS = ['hate', 'harassment', 'sexual', 'spam', 'other'] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

export interface Country {
  code: string;
  name: string;
}

export interface Question {
  category: string;
  /** Neutral name of the underlying topic. Identical for both participants. */
  subject: string;
  /** The prompt as worded for this participant. */
  text: string;
}

export interface ChatMessage {
  /** Server-assigned, increasing within a debate. */
  id: number;
  author: 'you' | 'opponent' | 'system';
  text: string;
  at: number;
  /** Only on your own messages: the id your client generated when sending. */
  clientId?: string;
}

export type EndReason =
  | 'you-resigned'
  | 'opponent-resigned'
  | 'you-left' // you blocked or reported your opponent
  | 'opponent-left' // they blocked or reported you; deliberately vague
  | 'you-disconnected'
  | 'opponent-disconnected';

export interface DebateStatus {
  debateId: string;
  you: Country;
  opponent: Country;
  opponentConnected: boolean;
  /** Increments on every topic change, so late topic requests can be recognised as stale. */
  round: number;
  question: Question;
  topicRequest: 'you' | 'opponent' | null;
}

export interface DebateSnapshot extends DebateStatus {
  messages: ChatMessage[];
}

export interface SessionReady {
  token: string;
  country: Country;
  online: number;
  /** The debate you are still part of, if any. */
  debate: DebateSnapshot | null;
  /** Why your last debate ended, if that happened while you were away. */
  missedEnd: EndReason | null;
}

export type Ack<T = object> = (result: ({ ok: true } & T) | { ok: false; error: string }) => void;

export interface ServerToClientEvents {
  'session:ready': (p: SessionReady) => void;
  /** The same session was opened elsewhere; this connection is about to close. */
  'session:replaced': () => void;
  online: (count: number) => void;
  'debate:started': (p: DebateSnapshot) => void;
  'debate:status': (p: DebateStatus) => void;
  'debate:message': (p: { debateId: string; message: ChatMessage }) => void;
  'debate:typing': (p: { debateId: string; typing: boolean }) => void;
  'debate:ended': (p: { debateId: string; reason: EndReason }) => void;
}

/**
 * `debateId` is never used to choose a room. The server always acts on the debate the session
 * belongs to, and uses the id only to reject events meant for a debate that is already over.
 */
export interface ClientToServerEvents {
  'queue:join': (ack: Ack) => void;
  'queue:leave': (ack: Ack) => void;
  'message:send': (
    p: { debateId: string; clientId: string; text: string },
    ack: Ack<{ message: ChatMessage }>,
  ) => void;
  typing: (p: { debateId: string; typing: boolean }) => void;
  'topic:request': (p: { debateId: string; round: number }, ack: Ack) => void;
  'topic:respond': (p: { debateId: string; round: number; accept: boolean }, ack: Ack) => void;
  'debate:resign': (p: { debateId: string }, ack: Ack) => void;
  'opponent:block': (p: { debateId: string }, ack: Ack) => void;
  'opponent:report': (p: { debateId: string; reason: ReportReason }, ack: Ack) => void;
}
