import type {
  ChatMessage,
  Choice,
  Country,
  Daily,
  DebateSnapshot,
  DebateStatus,
  EndReason,
  Identity,
  PollResults,
  SessionReady,
} from '@shared';
import { UNKNOWN_COUNTRY } from '@shared';

export interface LocalMessage {
  key: string;
  /** Null until the server has accepted it. */
  id: number | null;
  author: ChatMessage['author'];
  text: string;
  state: 'sent' | 'sending' | 'failed';
  error?: string;
}

export interface LocalDebate extends DebateStatus {
  messages: LocalMessage[];
  opponentTyping: boolean;
  /** "lost" means the server no longer knows this debate, for example after a restart. */
  ended: EndReason | 'lost' | null;
}

/** The daily question, with its deadline as a time on this device's clock. */
export type LocalDaily = Daily & { endsAt: number };

export interface State {
  connection: 'connecting' | 'online' | 'offline' | 'replaced';
  detected: Country | null;
  country: Country | null;
  showLocation: boolean;
  daily: LocalDaily | null;
  online: number | null;
  searching: boolean;
  /** Searching for anyone, and not only for the opposite vote. */
  anyone: boolean;
  debate: LocalDebate | null;
  notice: string | null;
}

export const initialState: State = {
  connection: 'connecting',
  detected: null,
  country: null,
  showLocation: true,
  daily: null,
  online: null,
  searching: false,
  anyone: false,
  debate: null,
  notice: null,
};

export type Action =
  | { type: 'ready'; ready: SessionReady }
  | { type: 'offline' }
  | { type: 'replaced' }
  | { type: 'connecting' }
  | { type: 'online'; count: number }
  | { type: 'search'; anyone: boolean }
  | { type: 'identity'; country: Country; showLocation: boolean }
  | { type: 'daily'; daily: Daily }
  | { type: 'voted'; choice: Choice; results: PollResults }
  | { type: 'results'; day: string; results: PollResults }
  | { type: 'home'; notice?: string }
  | { type: 'notice'; notice: string | null }
  | { type: 'started'; debate: DebateSnapshot }
  | { type: 'status'; status: DebateStatus }
  | { type: 'typing'; debateId: string; typing: boolean }
  | { type: 'received'; debateId: string; message: ChatMessage }
  | { type: 'sending'; debateId: string; key: string; text: string }
  | { type: 'sent'; debateId: string; key: string; message: ChatMessage }
  | { type: 'failed'; debateId: string; key: string; error: string }
  | { type: 'ended'; debateId: string; reason: EndReason };

const localDaily = (daily: Daily): LocalDaily => ({ ...daily, endsAt: Date.now() + daily.endsInMs });

/** What a stranger will see, by the same rule the server uses. */
export function myIdentity({ country, detected, showLocation }: State): Identity | null {
  if (!country || !detected) return null;
  const differs = detected.code !== country.code && detected.code !== UNKNOWN_COUNTRY.code;
  return { country, location: differs && showLocation ? detected : null };
}

const fromServer = (message: ChatMessage): LocalMessage => ({
  key: message.clientId ?? `m${message.id}`,
  id: message.id,
  author: message.author,
  text: message.text,
  state: 'sent',
});

/** Server order, with anything not yet accepted at the end. */
const inOrder = (messages: LocalMessage[]) =>
  [...messages].sort((a, b) => (a.id ?? Infinity) - (b.id ?? Infinity) || 0);

function resume(snapshot: DebateSnapshot, previous: LocalDebate | null): LocalDebate {
  const messages = snapshot.messages.map(fromServer);
  if (previous?.debateId === snapshot.debateId) {
    const known = new Set(messages.map((m) => m.key));
    // Keep what we were sending when the connection dropped, so that it can be retried.
    for (const m of previous.messages) {
      if (m.state === 'sent' || known.has(m.key)) continue;
      messages.push({ ...m, state: 'failed', error: m.error ?? 'Not sent.' });
    }
  }
  return { ...snapshot, messages, opponentTyping: false, ended: null };
}

const MISSED_END: Partial<Record<EndReason, string>> = {
  'you-disconnected': 'You were away too long, so your last debate ended.',
  'opponent-resigned': 'Your opponent resigned while you were away.',
  'opponent-left': 'Your opponent left while you were away.',
  'opponent-disconnected': 'Your opponent disconnected while you were away.',
};

function onReady(state: State, ready: SessionReady): State {
  const { detected, country, showLocation, daily, online, debate, missedEnd } = ready;
  const next: State = {
    ...state,
    connection: 'online',
    detected,
    country,
    showLocation,
    daily: localDaily(daily),
    online,
    // After a restart the server has forgotten the vote, and without one there is no queue.
    searching: state.searching && daily.myVote !== null,
  };
  if (debate) {
    return { ...next, searching: false, notice: null, debate: resume(debate, state.debate) };
  }
  if (state.debate && !state.debate.ended) {
    return { ...next, debate: { ...state.debate, opponentTyping: false, ended: missedEnd ?? 'lost' } };
  }
  return missedEnd ? { ...next, notice: MISSED_END[missedEnd] ?? null } : next;
}

/** Applies a change only if it is about the debate on screen. */
function inDebate(
  state: State,
  debateId: string,
  change: (debate: LocalDebate) => Partial<LocalDebate>,
): State {
  if (state.debate?.debateId !== debateId) return state;
  return { ...state, debate: { ...state.debate, ...change(state.debate) } };
}

export function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'ready':
      return onReady(state, action.ready);
    case 'offline':
      return state.connection === 'replaced' ? state : { ...state, connection: 'offline' };
    case 'replaced':
      return { ...state, connection: 'replaced', searching: false };
    case 'connecting':
      return { ...state, connection: 'connecting' };
    case 'online':
      return { ...state, online: action.count };
    case 'search':
      return { ...state, searching: true, anyone: action.anyone, debate: null, notice: null };
    case 'identity':
      return { ...state, country: action.country, showLocation: action.showLocation };
    case 'daily':
      return {
        ...state,
        daily: localDaily(action.daily),
        searching: false,
        notice: state.searching ? 'A new question just opened. Vote to keep arguing.' : state.notice,
      };
    case 'voted':
      if (!state.daily) return state;
      return { ...state, daily: { ...state.daily, myVote: action.choice, results: action.results } };
    case 'results':
      if (state.daily?.day !== action.day) return state;
      return { ...state, daily: { ...state.daily, results: action.results } };
    case 'home':
      return { ...state, searching: false, debate: null, notice: action.notice ?? null };
    case 'notice':
      return { ...state, notice: action.notice };
    case 'started':
      return { ...state, searching: false, notice: null, debate: resume(action.debate, null) };
    case 'status':
      return inDebate(state, action.status.debateId, () => action.status);
    case 'typing':
      return inDebate(state, action.debateId, () => ({ opponentTyping: action.typing }));
    case 'received':
      return inDebate(state, action.debateId, (d) => {
        const message = fromServer(action.message);
        if (d.messages.some((m) => m.id === message.id)) return {};
        return {
          messages: inOrder([...d.messages, message]),
          opponentTyping: message.author === 'opponent' ? false : d.opponentTyping,
        };
      });
    case 'sending':
      return inDebate(state, action.debateId, (d) => ({
        messages: [
          ...d.messages.filter((m) => m.key !== action.key),
          { key: action.key, id: null, author: 'you', text: action.text, state: 'sending' },
        ],
      }));
    case 'sent':
      return inDebate(state, action.debateId, (d) => ({
        messages: inOrder(
          d.messages.map((m) => (m.key === action.key ? fromServer(action.message) : m)),
        ),
      }));
    case 'failed':
      return inDebate(state, action.debateId, (d) => ({
        messages: d.messages.map((m) =>
          m.key === action.key && m.state === 'sending'
            ? { ...m, state: 'failed', error: action.error }
            : m,
        ),
      }));
    case 'ended':
      return inDebate(state, action.debateId, () => ({
        ended: action.reason,
        opponentTyping: false,
        topicRequest: null,
      }));
  }
}
