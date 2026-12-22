import { useEffect, useState } from 'react';
import { Flag } from './Flag';

/** Flags with small files, from every continent. */
const REEL = [
  'BR', 'JP', 'FR', 'NG', 'US', 'IN', 'SE', 'KE', 'AR', 'DE', 'KR', 'GR',
  'ZA', 'IE', 'TR', 'CA', 'JM', 'PL', 'VN', 'IT', 'CO', 'AU', 'GB', 'CL',
];

const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Who it could be. Turns slowly on the landing page, and spins while searching. */
export function FlagReel({ spinning, skip, className = '' }: { spinning: boolean; skip?: string; className?: string }) {
  const flags = REEL.filter((code) => code !== skip);
  const [turn, setTurn] = useState(0);

  useEffect(() => {
    if (still()) return;
    const timer = window.setInterval(() => setTurn((t) => t + 1), spinning ? 130 : 2200);
    return () => window.clearInterval(timer);
  }, [spinning]);

  if (still()) return <Flag code="" className={`text-8xl ${className}`} />;
  return (
    <span aria-hidden="true" className={`block ${className}`}>
      {/* All stay mounted, so that spinning never waits for a download. */}
      {flags.map((code, i) => (
        <Flag
          key={code}
          code={code}
          className={`absolute inset-0 size-full ${i === turn % flags.length ? '' : 'invisible'}`}
        />
      ))}
    </span>
  );
}
