import type { Country, Question } from '@shared';
import { UNKNOWN_COUNTRY } from '@shared';
import { nameInSentence } from '../sessions/country.ts';
import bank from './bank.json' with { type: 'json' };

/** From easy to jump into, to better once two strangers have warmed up. */
export type Level = 'society' | 'personal' | 'deep';

/**
 * One argument. Which fields are present decides who can get it:
 * - `generic`: anyone.
 * - `versus`: any two different countries, with the names filled in for each reader.
 * - `pairs`: those two countries. Without a `generic`, nobody else ever sees it.
 */
export interface Topic {
  id: string;
  category: string;
  /** Neutral, because both players see it. */
  subject: string;
  generic?: string;
  /** How far into a conversation a generic question belongs. */
  level?: Level;
  /** Uses {you} and {opponent}, so each reader gets it from their own side. */
  versus?: string;
  /** Keyed "AA-BB" in alphabetical order, then by reader. */
  pairs?: Record<string, Record<string, string>>;
}

export const TOPICS = bank as unknown as Topic[];

/** "Which country is better?" is not a game when the two are, or recently were, at war. */
const NO_VERSUS = new Set(['RU-UA', 'IL-PS', 'IL-LB', 'IL-IR']);

export const pairKey = (a: string, b: string): string => [a, b].sort().join('-');

/** Whether a topic is about these two countries, suits anyone, or does not apply to them. */
export function kindFor(topic: Topic, a: string, b: string): 'country' | 'general' | null {
  const key = pairKey(a, b);
  if (topic.pairs?.[key]) return 'country';
  const canCompare = a !== b && ![a, b].includes(UNKNOWN_COUNTRY.code) && !NO_VERSUS.has(key);
  if (topic.versus && canCompare) return 'country';
  return topic.generic ? 'general' : null;
}

/** The topic as worded for one reader. */
export function questionFor(topic: Topic, reader: Country, opponent: Country): Question {
  const versus = topic.versus
    ?.replaceAll('{you}', nameInSentence(reader))
    .replaceAll('{opponent}', nameInSentence(opponent));
  const text =
    topic.pairs?.[pairKey(reader.code, opponent.code)]?.[reader.code] ??
    versus ??
    topic.generic ??
    topic.subject;
  return {
    category: topic.category,
    subject: topic.subject,
    text: text.charAt(0).toUpperCase() + text.slice(1),
  };
}

/**
 * Picks a topic of the wanted kind and records it in `used`. If there are none left, anything else
 * that suits the pair will do. Nothing repeats until everything that suits them has been used.
 */
export function nextTopic(
  used: Set<string>,
  current: Topic | null,
  countryA: string,
  countryB: string,
  wanted: 'country' | Level,
  topics: Topic[] = TOPICS,
  random: () => number = Math.random,
): Topic {
  const suitable = topics.filter((topic) => kindFor(topic, countryA, countryB));
  let unused = suitable.filter((topic) => !used.has(topic.id));
  if (unused.length === 0) {
    used.clear();
    unused = suitable.length > 1 ? suitable.filter((topic) => topic.id !== current?.id) : suitable;
  }
  const matching = (kind: 'country' | Level) =>
    unused.filter((topic) =>
      kindFor(topic, countryA, countryB) === 'country' ? kind === 'country' : topic.level === kind,
    );
  // Two people from the same country have no country questions, so start them on society.
  const pool = [matching(wanted), matching('society'), unused].find((list) => list.length > 0) ?? [];
  const picked = pool[Math.floor(random() * pool.length)];
  if (!picked) throw new Error('The question bank has nothing for this pair');
  used.add(picked.id);
  return picked;
}
