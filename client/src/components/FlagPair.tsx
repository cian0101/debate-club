import type { Identity } from '@shared';
import { Flag } from './Flag';

/** The chosen flag, with the detected location tucked behind it when that is different. */
export function FlagPair({ identity: { country, location }, className = '' }: { identity: Identity; className?: string }) {
  if (!location) return <Flag code={country.code} className={`aspect-[4/3] shrink-0 ${className}`} />;
  const card = 'absolute h-[72%] w-[72%] border-2 border-black';
  return (
    <span className={`relative block aspect-[4/3] shrink-0 ${className}`}>
      <Flag code={location.code} className={`${card} right-0 bottom-0`} />
      <Flag code={country.code} className={`${card} top-0 left-0`} />
    </span>
  );
}
