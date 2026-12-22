import { Button } from './components/Button';
import { useDebateClub } from './hooks/useDebateClub';
import { Debate } from './pages/Debate';
import { Lobby } from './pages/Lobby';

export function App() {
  const { state, actions } = useDebateClub();

  if (state.connection === 'replaced') {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-5 px-5 text-center">
        <h1 className="wide text-3xl font-extrabold text-balance">Debate Club is open in another tab</h1>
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
  return <Lobby state={state} actions={actions} />;
}
