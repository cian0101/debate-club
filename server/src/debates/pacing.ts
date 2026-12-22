import type { Level } from '../questions/QuestionEngine.ts';

/** Turns on a question: how often the speaker changed. Ten messages into silence is one turn. */
export const DECENT_TURNS = 4;
export const GOOD_TURNS = 10;

const LEVELS: Level[] = ['society', 'personal', 'deep'];

export interface Pace {
  /** Whether they have had a question about their two countries yet. */
  hadCountry: boolean;
  /** Good arguments so far, which decide how personal the questions may get. */
  good: number;
}

/**
 * Flags give two strangers something to fight about. Once they are really talking they need them
 * less, and the questions open up: society, then personal, then the big ones. A question that falls
 * flat goes back to the flags.
 */
export function nextKind(pace: Pace, turns: number): { pace: Pace; wanted: 'country' | Level } {
  // The first change is always to a country question, however the opening one went.
  if (!pace.hadCountry) return { pace: { ...pace, hadCountry: true }, wanted: 'country' };
  if (turns < DECENT_TURNS) return { pace, wanted: 'country' };

  const good = turns >= GOOD_TURNS ? pace.good + 1 : pace.good;
  return { pace: { ...pace, good }, wanted: LEVELS[Math.min(Math.max(good, 1), LEVELS.length) - 1]! };
}
