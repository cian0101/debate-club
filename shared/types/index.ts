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

export type Choice = 'yes' | 'no';

/** Who someone is to a stranger. */
export interface Identity {
  /** The country they chose to represent. Starts as the detected one. */
  country: Country;
  /**
   * Where their connection appears to be, if that differs and they allow it to be shown.
   * Null does not reveal which: someone hiding it looks the same as someone at home.
   */
  location: Country | null;
}

/** Below this many votes, a percentage would say more about luck than about opinion. */
export const MIN_VOTES_FOR_PERCENT = 30;

export interface PollResults {
  yes: number;
  no: number;
  /** Most votes first. The split stays null until there are enough votes to mean something. */
  countries: { country: Country; votes: number; yesPercent: number | null }[];
}

export interface Daily {
  /** The UTC date, which identifies the question being voted on. */
  day: string;
  question: string;
  endsInMs: number;
  myVote: Choice | null;
  /** Null until you have voted. */
  results: PollResults | null;
  yesterday: { question: string; yes: number; no: number } | null;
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
  you: Identity;
  opponent: Identity;
  opponentConnected: boolean;
  /** Increments on every topic change, so late topic requests can be recognised as stale. */
  round: number;
  question: Question;
  topicRequest: 'you' | 'opponent' | null;
  /** Nobody has said anything for a while, so a new question might help. */
  goneQuiet: boolean;
  /** How you both voted, while the topic is the daily question you were matched on. */
  votes: { you: Choice; opponent: Choice } | null;
}

export interface DebateSnapshot extends DebateStatus {
  messages: ChatMessage[];
}

export interface SessionReady {
  token: string;
  detected: Country;
  country: Country;
  showLocation: boolean;
  daily: Daily;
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
  /** Midnight UTC: a new question. Anyone still in the queue has been taken out of it. */
  'daily:new': (daily: Daily) => void;
  /** Sent only to people who have voted. */
  'daily:results': (p: { day: string; results: PollResults }) => void;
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
  'identity:set': (p: { country: string; showLocation: boolean }, ack: Ack<{ country: Country }>) => void;
  'daily:vote': (p: { day: string; choice: Choice }, ack: Ack<{ results: PollResults }>) => void;
  /** Matches you with the opposite vote, or with any vote if both sides accept `anyone`. */
  'queue:join': (p: { anyone: boolean }, ack: Ack) => void;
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
