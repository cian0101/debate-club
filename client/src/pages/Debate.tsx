import { useState } from 'react';
import { Button } from '../components/Button';
import { Composer } from '../components/Composer';
import { Messages } from '../components/Messages';
import { ReportDialog } from '../components/ReportDialog';
import { Scoreboard } from '../components/Scoreboard';
import type { LocalDebate } from '../hooks/state';
import type { Actions } from '../hooks/useDebateClub';

const endings = (opponent: string): Record<NonNullable<LocalDebate['ended']>, string> => ({
  'you-resigned': 'You resigned.',
  'opponent-resigned': `${opponent} resigned.`,
  'you-left': "You left. You won't be matched with them again.",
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
  const { question, topicRequest, opponentConnected, ended } = debate;
  // Two people from the same country need telling apart.
  const opponent =
    debate.opponent.code === debate.you.code || debate.opponent.code === 'XX'
      ? 'Your opponent'
      : debate.opponent.name;

  const opponentInSentence = opponent === 'Your opponent' ? 'your opponent' : opponent;

  return (
    <div className="flex h-dvh flex-col">
      <Scoreboard
        you={debate.you}
        opponent={debate.opponent}
        opponentNote={!ended && !opponentConnected ? 'Reconnecting…' : null}
      />

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <section className="flex shrink-0 flex-col lg:w-[42%] lg:justify-between lg:overflow-y-auto">
          <div aria-live="polite" className="px-3 pt-3 lg:px-8 lg:pt-10">
            <h1 className="headline text-4xl text-balance sm:text-5xl lg:text-[clamp(4rem,6.4vw,7.5rem)]">
              {question.text}
            </h1>
          </div>

          <div>
            {topicRequest === 'opponent' && (
              <div
                role="alert"
                className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 bg-black px-3 py-2.5 text-white lg:px-8 lg:py-5"
              >
                <p className="font-bold">{opponent} wants a new topic</p>
                <div className="flex gap-2">
                  <Button look="inverse" onClick={() => actions.answerTopic(true)} disabled={!connected}>
                    Accept
                  </Button>
                  <Button look="inverseQuiet" onClick={() => actions.answerTopic(false)} disabled={!connected}>
                    Decline
                  </Button>
                </div>
              </div>
            )}
            {topicRequest === 'you' && (
              <p role="status" className="px-3 pt-3 text-sm lg:px-8">
                You asked for a new topic. Waiting for {opponentInSentence} to agree.
              </p>
            )}
            <div className="flex items-center gap-2 px-3 py-3 lg:px-8 lg:py-6">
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
              <Button look="quiet" onClick={() => setReporting(true)} className="ml-auto">
                Report
              </Button>
            </div>
          </div>
        </section>

        <section className="flex min-h-0 flex-1 flex-col bg-floor">
          <Messages
            messages={debate.messages}
            opponentName={opponent}
            youCode={debate.you.code}
            opponentCode={debate.opponent.code}
            opponentTyping={debate.opponentTyping}
            canRetry={connected && !ended}
            onRetry={actions.retry}
          />
          <footer className="shrink-0 pb-[env(safe-area-inset-bottom)]">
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
              <div className="flex flex-col items-start gap-4 bg-white px-3 py-5 lg:px-6 lg:py-8">
                <p role="status" className="headline text-4xl text-balance lg:text-6xl">
                  {endings(opponent)[ended]}
                </p>
                <div className="flex gap-2">
                  <Button look="primary" onClick={actions.findOpponent} disabled={!connected} autoFocus>
                    Find another opponent
                  </Button>
                  <Button onClick={actions.goHome}>Home</Button>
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
