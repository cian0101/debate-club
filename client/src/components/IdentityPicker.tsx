import { useRef, useState } from 'react';
import { UNKNOWN_COUNTRY, type Country } from '@shared';
import { searchCountries } from '../services/countries';
import { Button } from './Button';
import { Flag } from './Flag';
import { IdentityCard } from './IdentityCard';
import { Sheet } from './Sheet';

interface Props {
  detected: Country;
  country: Country;
  showLocation: boolean;
  onSave: (code: string, showLocation: boolean) => void;
  onClose: () => void;
}

export function IdentityPicker({ detected, country, showLocation, onSave, onClose }: Props) {
  const [chosen, setChosen] = useState(country);
  const [show, setShow] = useState(showLocation);
  const [query, setQuery] = useState('');
  const search = useRef<HTMLInputElement>(null);
  const matches = searchCountries(query);
  const located = detected.code !== UNKNOWN_COUNTRY.code;
  const differs = located && chosen.code !== detected.code;

  return (
    <Sheet title="Who do you represent?" onClose={onClose}>
      <input
        ref={search}
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search countries"
        aria-label="Search countries"
        className="min-h-12 w-full rounded-sm border-2 border-black px-3 text-base placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-0"
      />
      <ul className="-mx-5 h-56 min-h-28 shrink overflow-y-auto overscroll-contain border-y border-line">
        {matches.map((c) => (
          <li key={c.code}>
            <button
              type="button"
              aria-pressed={c.code === chosen.code}
              onClick={() => {
                setChosen(c);
                search.current?.blur(); // puts a phone's keyboard away, to show the preview
              }}
              className="flex min-h-12 w-full items-center gap-3 px-5 text-left hover:bg-floor focus-visible:-outline-offset-2 aria-pressed:bg-black aria-pressed:font-bold aria-pressed:text-white"
            >
              <Flag code={c.code} className="aspect-[4/3] w-8 ring-1 ring-black/20" />
              {c.name}
            </button>
          </li>
        ))}
        {matches.length === 0 && <li className="px-5 py-4 text-muted">No country matches that.</li>}
      </ul>

      <div className="flex flex-col gap-2">
        <p className="text-sm font-bold">What strangers will see</p>
        <IdentityCard identity={{ country: chosen, location: differs && show ? detected : null }} />
      </div>

      {differs && (
        <label className="flex cursor-pointer gap-3 text-sm">
          <input
            type="checkbox"
            checked={show}
            onChange={(e) => setShow(e.target.checked)}
            className="mt-0.5 size-5 shrink-0 accent-black"
          />
          <span>
            <span className="font-bold">Show my detected location</span>
            <span className="block text-muted">
              It's where your connection appears to be, not your nationality. If you hide it, nobody is told.
            </span>
          </span>
        </label>
      )}

      <div className="flex gap-2">
        <Button look="primary" onClick={() => onSave(chosen.code, show)} className="min-h-12 flex-1 text-base">
          Done
        </Button>
        <Button onClick={onClose} className="min-h-12">
          Cancel
        </Button>
      </div>
    </Sheet>
  );
}
