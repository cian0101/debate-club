import type { State } from '../hooks/state';

export function Header({ state: { connection, online } }: { state: State }) {
  return (
    <header className="flex shrink-0 items-center justify-between gap-4 bg-black px-4 py-3 text-white lg:px-8">
      <p className="headline text-2xl">The World Disagrees</p>
      <p className="text-sm" aria-live="polite">
        {connection === 'online' && online !== null
          ? `${online.toLocaleString()} online now`
          : connection === 'offline'
            ? 'Reconnecting…'
            : 'Connecting…'}
      </p>
    </header>
  );
}
