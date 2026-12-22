import { useState } from 'react';
import type { Choice } from '@shared';
import { Button } from '../components/Button';
import { FaceOff } from '../components/FaceOff';
import { FlagPair } from '../components/FlagPair';
import { Header } from '../components/Header';
import { IdentityPicker } from '../components/IdentityPicker';
import { CountryResults, WorldResult } from '../components/Results';
import { myIdentity, type LocalDaily, type State } from '../hooks/state';
import { useCountdown } from '../hooks/useCountdown';
import type { Actions } from '../hooks/useDebateClub';

interface Props {
  state: State;
  actions: Actions;
}

/** The landing page: today's question, then what everyone else said. */
export function Today({ state, actions }: Props) {
  const [picking, setPicking] = useState(false);
  const { daily, detected, country, showLocation } = state;

  return (
    <div className="flex min-h-dvh flex-col">
      <Header state={state} />
      {daily?.myVote && daily.results ? (
        <Voted state={state} daily={daily} actions={actions} onChangeIdentity={() => setPicking(true)} />
      ) : (
        <Ballot state={state} daily={daily} actions={actions} onChangeIdentity={() => setPicking(true)} />
      )}
      {picking && detected && country && (
        <IdentityPicker
          detected={detected}
          country={country}
          showLocation={showLocation}
          onClose={() => setPicking(false)}
          onSave={(code, show) => {
            setPicking(false);
            void actions.setIdentity(code, show);
          }}
        />
      )}
    </div>
  );
}

function Notice({ text }: { text: string | null }) {
  return text ? (
    <p role="alert" className="font-bold">
      {text}
    </p>
  ) : null;
}

function Countdown({ endsAt }: { endsAt: number }) {
  return <span className="whitespace-nowrap">{useCountdown(endsAt)}</span>;
}

function Ballot({
  state,
  daily,
  actions,
  onChangeIdentity,
}: Props & { daily: LocalDaily | null; onChangeIdentity: () => void }) {
  const [sending, setSending] = useState(false);
  const connected = state.connection === 'online';
  const cast = async (choice: Choice) => {
    setSending(true);
    await actions.vote(choice);
    setSending(false);
  };

  return (
    <main className="flex flex-1 flex-col">
      <FaceOff you={myIdentity(state)} opponentName="Anywhere" className="h-[33dvh] min-h-44 shrink-0 lg:h-[40vh]">
        {state.country && (
          <button
            type="button"
            onClick={onChangeIdentity}
            className="-my-1 min-h-9 text-sm font-bold underline underline-offset-4 focus-visible:outline-white"
          >
            Change
          </button>
        )}
      </FaceOff>

      <div className="flex flex-1 flex-col justify-between gap-4 px-4 pt-5 pb-[max(1rem,env(safe-area-inset-bottom))] lg:justify-center lg:gap-8 lg:px-8 lg:py-8">
        <div>
          <p className="text-sm text-muted lg:text-lg">
            Today's question
            {daily && (
              <>
                , closing in <Countdown endsAt={daily.endsAt} />
              </>
            )}
          </p>
          <h1 className="headline mt-1 text-[clamp(2.5rem,min(15.5vw,8dvh),5.5rem)] text-balance lg:min-h-0 lg:text-[clamp(4.5rem,8vw,9.5rem)]">
            {daily?.question}
          </h1>
        </div>
        <Notice text={state.notice} />
        <div className="grid grid-cols-2 gap-2 lg:max-w-3xl lg:gap-4">
          {(['yes', 'no'] as const).map((choice) => (
            <button
              key={choice}
              type="button"
              disabled={!connected || !daily || sending}
              onClick={() => cast(choice)}
              className="headline min-h-24 rounded-sm bg-black text-6xl text-white transition-colors hover:bg-neutral-700 active:bg-neutral-600 disabled:opacity-40 lg:min-h-32 lg:text-8xl"
            >
              {choice === 'yes' ? 'Yes' : 'No'}
            </button>
          ))}
        </div>
        {daily?.yesterday && <Yesterday {...daily.yesterday} />}
      </div>
    </main>
  );
}

function Voted({
  state,
  daily,
  actions,
  onChangeIdentity,
}: Props & { daily: LocalDaily; onChangeIdentity: () => void }) {
  const identity = myIdentity(state)!;
  const myVote = daily.myVote!;
  const results = daily.results!;

  return (
    <main className="flex flex-1 flex-col lg:flex-row">
      <section className="flex flex-col gap-5 px-4 py-5 lg:w-[58%] lg:justify-center lg:gap-8 lg:px-8 lg:py-10">
        <h1 className="headline text-[clamp(2.25rem,11vw,3.5rem)] text-balance lg:text-[clamp(4rem,6vw,7rem)]">
          {daily.question}
        </h1>
        <WorldResult results={results} myVote={myVote} />
        <Notice text={state.notice} />
        <Button
          look="primary"
          large
          onClick={() => actions.findOpponent()}
          disabled={state.connection !== 'online'}
        >
          Argue with someone who said {myVote === 'yes' ? 'No' : 'Yes'}
        </Button>
        <p className="-mt-3 text-sm text-muted lg:-mt-5">
          Debates are for over-18s only. No slurs, threats or links.{' '}
          <a href="/rules" target="_blank" className="font-bold text-black underline underline-offset-4">
            Rules and privacy
          </a>
        </p>
        <div className="flex items-center gap-3">
          <FlagPair identity={identity} className="w-14 text-2xl" />
          <p className="min-w-0 flex-1 text-sm leading-snug">
            <span className="text-muted">They'll see a stranger from </span>
            <span className="font-bold">{identity.country.name}</span>
            {identity.location && (
              <span className="block text-muted">Detected location: {identity.location.name}</span>
            )}
          </p>
          <Button look="quiet" onClick={onChangeIdentity} className="-mr-4">
            Change
          </Button>
        </div>
        <div className="border-t-2 border-black pt-4">
          <p className="headline text-3xl lg:text-4xl">
            Next question in <Countdown endsAt={daily.endsAt} />
          </p>
          {daily.yesterday && <Yesterday {...daily.yesterday} />}
        </div>
      </section>
      <section className="flex-1 bg-floor px-4 pt-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] lg:px-8 lg:py-10">
        <CountryResults results={results} mine={identity.country.code} />
      </section>
    </main>
  );
}

function Yesterday({ question, yes, no }: NonNullable<LocalDaily['yesterday']>) {
  return (
    <p className="mt-1 text-sm text-pretty text-muted">
      Yesterday: {question} {yes.toLocaleString()} said Yes, {no.toLocaleString()} said No.
    </p>
  );
}
