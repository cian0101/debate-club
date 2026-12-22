import {
  MIN_VOTES_FOR_PERCENT,
  UNKNOWN_COUNTRY,
  type Choice,
  type Country,
  type Daily,
  type PollResults,
} from '@shared';
import { TOPICS, type Topic } from '../questions/QuestionEngine.ts';
import type { Session } from '../sessions/SessionStore.ts';
import schedule from './schedule.json' with { type: 'json' };

const DAY_MS = 86_400_000;

interface Tally {
  country: Country;
  yes: number;
  no: number;
}

/** The scheduled topic for a day, starting again once every one has been used. */
export function topicFor(dayNumber: number): Topic {
  const { start, topics } = schedule;
  const offset = dayNumber - Date.parse(start) / DAY_MS;
  const id = topics[((offset % topics.length) + topics.length) % topics.length];
  const topic = TOPICS.find((t) => t.id === id);
  if (!topic?.generic) throw new Error(`Daily question "${id}" is not an approved general question`);
  return topic;
}

/**
 * Today's question and its votes. Only totals are kept: a vote is remembered on the voter's own
 * temporary session, and nowhere else. A restart sets the totals back to zero.
 */
export class DailyPoll {
  private dayNumber: number;
  private tallies = new Map<string, Tally>();
  private yesterday: Daily['yesterday'] = null;
  private changed = false;

  constructor(private readonly now: () => number = Date.now) {
    this.dayNumber = Math.floor(now() / DAY_MS);
  }

  get day(): string {
    return new Date(this.dayNumber * DAY_MS).toISOString().slice(0, 10);
  }

  get topic(): Topic {
    return topicFor(this.dayNumber);
  }

  get tomorrow(): Topic {
    return topicFor(this.dayNumber + 1);
  }

  /** Moves on to the new question if midnight UTC has passed. */
  rollover(): boolean {
    const today = Math.floor(this.now() / DAY_MS);
    if (today === this.dayNumber) return false;
    const { yes, no } = this.results();
    const wasYesterday = today === this.dayNumber + 1;
    this.yesterday = wasYesterday && yes + no > 0 ? { question: this.topic.generic!, yes, no } : null;
    this.dayNumber = today;
    this.tallies.clear();
    this.changed = false;
    return true;
  }

  voteOf(session: Session): Choice | null {
    return session.vote?.day === this.day ? session.vote.choice : null;
  }

  /** The first vote of a session counts. Later ones are ignored. */
  vote(session: Session, choice: Choice): void {
    if (this.voteOf(session)) return;
    session.vote = { day: this.day, choice };
    this.tally(session.country)[choice] += 1;
    this.changed = true;
  }

  /** Someone who votes and then changes country takes their vote with them. */
  changeCountry(session: Session, to: Country): void {
    const choice = this.voteOf(session);
    if (!choice || to.code === session.country.code) return;
    this.tally(session.country)[choice] -= 1;
    this.tally(to)[choice] += 1;
    this.changed = true;
  }

  results(): PollResults {
    const all = [...this.tallies.values()].filter((t) => t.yes + t.no > 0);
    const sum = (choice: Choice) => all.reduce((total, t) => total + t[choice], 0);
    return {
      yes: sum('yes'),
      no: sum('no'),
      countries: all
        .filter((t) => t.country.code !== UNKNOWN_COUNTRY.code)
        .map(({ country, yes, no }) => ({
          country,
          votes: yes + no,
          yesPercent: yes + no >= MIN_VOTES_FOR_PERCENT ? Math.round((100 * yes) / (yes + no)) : null,
        }))
        .sort((a, b) => b.votes - a.votes),
    };
  }

  stateFor(session: Session | null): Daily {
    const myVote = session && this.voteOf(session);
    return {
      day: this.day,
      question: this.topic.generic!,
      endsInMs: (this.dayNumber + 1) * DAY_MS - this.now(),
      myVote,
      results: myVote ? this.results() : null,
      yesterday: this.yesterday,
    };
  }

  /** Whether there have been votes since this was last asked. */
  takeChanged(): boolean {
    const changed = this.changed;
    this.changed = false;
    return changed;
  }

  private tally(country: Country): Tally {
    let tally = this.tallies.get(country.code);
    if (!tally) this.tallies.set(country.code, (tally = { country, yes: 0, no: 0 }));
    return tally;
  }
}
