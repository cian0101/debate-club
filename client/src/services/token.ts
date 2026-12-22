const KEY = 'debate-club:token';
let inMemory: string | undefined;

/**
 * Kept only for as long as the tab is open: long enough to survive a refresh in the middle of a
 * debate, and gone by the next visit. Every visit is a new stranger.
 */
export function readToken(): string | undefined {
  try {
    return window.sessionStorage.getItem(KEY) ?? inMemory;
  } catch {
    return inMemory; // storage can be blocked; the session then lasts until the page is closed
  }
}

export function saveToken(token: string): void {
  inMemory = token;
  try {
    window.sessionStorage.setItem(KEY, token);
  } catch {
    // Already kept in memory.
  }
}
