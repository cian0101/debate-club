import { useEffect, useState } from 'react';
import { Button } from '../components/Button';
import { FaceOff } from '../components/FaceOff';
import { Header } from '../components/Header';
import { myIdentity, type State } from '../hooks/state';
import type { Actions } from '../hooks/useDebateClub';

/** One vote can be far more popular than the other, so nobody is left waiting without a choice. */
const OFFER_ANYONE_AFTER_MS = 20_000;

export function Searching({ state, actions }: { state: State; actions: Actions }) {
  const { connection, daily, anyone } = state;
  const [waitedLong, setWaitedLong] = useState(false);
  const other = daily?.myVote === 'yes' ? 'No' : 'Yes';

  useEffect(() => {
    const timer = window.setTimeout(() => setWaitedLong(true), OFFER_ANYONE_AFTER_MS);
    return () => window.clearTimeout(timer);
  }, []);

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
                : waitedLong && !anyone
                  ? `Nobody who said ${other} is free right now. Keep waiting, or argue about something else with anyone here.`
                  : 'The debate starts as soon as we find them. Keep this page open.'}
            </p>
            {waitedLong && !anyone && (
              <Button look="primary" large onClick={() => actions.findOpponent(true)} disabled={connection !== 'online'}>
                Argue with anyone
              </Button>
            )}
            <Button onClick={actions.cancelSearch} large>
              Cancel
            </Button>
          </div>
        </div>
      </main>
    </div>
  );
}
