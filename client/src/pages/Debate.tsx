import { useState } from 'react';
import { Button } from '../components/Button';
import { Composer } from '../components/Composer';
import { Messages } from '../components/Messages';
import { ReportDialog } from '../components/ReportDialog';
import { Scoreboard } from '../components/Scoreboard';
import type { LocalDebate } from '../hooks/state';
import { useVisibleHeight } from '../hooks/useVisibleHeight';
import type { Actions } from '../hooks/useDebateClub';

const endings = (opponent: string): Record<NonNullable<LocalDebate['ended']>, string> => ({
  'you-resigned': 'You resigned.',
  'opponent-resigned': `${opponent} resigned.`,
  'you-left': "You left. You won't be matched with them again this visit.",
  'opponent-left': `${opponent} left the debate.`,
  'you-disconnected': 'You were disconnected for too long, so the debate ended.',
  'opponent-disconnected': `${opponent} lost connection and didn't come back.`,
  lost: 'This debate was interrupted on our side. Sorry about that.',
});

interface Props {
  debate: LocalDebate;
  connected: boolean;
  notice: string | null;
  actions: Actions;
}

export function Debate({ debate, connected, notice, actions }: Props) {
  const [reporting, setReporting] = useState(false);
  const height = useVisibleHeight();
  // Kept for the introduction, which stays put after the topic has moved on.
  const [openingVotes] = useState(debate.votes);
  const { question, topicRequest, opponentConnected, ended } = debate;
  // Two people from the same country need telling apart.
  const opponent =
    debate.opponent.country.code === debate.you.country.code || debate.opponent.country.code === 'XX'
      ? 'Your opponent'
      : debate.opponent.country.name;

  const opponentInSentence = opponent === 'Your opponent' ? 'your opponent' : opponent;

  return (
    <div style={{ height }} className="@container-size/app fixed inset-x-0 top-0 flex flex-col">
      <Scoreboard
        you={debate.you}
        opponent={debate.opponent}
        opponentNote={!ended && !opponentConnected ? 'Reconnecting…' : null}
      />

      <div className="flex min-h-0 flex-1 flex-col wide:flex-row">
        <section className="flex shrink-0 flex-col wide:w-[42%] wide:justify-between wide:overflow-y-auto">
          <div aria-live="polite" className="px-3 py-3 lg:px-8 lg:pt-10 short:py-2">
            <h1 className="headline text-[clamp(2.25rem,11vw,3.5rem)] text-balance wide:text-[clamp(2.25rem,6.4vw,7.5rem)] short:text-2xl wide:short:text-4xl">
              {question.text}
            </h1>
          </div>

          {/* On a phone the request sits below the buttons, so that it never moves them. */}
          <div className="flex flex-col-reverse wide:flex-col">
            {topicRequest === 'opponent' && (
              <div
                role="alert"
                className="flex items-center justify-between gap-3 bg-black py-2.5 pr-2.5 pl-3 text-white lg:px-8 lg:py-5 short:py-1"
              >
                <p className="leading-tight font-bold text-balance">{opponent} wants a new topic</p>
                <div className="flex shrink-0 gap-2">
                  <Button look="inverse" onClick={() => actions.answerTopic(true)} disabled={!connected}>
                    Accept
                  </Button>
                  <Button look="inverseQuiet" onClick={() => actions.answerTopic(false)} disabled={!connected}>
                    Decline
                  </Button>
                </div>
              </div>
            )}
            {debate.goneQuiet && !topicRequest && !ended && (
              <div
                role="status"
                className="flex items-center justify-between gap-3 bg-floor py-2.5 pr-2.5 pl-3 lg:px-8 lg:py-5 short:py-1"
              >
                <p className="font-bold">Gone quiet?</p>
                <Button look="primary" onClick={actions.requestTopic} disabled={!connected}>
                  Try a new question
                </Button>
              </div>
            )}
            {topicRequest === 'you' && (
              <p role="status" className="bg-floor px-3 pt-3 text-sm wide:bg-white lg:px-8 short:pt-1.5">
                You asked for a new topic. Waiting for {opponentInSentence} to agree.
              </p>
            )}
            <div className="flex border-black stacked:border-y-2 stacked:gap-0.5 stacked:bg-black stacked:*:min-h-12 stacked:*:flex-1 stacked:*:rounded-none stacked:*:border-0 stacked:*:bg-white stacked:*:text-black stacked:*:disabled:text-neutral-400 stacked:*:disabled:opacity-100 wide:items-center wide:gap-2 wide:px-3 wide:py-3 wide:lg:px-8 wide:lg:py-6 stacked:short:hidden">
              {!ended && (
                <>
                  <Button onClick={actions.requestTopic} disabled={!connected || topicRequest !== null}>
                    Next topic
                  </Button>
                  <Button onClick={actions.resign} disabled={!connected}>
                    Resign
                  </Button>
                </>
              )}
              <Button look="quiet" onClick={() => setReporting(true)} className="wide:ml-auto">
                Report
              </Button>
            </div>
          </div>
        </section>

        <section className="flex min-h-0 flex-1 flex-col bg-floor">
          <Messages
            messages={debate.messages}
            opponentName={opponent}
            youCode={debate.you.country.code}
            opponent={debate.opponent}
            votes={openingVotes}
            opponentTyping={debate.opponentTyping}
            canRetry={connected && !ended}
            onRetry={actions.retry}
          />
          <footer className="shrink-0 pb-[env(safe-area-inset-bottom)] stacked:bg-white short:pb-0">
            {!connected && (
              <p role="alert" className="bg-black px-4 py-2.5 text-center text-sm font-bold text-white">
                Connection lost. {ended ? 'Reconnecting…' : 'Reconnecting you to the debate…'}
              </p>
            )}
            {notice && (
              <p role="alert" className="px-3 pt-2.5 text-sm font-bold lg:px-6">
                {notice}
              </p>
            )}
            {ended ? (
              <div className="flex flex-col items-start gap-4 border-black bg-white px-3 py-4 stacked:border-t-2 lg:px-6 lg:py-8">
                <p role="status" className="headline text-4xl text-balance lg:text-6xl">
                  {endings(opponent)[ended]}
                </p>
                <div className="flex w-full gap-2">
                  <Button
                    look="primary"
                    onClick={() => actions.findOpponent()}
                    disabled={!connected}
                    autoFocus
                    className="max-sm:min-h-14 max-sm:flex-1 max-sm:text-base"
                  >
                    Find another opponent
                  </Button>
                  <Button onClick={actions.goHome} className="max-sm:min-h-14 max-sm:text-base">
                    Results
                  </Button>
                </div>
              </div>
            ) : (
              <Composer connected={connected} onSend={actions.send} onTyping={actions.setTyping} />
            )}
          </footer>
        </section>
      </div>

      {reporting && (
        <ReportDialog
          debateOver={ended !== null}
          onClose={() => setReporting(false)}
          onReport={(reason) => {
            setReporting(false);
            void actions.report(reason);
          }}
          onBlock={() => {
            setReporting(false);
            void actions.block();
          }}
        />
      )}
    </div>
  );
}
