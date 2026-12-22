import { Button } from './components/Button';
import { useDebateClub } from './hooks/useDebateClub';
import { Debate } from './pages/Debate';
import { Searching } from './pages/Searching';
import { Today } from './pages/Today';

export function App() {
  const { state, actions } = useDebateClub();

  if (state.connection === 'replaced') {
    return (
      <main className="mx-auto flex min-h-dvh max-w-xl flex-col items-start justify-center gap-5 px-5">
        <h1 className="headline text-6xl text-balance">The World Disagrees is open in another tab</h1>
        <p className="text-muted">You can only debate in one place at a time.</p>
        <Button look="primary" onClick={actions.useThisTab}>
          Use this tab instead
        </Button>
      </main>
    );
  }
  if (state.debate) {
    return (
      <Debate
        // A fresh page per debate, so no draft or scroll position carries over.
        key={state.debate.debateId}
        debate={state.debate}
        connected={state.connection === 'online'}
        notice={state.notice}
        actions={actions}
      />
    );
  }
  if (state.searching) return <Searching state={state} actions={actions} />;
  return <Today state={state} actions={actions} />;
}
