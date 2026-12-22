import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { SingleQuestion, ResearchFile } from './schema.ts';

const DIR = fileURLToPath(new URL('./research/', import.meta.url));
/** Lists of single questions. Every other file is about one pair of countries. */
const LISTS = ['general.json', 'versus.json'];
const read = (name: string): unknown => JSON.parse(readFileSync(DIR + name, 'utf8'));

export const loadGeneral = () => read('general.json') as SingleQuestion[];
export const loadVersus = () => read('versus.json') as SingleQuestion[];

export function loadCountries(): { name: string; file: ResearchFile }[] {
  return readdirSync(DIR)
    .filter((name) => name.endsWith('.json') && !LISTS.includes(name))
    .sort()
    .map((name) => ({ name, file: read(name) as ResearchFile }));
}
