import type { Identity } from '@shared';
import { FlagPair } from './FlagPair';

interface Props {
  you: Identity;
  opponent: Identity;
  /** Shown in place of "Stranger from" when something is happening to them. */
  opponentNote?: string | null;
}

/** Opponent left, you right: the same sides as the messages. */
export function Scoreboard({ you, opponent, opponentNote }: Props) {
  const side = 'flex h-full min-w-0 flex-1 items-center gap-2.5 sm:gap-4 lg:gap-6';
  const flag = 'h-full text-4xl max-[24rem]:text-2xl';
  const name =
    'headline line-clamp-2 pb-[0.12em] text-xl text-balance sm:text-4xl lg:text-5xl short:line-clamp-1 short:text-lg short:max-[24rem]:text-base';
  const role = 'text-xs whitespace-nowrap text-neutral-300 sm:text-sm';

  return (
    <div className="flex h-16 shrink-0 items-center gap-3 bg-black text-white sm:h-24 lg:h-28 short:h-9">
      <div className={side}>
        <FlagPair identity={opponent} className={flag} />
        <div className="min-w-0">
          <p className={`${role} ${opponentNote ? 'short:leading-none' : 'short:sr-only'}`} role="status">
            {opponentNote ?? 'Stranger from'}
          </p>
          <p className={name}>{opponent.country.name}</p>
        </div>
      </div>
      <div className={`${side} flex-row-reverse text-right`}>
        <FlagPair identity={you} className={flag} />
        <div className="min-w-0">
          <p className={`${role} short:sr-only`}>You</p>
          <p className={name}>{you.country.name}</p>
        </div>
      </div>
    </div>
  );
}
