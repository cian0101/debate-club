import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { nextKind } from '../server/src/debates/pacing.ts';
import { QuestionStats } from '../server/src/debates/QuestionStats.ts';

/** The kinds of question a debate moves through, given the turns spent on each one. */
function path_(hadCountry: boolean, turns: number[]) {
  let pace = { hadCountry, good: 0 };
  return turns.map((t) => {
    const step = nextKind(pace, t);
    pace = step.pace;
    return step.wanted;
  });
}

describe('pacing', () => {
  it('always follows the daily question with a country one', () => {
    expect(path_(false, [0])).toEqual(['country']);
    expect(path_(false, [50])).toEqual(['country']);
  });

  it('gets deeper with every good argument', () => {
    expect(path_(false, [12, 12, 12, 12, 12])).toEqual(['country', 'society', 'personal', 'deep', 'deep']);
  });

  it('stays level when it is only decent', () => {
    expect(path_(true, [5, 5, 12, 12, 5])).toEqual(['society', 'society', 'society', 'personal', 'personal']);
  });

  it('goes back to the flags after a dud, without losing progress', () => {
    expect(path_(true, [12, 12, 3, 4])).toEqual(['society', 'personal', 'country', 'personal']);
  });
});

describe('question stats', () => {
  it('adds up across restarts, and survives a missing file', () => {
    const file = path.join(mkdtempSync(path.join(tmpdir(), 'stats-')), 'sub/stats.json');
    const first = new QuestionStats(file);
    first.record('a', 2);
    first.record('a', 12);
    first.save();
    const second = new QuestionStats(file);
    second.record('a', 5);
    expect(second.get('a')).toEqual({ played: 3, turns: 19, duds: 1, good: 1 });
  });
});
