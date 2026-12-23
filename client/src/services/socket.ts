import { io, type Socket } from 'socket.io-client';
import type { ClientToServerEvents, ServerToClientEvents } from '@shared';
import { readToken } from './token';

/** `country` is a development aid (?country=GB). The server ignores it in production. */
const country = new URLSearchParams(window.location.search).get('country') ?? undefined;

export const socket: Socket<ServerToClientEvents, ClientToServerEvents> = io({
  autoConnect: false,
  transports: ['websocket', 'polling'],
  // Without this, a network that blocks WebSockets never gets as far as the second one.
  tryAllTransports: true,
  reconnectionDelay: 500,
  reconnectionDelayMax: 3000,
  // A function, so that every reconnection sends the latest token.
  auth: (send) => send({ token: readToken(), country }),
});

export type Reply<T = object> = ({ ok: true } & T) | { ok: false; error: string };

/** Sends an event and always resolves, turning a lost connection into an ordinary failure. */
export async function request<T = object>(
  event: keyof ClientToServerEvents,
  payload?: object,
): Promise<Reply<T>> {
  const offline = { ok: false, error: 'No connection. Try again.' } as const;
  // Never queue events for later: by then they may belong to a debate that is over.
  if (!socket.connected) return offline;
  try {
    const args = payload ? [payload] : [];
    // The event map is checked at the call sites in useDebateClub; socket.io cannot infer it here.
    const emitter = socket.timeout(5000) as unknown as {
      emitWithAck(event: string, ...args: object[]): Promise<Reply<T>>;
    };
    return await emitter.emitWithAck(event, ...args);
  } catch {
    return offline;
  }
}
