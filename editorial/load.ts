import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { GeneralQuestion, ResearchFile } from './schema.ts';

const DIR = fileURLToPath(new URL('./research/', import.meta.url));
const GENERAL = 'general.json';
const read = (name: string): unknown => JSON.parse(readFileSync(DIR + name, 'utf8'));

export const loadGeneral = () => read(GENERAL) as GeneralQuestion[];

export function loadCountries(): { name: string; file: ResearchFile }[] {
  return readdirSync(DIR)
    .filter((name) => name.endsWith('.json') && name !== GENERAL)
    .sort()
    .map((name) => ({ name, file: read(name) as ResearchFile }));
}
