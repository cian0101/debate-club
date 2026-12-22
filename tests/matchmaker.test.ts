import { beforeEach, describe, expect, it } from 'vitest';
import { Matchmaker } from '../server/src/matchmaking/Matchmaker.ts';
import { SessionStore, type Session } from '../server/src/sessions/SessionStore.ts';

let store: SessionStore;
let matches: [Session, Session][];
let mm: Matchmaker;
const player = (code: string) => store.create({ code, name: code });

beforeEach(() => {
  store = new SessionStore(1000);
  matches = [];
  mm = new Matchmaker({
    sameCountryWaitMs: 8000,
    rematchWaitMs: 5000,
    onMatch: (a, b) => {
      a.debateId = b.debateId = 'd';
      matches.push([a, b]);
    },
  });
});

describe('matchmaker', () => {
  it('matches different countries immediately', () => {
    const [a, b] = [player('GB'), player('US')];
    mm.join(a, 0);
    mm.join(b, 0);
    expect(matches).toEqual([[a, b]]);
    expect(mm.size).toBe(0);
  });

  it('never matches a session with itself or queues it twice', () => {
    const a = player('GB');
    mm.join(a, 0);
    mm.join(a, 0);
    expect(mm.size).toBe(1);
    mm.run(1e9);
    expect(matches).toHaveLength(0);
  });

  it('refuses anyone already in a debate', () => {
    const a = player('GB');
    a.debateId = 'busy';
    mm.join(a, 0);
    expect(mm.size).toBe(0);
  });

  it('matches the same country only after the waiting period', () => {
    mm.join(player('GB'), 0);
    mm.join(player('GB'), 1000);
    mm.run(7999);
    expect(matches).toHaveLength(0);
    mm.run(8000);
    expect(matches).toHaveLength(1);
  });

  it('prefers a different country even after the same-country wait has passed', () => {
    const [a, same, foreign] = [player('GB'), player('GB'), player('FR')];
    mm.join(a, 0);
    mm.join(same, 0);
    a.blocked.add(foreign.id); // hold everything until the final run
    same.blocked.add(foreign.id);
    mm.join(foreign, 1);
    a.blocked.clear();
    mm.run(9000);
    expect(matches).toEqual([[a, foreign]]);
  });

  it('avoids an immediate rematch when someone else is available', () => {
    const [a, b, c] = [player('GB'), player('US'), player('FR')];
    a.lastOpponentId = b.id;
    b.lastOpponentId = a.id;
    mm.join(a, 0);
    mm.join(b, 0);
    expect(matches).toHaveLength(0);
    mm.join(c, 100);
    expect(matches).toEqual([[a, c]]);
  });

  it('allows a rematch when nobody else turns up', () => {
    const [a, b] = [player('GB'), player('US')];
    a.lastOpponentId = b.id;
    b.lastOpponentId = a.id;
    mm.join(a, 0);
    mm.join(b, 0);
    mm.run(5000);
    expect(matches).toHaveLength(1);
  });

  it('never matches blocked users, whichever side blocked', () => {
    const [a, b] = [player('GB'), player('US')];
    b.blocked.add(a.id);
    mm.join(a, 0);
    mm.join(b, 0);
    mm.run(1e9);
    expect(matches).toHaveLength(0);
  });

  it('drops anyone who leaves the queue', () => {
    const a = player('GB');
    mm.join(a, 0);
    mm.leave(a);
    mm.join(player('US'), 0);
    expect(matches).toHaveLength(0);
  });
});
