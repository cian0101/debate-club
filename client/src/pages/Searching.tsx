import { useEffect } from 'react';
import { Button } from '../components/Button';
import { FaceOff } from '../components/FaceOff';
import { Header } from '../components/Header';
import { myIdentity, type State } from '../hooks/state';
import type { Actions } from '../hooks/useDebateClub';

/** People rarely wait long, so an opponent who agrees soon beats no opponent at all. */
const ACCEPT_ANYONE_AFTER_MS = 6_000;

export function Searching({ state, actions }: { state: State; actions: Actions }) {
  const { connection, daily, anyone, online } = state;
  const { findOpponent } = actions;
  const other = daily?.myVote === 'yes' ? 'No' : 'Yes';

  useEffect(() => {
    if (anyone) return;
    const timer = window.setTimeout(() => void findOpponent(true), ACCEPT_ANYONE_AFTER_MS);
    return () => window.clearTimeout(timer);
  }, [anyone, findOpponent]);

  return (
    <div className="flex min-h-dvh flex-col">
      <Header state={state} />
      <main className="flex flex-1 flex-col">
        <FaceOff
          spinning
          you={myIdentity(state)}
          opponentName="Somewhere…"
          className="min-h-40 flex-1 lg:h-[46vh] lg:flex-none"
        />
        <div className="flex flex-col gap-x-16 gap-y-4 px-4 pt-6 pb-[max(1rem,env(safe-area-inset-bottom))] lg:flex-1 lg:flex-row lg:items-center lg:justify-between lg:px-8">
          <h1
            role="status"
            className="headline text-[clamp(2.75rem,min(15vw,9dvh),6rem)] text-balance lg:max-w-[17ch] lg:text-[clamp(4.5rem,8vw,10rem)]"
          >
            {anyone ? 'Finding anyone who will argue' : `Finding someone who said ${other}`}
          </h1>
          <div className="flex flex-col gap-4 sm:max-w-sm lg:shrink-0">
            <p className="leading-normal text-pretty sm:text-lg">
              {connection !== 'online'
                ? 'Connection lost. We will put you back in the queue as soon as it returns.'
                : online === 1
                  ? "You're the only one here right now. Keep this page open, or send the link to someone you disagree with."
                  : 'The debate starts as soon as we find them. Keep this page open.'}
            </p>
            <Button onClick={actions.cancelSearch} large>
              Cancel
            </Button>
          </div>
        </div>
      </main>
    </div>
  );
}
