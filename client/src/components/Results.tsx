import { MIN_VOTES_FOR_PERCENT, type PollResults } from '@shared';
import { Flag } from './Flag';

const votes = (n: number) => `${n.toLocaleString()} ${n === 1 ? 'vote' : 'votes'}`;

/** The world total. Plain counts while there are too few votes for a percentage to mean anything. */
export function WorldResult({ results: { yes, no }, myVote }: { results: PollResults; myVote: 'yes' | 'no' }) {
  const total = yes + no;
  const enough = total >= MIN_VOTES_FOR_PERCENT;
  const yesPercent = Math.round((100 * yes) / total);
  const sides = [
    { choice: 'yes', label: 'Yes', count: yes, percent: yesPercent, look: 'bg-black text-white' },
    { choice: 'no', label: 'No', count: no, percent: 100 - yesPercent, look: 'bg-floor' },
  ];

  return (
    <div>
      <div className="flex overflow-hidden rounded-sm border-2 border-black">
        {sides.map(({ choice, label, count, percent, look }) => (
          <div
            key={choice}
            style={{ flexGrow: enough ? percent : 1 }}
            className={`min-w-[7.5rem] basis-0 px-3 py-2 ${look}`}
          >
            <p className="headline text-5xl whitespace-nowrap lg:text-7xl">{enough ? `${percent}%` : count}</p>
            <p className="text-sm font-bold whitespace-nowrap">
              {label}
              {choice === myVote && ', like you'}
            </p>
          </div>
        ))}
      </div>
      <p className="mt-2 text-sm text-muted">
        {votes(total)} so far{enough ? '' : '. Too early to call'}
      </p>
    </div>
  );
}

export function CountryResults({ results: { countries }, mine }: { results: PollResults; mine: string }) {
  const ordered = [...countries].sort((a, b) => Number(b.country.code === mine) - Number(a.country.code === mine));

  return (
    <div>
      <h2 className="headline text-3xl lg:text-5xl">By country</h2>
      <ul className="mt-3 flex flex-col">
        {ordered.map(({ country, votes: count, yesPercent }) => (
          <li key={country.code} className="flex min-h-14 items-center gap-3 border-t border-black/15 py-2">
            <Flag code={country.code} className="aspect-[4/3] w-10 shrink-0 ring-1 ring-black/20" />
            <p className={`min-w-0 flex-1 leading-tight ${country.code === mine ? 'font-bold' : ''}`}>
              {country.name}
              <span className="block text-sm font-normal text-muted">{votes(count)}</span>
            </p>
            {yesPercent !== null && (
              <p className="headline text-3xl">
                {yesPercent >= 50 ? `${yesPercent}% Yes` : `${100 - yesPercent}% No`}
              </p>
            )}
          </li>
        ))}
      </ul>
      <p className="mt-3 text-sm text-pretty text-muted">
        These are votes from people here today, by the country they chose to represent. It isn't a survey of
        what a country thinks. A country's split appears once it has {MIN_VOTES_FOR_PERCENT} votes.
      </p>
    </div>
  );
}
