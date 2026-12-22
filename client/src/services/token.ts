const KEY = 'debate-club:token';
let inMemory: string | undefined;

/**
 * In production the token is shared by all tabs, so one browser is one participant and cannot be
 * matched with itself. In development every tab gets its own, so two windows can debate.
 */
const storage = () => (import.meta.env.DEV ? window.sessionStorage : window.localStorage);

export function readToken(): string | undefined {
  try {
    return storage().getItem(KEY) ?? inMemory;
  } catch {
    return inMemory; // storage can be blocked; the session then lasts until the page is closed
  }
}

export function saveToken(token: string): void {
  inMemory = token;
  try {
    storage().setItem(KEY, token);
  } catch {
    // Already kept in memory.
  }
}
