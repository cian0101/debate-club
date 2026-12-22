import type { Country } from '@shared';
import { flagUrls } from '../components/Flag';

/** Flags that are not countries: organisations, and islands with a code reserved for parcels. */
const SKIP = new Set(['EU', 'UN', 'XX', 'IC', 'EA', 'DG', 'CP', 'AC', 'TA']);
const names = new Intl.DisplayNames(['en'], { type: 'region', fallback: 'none' });

export const COUNTRIES: Country[] = [...flagUrls.keys()]
  .filter((code) => !SKIP.has(code))
  .flatMap((code) => {
    const name = names.of(code);
    return name ? [{ code, name }] : [];
  })
  .sort((a, b) => a.name.localeCompare(b.name));

/** Ignores accents, so that "Turkiye" and "Cote" can be found from any keyboard. */
const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const ALIASES: Record<string, string> = {
  GB: 'uk britain england scotland wales', US: 'usa america', AE: 'uae', NL: 'holland', TR: 'turkey', CZ: 'czech republic',
};

export function searchCountries(query: string): Country[] {
  const wanted = plain(query.trim());
  const starts = ({ name }: Country) => Number(plain(name).startsWith(wanted));
  return COUNTRIES.filter(({ code, name }) => plain(`${name} ${ALIASES[code] ?? ''}`).includes(wanted)).sort(
    (a, b) => starts(b) - starts(a),
  );
}
