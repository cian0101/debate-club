import type { ReactNode } from 'react';
import type { Country } from '@shared';
import { Flag } from './Flag';

interface Props {
  you: Country | null;
  opponent: Country | null;
  opponentLabel?: string;
  opponentNote?: ReactNode;
  /** Smaller, to leave room for the conversation. */
  compact?: boolean;
}

/** The two sides, facing each other. Opponent left, you right: the same sides as the messages. */
export function Versus({ you, opponent, opponentLabel, opponentNote, compact = false }: Props) {
  const side = compact
    ? 'gap-2.5 px-3 py-2.5 sm:gap-4 sm:px-6 sm:py-4'
    : 'flex-col justify-center gap-4 px-3 py-10 text-center sm:py-14';
  const flag = compact ? 'w-11 sm:w-18' : 'w-24 sm:w-36';
  const name = `wide font-bold leading-tight text-balance ${compact ? 'text-sm sm:text-2xl' : 'text-lg sm:text-3xl'}`;
  const role = 'text-xs font-medium text-white/80 sm:text-sm';

  return (
    <div className="grid grid-cols-2 text-white">
      <div className={`flex min-w-0 items-center bg-them ${side}`}>
        <Flag country={opponent} className={flag} />
        <div className="min-w-0">
          <p className={role}>Opponent</p>
          <p className={name}>{opponent?.name ?? opponentLabel}</p>
          {opponentNote}
        </div>
      </div>
      <div className={`flex min-w-0 items-center bg-you ${side} ${compact ? 'flex-row-reverse text-right' : ''}`}>
        <Flag country={you} className={flag} />
        <div className="min-w-0">
          <p className={role}>You</p>
          <p className={name}>{you?.name ?? 'Finding your country'}</p>
        </div>
      </div>
    </div>
  );
}
