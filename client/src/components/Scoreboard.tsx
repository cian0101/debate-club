import type { Country } from '@shared';
import { Flag } from './Flag';

interface Props {
  you: Country;
  opponent: Country;
  /** Shown in place of "Opponent" when something is happening to them. */
  opponentNote?: string | null;
}

/** Opponent left, you right: the same sides as the messages. */
export function Scoreboard({ you, opponent, opponentNote }: Props) {
  const side = 'flex min-w-0 flex-1 items-center gap-3 lg:gap-6';
  const flag = 'aspect-[4/3] h-full shrink-0';
  const name = 'headline line-clamp-2 pb-[0.12em] text-xl text-balance sm:text-4xl lg:text-5xl';
  const role = 'text-xs text-neutral-300 sm:text-sm';

  return (
    <div className="flex h-16 shrink-0 items-center gap-3 bg-black text-white sm:h-24 lg:h-28">
      <div className={`${side} h-full`}>
        <Flag code={opponent.code} className={`${flag} text-4xl`} />
        <div className="min-w-0">
          <p className={role} role="status">
            {opponentNote ?? 'Opponent'}
          </p>
          <p className={name}>{opponent.name}</p>
        </div>
      </div>
      <div className={`${side} h-full flex-row-reverse text-right`}>
        <Flag code={you.code} className={`${flag} text-4xl`} />
        <div className="min-w-0">
          <p className={role}>You</p>
          <p className={name}>{you.name}</p>
        </div>
      </div>
    </div>
  );
}
