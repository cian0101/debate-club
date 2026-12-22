import type { Question } from '@shared';
import bank from './bank.json' with { type: 'json' };

export interface Topic {
  id: string;
  category: string;
  subject: string;
  /** Must work for any country against any other. */
  generic: string;
  /** Keyed by the reader's country. Must make sense whoever the opponent is. */
  countries?: Record<string, string>;
  /** Keyed "AA-BB" in alphabetical order. The only prompts allowed to name the opponent. */
  pairs?: Record<string, Record<string, string>>;
}

export const TOPICS = bank as unknown as Topic[];

export const pairKey = (a: string, b: string): string => [a, b].sort().join('-');

/** Wording for one reader: pair-specific, then country-specific, then generic. */
export function questionFor(topic: Topic, reader: string, opponent: string): Question {
  const text =
    topic.pairs?.[pairKey(reader, opponent)]?.[reader] ??
    topic.countries?.[reader] ??
    topic.generic;
  return { category: topic.category, subject: topic.subject, text };
}

/** Favours topics written with these countries in mind, without ever ruling the rest out. */
function weight(topic: Topic, a: string, b: string): number {
  if (topic.pairs?.[pairKey(a, b)]) return 6;
  const tailored = Number(!!topic.countries?.[a]) + Number(!!topic.countries?.[b]);
  return 1 + tailored;
}

/**
 * Picks a topic and records it in `used`. Once every topic has been used the pool starts again,
 * without repeating the topic currently on screen.
 */
export function nextTopic(
  used: Set<string>,
  current: Topic | null,
  countryA: string,
  countryB: string,
  topics: Topic[] = TOPICS,
  random: () => number = Math.random,
): Topic {
  let pool = topics.filter((topic) => !used.has(topic.id));
  if (pool.length === 0) {
    used.clear();
    pool = topics.length > 1 ? topics.filter((topic) => topic.id !== current?.id) : topics;
  }
  const weights = pool.map((topic) => weight(topic, countryA, countryB));
  let roll = random() * weights.reduce((sum, w) => sum + w, 0);
  const index = weights.findIndex((w) => (roll -= w) < 0);
  const picked = pool[index === -1 ? pool.length - 1 : index];
  if (!picked) throw new Error('The question bank is empty');
  used.add(picked.id);
  return picked;
}
