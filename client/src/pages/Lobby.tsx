import type { ReactNode } from 'react';
import { Button } from '../components/Button';
import { Flag } from '../components/Flag';
import { FlagReel } from '../components/FlagReel';
import type { State } from '../hooks/state';
import type { Actions } from '../hooks/useDebateClub';

/** Landing page and searching state: your flag, facing one still to be decided. */
export function Lobby({ state, actions }: { state: State; actions: Actions }) {
  const { country, online, searching, connection, notice } = state;
  const connected = connection === 'online';
  const flag = 'absolute inset-0 size-full text-8xl';

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex items-center justify-between gap-4 bg-black px-4 py-3 text-white lg:px-8">
        <p className="headline text-2xl">Debate Club</p>
        <p className="text-sm" aria-live="polite">
          {connected && online !== null
            ? `${online.toLocaleString()} online now`
            : connection === 'offline'
              ? 'Reconnecting…'
              : 'Connecting…'}
        </p>
      </header>

      <main className="flex flex-1 flex-col">
        <div className="grid h-[34vh] min-h-52 grid-cols-2 grid-rows-[minmax(0,1fr)_auto] gap-x-1 bg-black lg:h-[46vh]">
          <Side
            role="Opponent"
            name={searching ? 'Searching…' : 'Could be anyone'}
            flag={<FlagReel spinning={searching} skip={country?.code} className={flag} />}
          />
          <Side
            role="You"
            name={country?.name ?? 'Finding your country…'}
            flag={<Flag code={country?.code ?? ''} className={flag} />}
          />
        </div>

        <div className="flex flex-1 flex-col justify-center gap-x-16 gap-y-6 px-4 py-8 lg:flex-row lg:items-center lg:justify-between lg:px-8">
          <h1
            role={searching ? 'status' : undefined}
            className="headline text-6xl text-balance sm:text-8xl lg:max-w-[17ch] lg:text-[clamp(4.5rem,8.4vw,10rem)]"
          >
            {searching ? 'Finding someone who disagrees' : 'The world disagrees with you.'}
          </h1>
          <div className="flex max-w-sm flex-col items-start gap-5 lg:shrink-0">
            <p className="text-lg leading-normal text-pretty">
              {!searching
                ? 'Get matched with a stranger from another country and argue about one question, live. No account, no names. Just your flag.'
                : connected
                  ? 'Looking for another country first. The debate starts as soon as we find someone.'
                  : 'Connection lost. We will put you back in the queue as soon as it returns.'}
            </p>
            {notice && !searching && (
              <p role="alert" className="font-bold">
                {notice}
              </p>
            )}
            {searching ? (
              <Button onClick={actions.cancelSearch} large>
                Cancel
              </Button>
            ) : (
              <Button
                look="primary"
                onClick={actions.findOpponent}
                disabled={!connected}
                large
                className="w-full"
              >
                Find opponent
              </Button>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

function Side({ role, name, flag }: { role: string; name: string; flag: ReactNode }) {
  return (
    <div className="row-span-2 grid min-w-0 grid-rows-subgrid">
      <div className="relative overflow-hidden">{flag}</div>
      <div className="px-4 pt-2 pb-3 text-white lg:px-8">
        <p className="text-sm text-neutral-300">{role}</p>
        <p className="headline text-2xl text-balance sm:text-4xl">{name}</p>
      </div>
    </div>
  );
}
