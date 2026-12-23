import { describe, expect, it } from 'vitest';
import { DailyPoll, topicFor } from '../server/src/daily/DailyPoll.ts';
import schedule from '../server/src/daily/schedule.json' with { type: 'json' };
import { SessionStore } from '../server/src/sessions/SessionStore.ts';

const DAY = 86_400_000;
const NOON = Date.parse('2026-12-25T12:00:00Z');
const GB = { code: 'GB', name: 'United Kingdom' };

function setup() {
  let now = NOON;
  const store = new SessionStore(1000);
  const poll = new DailyPoll(() => now);
  const vote = (choice: 'yes' | 'no', country = GB) => {
    const session = store.create(country);
    poll.vote(session, choice);
    return session;
  };
  return { poll, vote, store, advance: (ms: number) => (now += ms) };
}

describe('schedule', () => {
  it('has a different approved yes-or-no question for each day', () => {
    expect(new Set(schedule.topics).size).toBe(schedule.topics.length);
    const first = Date.parse(schedule.start) / DAY;
    for (let i = 0; i < schedule.topics.length; i++) {
      const question = topicFor(first + i).generic!;
      expect(question).toMatch(/^(If .+, would|Is|Are|Does|Do|Should|Would|Can|Could|Has|Did|Will) /);
      expect(question).not.toMatch(/ or /);
    }
    expect(topicFor(first + schedule.topics.length)).toBe(topicFor(first));
    expect(topicFor(first - 1)).toBeDefined();
  });
});

describe('daily poll', () => {
  it('gives percentages only once there are enough votes', () => {
    const { poll, vote } = setup();
    for (let i = 0; i < 29; i++) vote(i < 20 ? 'yes' : 'no');
    expect(poll.results().countries[0]).toEqual({ country: GB, votes: 29, yesPercent: null });
    vote('yes');
    expect(poll.results().countries[0]).toEqual({ country: GB, votes: 30, yesPercent: 70 });
  });

  it('counts unknown countries in the world total only', () => {
    const { poll, vote } = setup();
    vote('no', { code: 'XX', name: 'Unknown country' });
    expect(poll.results()).toEqual({ yes: 0, no: 1, countries: [] });
  });

  it('moves on at midnight UTC, keeping only yesterday’s total', () => {
    const { poll, vote, advance } = setup();
    const voter = vote('yes');
    const question = poll.topic.generic;
    const next = poll.tomorrow;
    advance(DAY / 2 - 1);
    expect(poll.rollover()).toBe(false);
    advance(1);
    expect(poll.rollover()).toBe(true);
    expect(poll.day).toBe('2026-12-26');
    expect(poll.topic).toBe(next);
    expect(poll.voteOf(voter)).toBeNull();
    expect(poll.stateFor(voter)).toMatchObject({
      endsInMs: DAY,
      myVote: null,
      results: null,
      yesterday: { question, yes: 1, no: 0 },
    });
    expect(poll.results()).toEqual({ yes: 0, no: 0, countries: [] });
  });
});
