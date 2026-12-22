import type {
  ChatMessage,
  Country,
  DebateSnapshot,
  DebateStatus,
  EndReason,
  SessionReady,
} from '@shared';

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

export interface State {
  connection: 'connecting' | 'online' | 'offline' | 'replaced';
  country: Country | null;
  online: number | null;
  searching: boolean;
  debate: LocalDebate | null;
  notice: string | null;
}

export const initialState: State = {
  connection: 'connecting',
  country: null,
  online: null,
  searching: false,
  debate: null,
  notice: null,
};

export type Action =
  | { type: 'ready'; ready: SessionReady }
  | { type: 'offline' }
  | { type: 'replaced' }
  | { type: 'connecting' }
  | { type: 'online'; count: number }
  | { type: 'search' }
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

function onReady(state: State, { country, online, debate, missedEnd }: SessionReady): State {
  const next: State = { ...state, connection: 'online', country, online };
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
      return { ...state, searching: true, debate: null, notice: null };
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
