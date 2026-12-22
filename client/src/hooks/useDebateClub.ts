import { useEffect, useMemo, useReducer, useRef } from 'react';
import type { ChatMessage, Choice, Country, PollResults, ReportReason } from '@shared';
import { request, socket } from '../services/socket';
import { saveToken } from '../services/token';
import { initialState, reducer } from './state';

/** Longer than the interval at which a typing opponent renews the signal. */
const TYPING_EXPIRES_MS = 5000;

const newId = () =>
  // randomUUID only exists on secure origins, which excludes testing on a phone over the LAN.
  crypto.randomUUID?.() ??
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');

/** The whole client-side application state. The server decides; this mirrors it. */
export function useDebateClub() {
  const [state, dispatch] = useReducer(reducer, initialState);
  const latest = useRef(state);
  latest.current = state;

  useEffect(() => {
    let typingTimer: number | undefined;
    let retryTimer: number | undefined;

    socket.on('session:ready', (ready) => {
      saveToken(ready.token);
      // Losing the connection drops you from the queue, so get back in it.
      if (latest.current.searching && !ready.debate && ready.daily.myVote) {
        void request('queue:join', { anyone: latest.current.anyone });
      }
      dispatch({ type: 'ready', ready });
    });
    socket.on('session:replaced', () => dispatch({ type: 'replaced' }));
    socket.on('connect_error', () => {
      dispatch({ type: 'offline' });
      // Refused by the server, which socket.io takes as final. Ask again, without hurrying.
      if (!socket.active) retryTimer = window.setTimeout(() => socket.connect(), 10_000);
    });
    socket.on('disconnect', (reason) => {
      dispatch({ type: 'offline' });
      // socket.io does not retry by itself when the server closed the connection.
      if (reason === 'io server disconnect') {
        retryTimer = window.setTimeout(() => {
          if (latest.current.connection !== 'replaced') socket.connect();
        }, 1000);
      }
    });
    socket.on('online', (count) => dispatch({ type: 'online', count }));
    socket.on('daily:new', (daily) => dispatch({ type: 'daily', daily }));
    socket.on('daily:results', (p) => dispatch({ type: 'results', ...p }));
    socket.on('debate:started', (debate) => dispatch({ type: 'started', debate }));
    socket.on('debate:status', (status) => dispatch({ type: 'status', status }));
    socket.on('debate:message', (p) => dispatch({ type: 'received', ...p }));
    socket.on('debate:ended', (p) => dispatch({ type: 'ended', ...p }));
    socket.on('debate:typing', (p) => {
      dispatch({ type: 'typing', ...p });
      window.clearTimeout(typingTimer);
      if (p.typing) {
        typingTimer = window.setTimeout(
          () => dispatch({ type: 'typing', debateId: p.debateId, typing: false }),
          TYPING_EXPIRES_MS,
        );
      }
    });

    socket.connect();
    return () => {
      window.clearTimeout(typingTimer);
      window.clearTimeout(retryTimer);
      socket.off();
      socket.disconnect();
    };
  }, []);

  const actions = useMemo(() => {
    const debateId = () => latest.current.debate?.debateId ?? '';
    const round = () => latest.current.debate?.round ?? 0;
    /** Performs a request and shows the reason if it is refused. */
    const attempt = async (...args: Parameters<typeof request>) => {
      dispatch({ type: 'notice', notice: null });
      const reply = await request(...args);
      if (!reply.ok) dispatch({ type: 'notice', notice: reply.error });
      return reply.ok;
    };

    const deliver = async (key: string, text: string) => {
      const id = debateId();
      dispatch({ type: 'sending', debateId: id, key, text });
      const reply = await request<{ message: ChatMessage }>('message:send', {
        debateId: id,
        clientId: key,
        text,
      });
      if (reply.ok) dispatch({ type: 'sent', debateId: id, key, message: reply.message });
      else dispatch({ type: 'failed', debateId: id, key, error: reply.error });
    };

    return {
      async vote(choice: Choice) {
        dispatch({ type: 'notice', notice: null });
        const day = latest.current.daily?.day;
        const reply = await request<{ results: PollResults }>('daily:vote', { day, choice });
        if (reply.ok) dispatch({ type: 'voted', choice, results: reply.results });
        else dispatch({ type: 'notice', notice: reply.error });
      },
      async setIdentity(code: string, showLocation: boolean) {
        const reply = await request<{ country: Country }>('identity:set', { country: code, showLocation });
        if (reply.ok) dispatch({ type: 'identity', country: reply.country, showLocation });
        else dispatch({ type: 'notice', notice: reply.error });
      },
      async findOpponent(anyone = false) {
        dispatch({ type: 'search', anyone });
        const reply = await request('queue:join', { anyone });
        if (!reply.ok && socket.connected) dispatch({ type: 'home', notice: reply.error });
      },
      cancelSearch() {
        dispatch({ type: 'home' });
        void request('queue:leave');
      },
      goHome: () => dispatch({ type: 'home' }),
      send: (text: string) => deliver(newId(), text),
      /** Reuses the id, so a message that did get through is not posted twice. */
      retry: (key: string, text: string) => deliver(key, text),
      setTyping(typing: boolean) {
        if (socket.connected) socket.emit('typing', { debateId: debateId(), typing });
      },
      requestTopic: () => attempt('topic:request', { debateId: debateId(), round: round() }),
      answerTopic: (accept: boolean) =>
        attempt('topic:respond', { debateId: debateId(), round: round(), accept }),
      resign: () => attempt('debate:resign', { debateId: debateId() }),
      block: () => attempt('opponent:block', { debateId: debateId() }),
      report: (reason: ReportReason) =>
        attempt('opponent:report', { debateId: debateId(), reason }),
      useThisTab() {
        dispatch({ type: 'connecting' });
        socket.connect();
      },
    };
  }, []);

  return { state, actions };
}

export type Actions = ReturnType<typeof useDebateClub>['actions'];
