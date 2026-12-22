import type { Identity } from '@shared';
import { FlagPair } from './FlagPair';

/** Introduces a stranger. Also previews how you will look to one. */
export function IdentityCard({ identity }: { identity: Identity }) {
  const { country, location } = identity;
  return (
    <div className="flex items-center gap-4 text-left">
      <FlagPair identity={identity} className="w-24 text-4xl sm:w-28" />
      <div className="min-w-0">
        <p className="text-sm text-muted">Stranger from</p>
        <p className="headline text-3xl text-balance sm:text-4xl">{country.name}</p>
        {location && (
          <dl className="mt-1.5 text-sm leading-snug *:inline [&>dd]:after:block [&>dd]:after:content-['']">
            <dt className="text-muted">Selected identity: </dt>
            <dd className="font-bold">{country.name}</dd>
            <dt className="text-muted">Detected location: </dt>
            <dd className="font-bold">{location.name}</dd>
          </dl>
        )}
      </div>
    </div>
  );
}
