import type { ReactNode } from 'react';
import type { Identity } from '@shared';
import { Flag } from './Flag';
import { FlagReel } from './FlagReel';

interface Props {
  you: Identity | null;
  spinning?: boolean;
  opponentName: string;
  className?: string;
  /** Shown under your own name. */
  children?: ReactNode;
}

/** Your flag, facing a stranger's who is still to be decided. */
export function FaceOff({ you, spinning = false, opponentName, className = '', children }: Props) {
  const flag = 'absolute inset-0 size-full text-8xl';
  const side = 'row-span-2 grid min-w-0 grid-rows-subgrid';
  const plate = 'px-4 pt-2 pb-3 text-white lg:px-8';
  const name = 'headline text-2xl text-balance sm:text-4xl';

  return (
    <div className={`grid grid-cols-2 grid-rows-[minmax(0,1fr)_auto] gap-x-1 bg-black ${className}`}>
      <div className={side}>
        <div className="relative overflow-hidden">
          <FlagReel spinning={spinning} skip={you?.country.code} className={flag} />
        </div>
        <div className={plate}>
          <p className="text-sm text-neutral-300">Stranger from</p>
          <p className={name}>{opponentName}</p>
        </div>
      </div>
      <div className={side}>
        <div className="relative overflow-hidden">
          <Flag code={you?.country.code ?? ''} className={flag} />
          {you?.location && (
            <Flag
              code={you.location.code}
              className="absolute right-3 -bottom-2 aspect-[4/3] w-[38%] max-w-48 outline-4 outline-black"
            />
          )}
        </div>
        <div className={plate}>
          <p className="text-sm text-neutral-300">You represent</p>
          <p className={name}>{you?.country.name ?? 'Finding you…'}</p>
          {you?.location && (
            <p className="text-sm text-neutral-300">Detected location: {you.location.name}</p>
          )}
          {children}
        </div>
      </div>
    </div>
  );
}
