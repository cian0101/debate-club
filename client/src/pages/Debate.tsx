import { useState } from 'react';
import { Button } from '../components/Button';
import { Composer } from '../components/Composer';
import { Messages } from '../components/Messages';
import { ReportDialog } from '../components/ReportDialog';
import { Versus } from '../components/Versus';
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

  return (
    <div className="flex h-dvh flex-col">
      <header className="shrink-0 border-b border-line bg-white">
        <Versus
          compact
          you={debate.you}
          opponent={debate.opponent}
          opponentNote={
            !ended &&
            !opponentConnected && (
              <p className="text-xs font-medium sm:text-sm" role="status">
                Reconnecting…
              </p>
            )
          }
        />
        <div className="mx-auto max-w-3xl px-3 pt-3 text-center sm:px-6 sm:pt-5" aria-live="polite">
          <p className="text-sm text-muted">
            {question.category}: {question.subject}
          </p>
          <h1 className="wide mt-1 text-xl leading-tight font-extrabold text-balance sm:text-3xl">
            {question.text}
          </h1>
        </div>
        <div className="mx-auto flex max-w-3xl items-center gap-2 px-3 py-2.5 sm:px-6 sm:py-3">
          {!ended && (
            <Button
              onClick={actions.requestTopic}
              disabled={!connected || topicRequest !== null}
              className="whitespace-nowrap"
            >
              Next topic
            </Button>
          )}
          <Button look="quiet" onClick={() => setReporting(true)} className="ml-auto">
            Report
          </Button>
          {!ended && (
            <Button look="danger" onClick={actions.resign} disabled={!connected}>
              Resign
            </Button>
          )}
        </div>
        {topicRequest === 'you' && (
          <p role="status" className="border-t border-line bg-floor px-4 py-2.5 text-center text-sm">
            You asked for a new topic. Waiting for {opponent === 'Your opponent' ? 'your opponent' : opponent} to agree.
          </p>
        )}
        {topicRequest === 'opponent' && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 bg-ink px-4 py-2.5 text-white"
          >
            <p className="text-sm font-semibold">{opponent} wants a new topic.</p>
            <div className="flex gap-2">
              <Button onClick={() => actions.answerTopic(true)} disabled={!connected}>
                Accept
              </Button>
              <Button
                onClick={() => actions.answerTopic(false)}
                disabled={!connected}
                className="border-white/50 bg-transparent text-white hover:border-white"
              >
                Decline
              </Button>
            </div>
          </div>
        )}
      </header>

      <Messages
        messages={debate.messages}
        opponentName={opponent}
        opponentTyping={debate.opponentTyping}
        canRetry={connected && !ended}
        onRetry={actions.retry}
      />

      <footer className="shrink-0 border-t border-line bg-white pb-[env(safe-area-inset-bottom)]">
        {!connected && (
          <p role="alert" className="bg-them px-4 py-2 text-center text-sm font-medium text-white">
            Connection lost. {ended ? 'Reconnecting…' : 'Reconnecting you to the debate…'}
          </p>
        )}
        {notice && (
          <p role="alert" className="px-4 pt-2.5 text-center text-sm font-medium text-them">
            {notice}
          </p>
        )}
        {ended ? (
          <div className="flex flex-col items-center gap-3 px-4 py-5 text-center">
            <p role="status" className="wide text-lg font-bold text-balance">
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
