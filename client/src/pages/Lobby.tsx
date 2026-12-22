import { Button } from '../components/Button';
import { Versus } from '../components/Versus';
import type { State } from '../hooks/state';
import type { Actions } from '../hooks/useDebateClub';

/** Landing page and searching state: the same two sides, with the opponent still to be decided. */
export function Lobby({ state, actions }: { state: State; actions: Actions }) {
  const { country, online, searching, connection, notice } = state;
  const connected = connection === 'online';

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex items-center justify-between gap-4 px-4 py-4 sm:px-8">
        <p className="wide text-lg font-extrabold">Debate Club</p>
        <p className="text-sm text-muted" aria-live="polite">
          {connected && online !== null
            ? `${online.toLocaleString()} online now`
            : connection === 'offline'
              ? 'Reconnecting…'
              : 'Connecting…'}
        </p>
      </header>

      <main className="flex flex-1 flex-col">
        <Versus
          you={country}
          opponent={null}
          opponentLabel={searching ? 'Searching…' : 'Anyone, anywhere'}
        />
        <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center gap-6 px-5 py-10 text-center sm:py-14">
          {searching ? (
            <>
              <h1 className="wide text-3xl font-extrabold text-balance sm:text-5xl" role="status">
                Finding someone who disagrees with you
              </h1>
              <p className="max-w-md text-lg text-muted">
                {connected
                  ? 'Looking for another country first. The debate starts as soon as we find someone.'
                  : 'Connection lost. We will put you back in the queue as soon as it returns.'}
              </p>
              <Button onClick={actions.cancelSearch} className="px-8">
                Cancel
              </Button>
            </>
          ) : (
            <>
              <h1 className="wide text-4xl font-extrabold text-balance sm:text-6xl">
                The world disagrees with you.
              </h1>
              <p className="max-w-lg text-lg text-pretty text-muted">
                Get matched with a stranger from another country and argue about one question, live.
                No account, no names. Just your flag.
              </p>
              {notice && (
                <p role="alert" className="font-medium text-them">
                  {notice}
                </p>
              )}
              <Button
                look="primary"
                onClick={actions.findOpponent}
                disabled={!connected}
                className="wide min-h-14 px-10 text-lg"
              >
                Find opponent
              </Button>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
