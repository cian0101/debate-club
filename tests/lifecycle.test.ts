import type { AddressInfo } from 'node:net';
import { io, type Socket } from 'socket.io-client';
import { WebSocket as RawSocket } from 'ws';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  MAX_MESSAGE_LENGTH,
  type ClientToServerEvents,
  type DebateSnapshot,
  type ServerToClientEvents,
  type SessionReady,
} from '@shared';
import { createApp } from '../server/src/app.ts';
import type { Config } from '../server/src/config.ts';
import type { Report } from '../server/src/debates/reports.ts';
import { isOwnPage } from '../server/src/sockets/registerSockets.ts';
import { questionFor, TOPICS } from '../server/src/questions/QuestionEngine.ts';

const config: Config = {
  production: false,
  port: 0,
  trustProxyHops: 0,
  clientIpHeader: 'x-test-ip',
  maxConnections: 100,
  allowIndexing: false,
  allowCountryOverride: true,
  sameCountryWaitMs: 300,
  rematchWaitMs: 200,
  reconnectGraceMs: 300,
  sessionTtlMs: 1000,
  messageHistoryLimit: 50,
  reportWindowMs: 400,
  reportsFile: '',
  statsFile: '',
  quietAfterMs: 400,
};

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** A browser tab, minus the browser: records everything the server sends it. */
class Client {
  readonly events: { name: string; data: any }[] = [];
  constructor(readonly socket: Socket<ServerToClientEvents, ClientToServerEvents>) {
    socket.onAny((name: string, data: unknown) => this.events.push({ name, data }));
  }
  /** Waits for the next unread event of this kind, and removes it. */
  async next(name: keyof ServerToClientEvents, matches: (data: any) => boolean = () => true) {
    const deadline = Date.now() + 2500;
    while (Date.now() < deadline) {
      const i = this.events.findIndex((e) => e.name === name && matches(e.data));
      if (i !== -1) return this.events.splice(i, 1)[0]!.data;
      await wait(5);
    }
    throw new Error(`Timed out waiting for ${name}`);
  }
  has(name: string) {
    return this.events.some((e) => e.name === name);
  }
  call(event: keyof ClientToServerEvents, payload?: unknown): Promise<any> {
    const args = payload === undefined ? [] : [payload];
    return (this.socket.timeout(2000) as any).emitWithAck(event, ...args);
  }
  /** The day comes from the server, as it would in a browser open at midnight. */
  vote(choice: 'yes' | 'no') {
    return this.call('daily:vote', { day: app.poll.day, choice });
  }
  say(debateId: string, text: string, clientId: string = crypto.randomUUID()) {
    return this.call('message:send', { debateId, clientId, text });
  }
}

let app: ReturnType<typeof createApp>;
let url: string;
let clients: Client[];
let reports: Report[];

async function boot(overrides: Partial<Config> = {}) {
  app = createApp({ ...config, ...overrides }, async (r) => void reports.push(r));
  await new Promise<void>((resolve) => app.httpServer.listen(0, resolve));
  url = `http://localhost:${(app.httpServer.address() as AddressInfo).port}`;
}

beforeEach(async () => {
  clients = [];
  reports = [];
  await boot();
});
afterEach(async () => {
  clients.forEach((c) => c.socket.disconnect());
  await app.close();
});

async function connect(country?: string, token?: string): Promise<[Client, SessionReady]> {
  const client = new Client(
    io(url, { auth: { country, token }, transports: ['websocket'], forceNew: true, reconnection: false }),
  );
  clients.push(client);
  return [client, await client.next('session:ready')];
}

async function debate(countryA = 'GB', countryB = 'US') {
  const [a, readyA] = await connect(countryA);
  const [b, readyB] = await connect(countryB);
  await a.vote('yes');
  await b.vote('no');
  await a.call('queue:join', { anyone: false });
  await b.call('queue:join', { anyone: false });
  const startA: DebateSnapshot = await a.next('debate:started');
  const startB: DebateSnapshot = await b.next('debate:started');
  return { a, b, readyA, readyB, startA, startB, id: startA.debateId };
}

describe('connecting', () => {
  it('issues a session with a country and an online count', async () => {
    const [a, ready] = await connect('GB');
    expect(ready.country).toEqual({ code: 'GB', name: 'United Kingdom' });
    expect(ready.debate).toBeNull();
    await connect('US');
    expect(await a.next('online', (n) => n === 2)).toBe(2);
  });

  it('falls back to an unknown country for local addresses and invalid overrides', async () => {
    expect((await connect())[1].country.code).toBe('XX');
    expect((await connect('ZZ'))[1].country.code).toBe('XX');
  });

  it('ignores country overrides when they are not allowed', async () => {
    await app.close();
    await boot({ allowCountryOverride: false });
    expect((await connect('GB'))[1].country.code).toBe('XX');
  });

  it('resumes a valid token and replaces forged ones', async () => {
    const [a, first] = await connect('GB');
    a.socket.disconnect();
    expect((await connect(undefined, first.token))[1]).toMatchObject({
      token: first.token,
      country: { code: 'GB' },
    });
    const forged = 'A'.repeat(43);
    expect((await connect('GB', forged))[1].token).not.toBe(forged);
  });

  it('keeps one live connection per session', async () => {
    const [a, ready] = await connect('GB');
    await connect('GB', ready.token);
    await a.next('session:replaced');
    expect(app.sessions.onlineCount).toBe(1);
  });
});

describe('connection limit', () => {
  it('refuses a flood from one address, and leaves others alone', async () => {
    const open = (ip: string) =>
      new Promise<boolean>((resolve) => {
        const socket = io(url, {
          transports: ['websocket'], forceNew: true, reconnection: false, extraHeaders: { 'x-test-ip': ip },
        });
        clients.push(new Client(socket));
        socket.on('connect', () => resolve(true));
        socket.on('connect_error', () => resolve(false));
      });
    const flood = await Promise.all(Array.from({ length: 30 }, () => open('8.8.8.8')));
    expect(flood.filter(Boolean)).toHaveLength(25);
    expect(await open('1.1.1.1')).toBe(true);
  });
});

describe('hostile connections', () => {
  /** A bare WebSocket that gets through the front door but never introduces itself. */
  const knock = (headers: Record<string, string> = {}) =>
    new Promise<RawSocket | null>((resolve) => {
      const raw = new RawSocket(`${url.replace('http', 'ws')}/socket.io/?EIO=4&transport=websocket`, { headers });
      raw.on('open', () => resolve(raw));
      raw.on('error', () => resolve(null));
    });

  it('counts connections that never say hello', async () => {
    const raws = await Promise.all(Array.from({ length: 40 }, () => knock({ 'x-test-ip': '8.8.8.8' })));
    await wait(100);
    expect(raws.filter((r) => r?.readyState === RawSocket.OPEN)).toHaveLength(25);
    raws.forEach((r) => r?.terminate());
    await wait(100);
    const again = await knock({ 'x-test-ip': '8.8.8.8' });
    expect(again).not.toBeNull();
    again?.terminate();
  });

  it('stops accepting anyone when full', async () => {
    await app.close();
    await boot({ maxConnections: 2 });
    const raws = [await knock(), await knock(), await knock()];
    expect(raws.map(Boolean)).toEqual([true, true, false]);
    raws.forEach((r) => r?.terminate());
  });

  it('turns away other websites, in production only', async () => {
    const isOwn = (production: boolean, headers: Record<string, string>) =>
      isOwnPage({ headers } as any, { ...config, production });
    expect(isOwn(true, { host: 'a.com', origin: 'https://a.com' })).toBe(true);
    expect(isOwn(true, { host: 'inner:8080', 'x-forwarded-host': 'a.com', origin: 'https://a.com' })).toBe(true);
    expect(isOwn(true, { host: 'a.com' })).toBe(true);
    expect(isOwn(true, { host: 'a.com', origin: 'https://evil.com' })).toBe(false);
    expect(isOwn(true, { host: 'a.com', origin: 'null' })).toBe(false);
    expect(isOwn(false, { host: 'a.com', origin: 'https://evil.com' })).toBe(true);
  });

  it('cuts off a socket that floods, including with events that skip the limiter', async () => {
    const [a] = await connect('GB');
    for (let i = 0; i < 300; i++) a.socket.emit('debate:resign', { debateId: crypto.randomUUID() }, () => {});
    await wait(200);
    expect(a.socket.connected).toBe(false);
  });
});

describe('matchmaking', () => {
  it('shows both sides both countries and the same topic', async () => {
    const { startA, startB } = await debate();
    expect(startA.debateId).toBe(startB.debateId);
    expect([startA.you.country.code, startA.opponent.country.code]).toEqual(['GB', 'US']);
    expect([startB.you.country.code, startB.opponent.country.code]).toEqual(['US', 'GB']);
    expect(startA.question.subject).toBe(startB.question.subject);
    const topic = TOPICS.find((t) => t.subject === startA.question.subject)!;
    expect(startA.question).toEqual(questionFor(topic, startA.you.country, startA.opponent.country));
    expect(startB.question).toEqual(questionFor(topic, startB.you.country, startB.opponent.country));
  });

  it('matches the same country once the waiting period has passed', async () => {
    const { startA } = await debate('GB', 'GB');
    expect(startA.opponent.country.code).toBe('GB');
  });

  it('can be cancelled, and forgets anyone who disconnects', async () => {
    const [a] = await connect('GB');
    const [b] = await connect('FR');
    await a.vote('yes');
    await b.vote('no');
    await a.call('queue:join', { anyone: false });
    await a.call('queue:join', { anyone: false });
    expect(app.matchmaker.size).toBe(1);
    await a.call('queue:leave');
    expect(app.matchmaker.size).toBe(0);
    await b.call('queue:join', { anyone: false });
    b.socket.disconnect();
    await wait(50);
    expect(app.matchmaker.size).toBe(0);
  });

  it('refuses to queue someone who is already debating', async () => {
    const { a } = await debate();
    expect((await a.call('queue:join', { anyone: false })).ok).toBe(false);
    expect(app.matchmaker.size).toBe(0);
  });
});

describe('daily question', () => {
  it('shows the question at once, but the results only after voting', async () => {
    const [a, ready] = await connect('GB');
    expect(ready.daily).toMatchObject({ question: app.poll.topic.generic, myVote: null, results: null });
    expect((await a.call('queue:join', { anyone: true })).ok).toBe(false);
    const { results } = await a.vote('yes');
    expect(results).toMatchObject({ yes: 1, no: 0 });
    expect(results.countries).toEqual([{ country: ready.country, votes: 1, yesPercent: null }]);
  });

  it('counts a session once, even across a refresh, and rejects a closed question', async () => {
    const [a, ready] = await connect('GB');
    await a.vote('yes');
    await a.vote('no');
    a.socket.disconnect();
    const [b, again] = await connect('GB', ready.token);
    expect(again.daily).toMatchObject({ myVote: 'yes', results: { yes: 1, no: 0 } });
    expect((await b.call('daily:vote', { day: '2020-01-01', choice: 'no' })).ok).toBe(false);
    for (const bad of [null, {}, { day: app.poll.day, choice: 'maybe' }]) {
      expect((await b.call('daily:vote', bad)).ok).toBe(false);
    }
  });

  it('updates people who have voted, and only them', async () => {
    const [a] = await connect('GB');
    const [b] = await connect('FR');
    const [c] = await connect('US');
    await a.vote('yes');
    await b.vote('no');
    const update = await a.next('daily:results', (p) => p.results.no === 1);
    expect(update.results.yes).toBe(1);
    await wait(1100);
    expect(c.has('daily:results')).toBe(false);
  });

  it('matches opposite votes and opens on the daily question', async () => {
    const { startA, startB, a, b, id } = await debate();
    expect(startA.question.text).toBe(app.poll.topic.generic);
    expect(startA.votes).toEqual({ you: 'yes', opponent: 'no' });
    expect(startB.votes).toEqual({ you: 'no', opponent: 'yes' });
    await a.call('topic:request', { debateId: id, round: 1 });
    await b.call('topic:respond', { debateId: id, round: 1, accept: true });
    expect((await a.next('debate:status', (s) => s.round === 2)).votes).toBeNull();
  });

  it('opens on something else when two people who agree accept anyone', async () => {
    const [a] = await connect('GB');
    const [b] = await connect('FR');
    for (const c of [a, b]) {
      await c.vote('yes');
      await c.call('queue:join', { anyone: true });
    }
    const start: DebateSnapshot = await a.next('debate:started');
    expect(start.votes).toBeNull();
    expect(start.question.text).not.toBe(app.poll.topic.generic);
  });
});

describe('identity', () => {
  const IE = { code: 'IE', name: 'Ireland' };
  const GB = { code: 'GB', name: 'United Kingdom' };

  async function opponentSees(country: string, showLocation: boolean) {
    const [a] = await connect('GB');
    const [b] = await connect('FR');
    expect((await a.call('identity:set', { country, showLocation })).ok).toBe(true);
    await a.vote('yes');
    await b.vote('no');
    await a.call('queue:join', { anyone: false });
    await b.call('queue:join', { anyone: false });
    const start: DebateSnapshot = await b.next('debate:started');
    return { a, b, seen: start.opponent };
  }

  it('shows a different detected location beside the chosen country', async () => {
    expect((await opponentSees('IE', true)).seen).toEqual({ country: IE, location: GB });
  });

  it('never tells an opponent that a location is being withheld', async () => {
    const { b, seen } = await opponentSees('IE', false);
    expect(seen).toEqual({ country: IE, location: null });
    expect(JSON.stringify(b.events)).not.toContain('United Kingdom');
  });

  it('shows one country when chosen and detected are the same', async () => {
    expect((await opponentSees('GB', true)).seen).toEqual({ country: GB, location: null });
  });

  it('counts votes for the chosen country, and moves them if it changes', async () => {
    const [a] = await connect('GB');
    await a.call('identity:set', { country: 'IE', showLocation: true });
    const { results } = await a.vote('yes');
    expect(results.countries.map((c: any) => c.country.code)).toEqual(['IE']);
    await a.call('identity:set', { country: 'FR', showLocation: true });
    expect(app.poll.results().countries.map((c) => c.country.code)).toEqual(['FR']);
    expect(app.poll.results().yes).toBe(1);
  });

  it('refuses invalid countries, and changes during a debate', async () => {
    const [a] = await connect('GB');
    for (const country of ['ZZ', 'England', '', null, 4]) {
      expect((await a.call('identity:set', { country, showLocation: true })).ok).toBe(false);
    }
    const { a: debating } = await debate('GB', 'US');
    expect((await debating.call('identity:set', { country: 'IE', showLocation: true })).ok).toBe(false);
  });
});

describe('conversation', () => {
  it('delivers messages in real time without exposing any identifiers', async () => {
    const { a, b, id, readyA } = await debate();
    const sent = await a.say(id, '  <b>Hello</b>\u202E  ');
    expect(sent.message).toMatchObject({ author: 'you', text: '<b>Hello</b>' });
    const { message } = await b.next('debate:message');
    expect(Object.keys(message).sort()).toEqual(['at', 'author', 'id', 'text']);
    expect(message).toMatchObject({ author: 'opponent', text: '<b>Hello</b>' });
    expect(JSON.stringify(b.events)).not.toContain(readyA.token);
  });

  it('relays typing', async () => {
    const { a, b, id } = await debate();
    a.socket.emit('typing', { debateId: id, typing: true });
    expect((await b.next('debate:typing')).typing).toBe(true);
    a.socket.emit('typing', { debateId: id, typing: false });
    expect((await b.next('debate:typing')).typing).toBe(false);
  });

  it('posts a retried message only once', async () => {
    const { a, b, id } = await debate();
    const first = await a.say(id, 'once', 'client-id-1');
    const retry = await a.say(id, 'once', 'client-id-1');
    expect(retry).toEqual(first);
    await b.next('debate:message');
    await wait(50);
    expect(b.has('debate:message')).toBe(false);
  });

  it('rejects malformed input and survives it', async () => {
    const { a, id } = await debate();
    for (const text of ['', '   ', 'x'.repeat(MAX_MESSAGE_LENGTH + 1), 5, null, { a: 1 }]) {
      expect((await a.say(id, text as string)).ok).toBe(false);
    }
    for (const payload of [null, 'x', [], { debateId: id }, { debateId: { $ne: 1 } }]) {
      expect((await a.call('message:send', payload)).ok).toBe(false);
      expect((await a.call('debate:resign', payload === null ? null : { debateId: 4 })).ok).toBe(false);
    }
    (a.socket as any).emit('message:send');
    (a.socket as any).emit('debate:resign');
    (a.socket as any).emit('topic:request', 1, 2, 3);
    expect((await a.say(id, 'still here')).ok).toBe(true);
  });

  it('blocks slurs and links without ending the debate', async () => {
    const { a, b, id } = await debate();
    expect((await a.say(id, 'look at www.example.com')).error).toMatch(/Links/);
    expect((await a.say(id, 'kys')).ok).toBe(false);
    expect((await a.say(id, 'that is bollocks')).ok).toBe(true);
    expect((await b.next('debate:message')).message.text).toBe('that is bollocks');
  });

  it('rate limits floods', async () => {
    const { a, id } = await debate();
    const results = await Promise.all(Array.from({ length: 20 }, (_, i) => a.say(id, `spam ${i}`)));
    const accepted = results.filter((r) => r.ok).length;
    expect(accepted).toBeGreaterThanOrEqual(6);
    expect(accepted).toBeLessThan(9);
  });

  it('can still be left while rate limited', async () => {
    const { a, b, id } = await debate();
    await Promise.all(Array.from({ length: 60 }, () => a.say(id, 'spam')));
    expect((await a.call('debate:resign', { debateId: id })).ok).toBe(true);
    await b.next('debate:ended');
  });

  it('isolates simultaneous debates', async () => {
    const one = await debate('GB', 'US');
    const two = await debate('FR', 'JP');
    expect(one.id).not.toBe(two.id);
    // An outsider who knows the id still cannot do anything with it.
    expect((await one.a.say(two.id, 'intruder')).ok).toBe(false);
    expect((await one.a.call('topic:request', { debateId: two.id, round: 1 })).ok).toBe(false);
    expect((await one.a.call('debate:resign', { debateId: two.id })).ok).toBe(false);
    expect((await one.a.call('opponent:block', { debateId: two.id })).ok).toBe(false);
    await one.a.say(one.id, 'private');
    await one.b.next('debate:message');
    await wait(50);
    expect(two.a.has('debate:message') || two.b.has('debate:message')).toBe(false);
    expect((await two.a.say(two.id, 'fine')).ok).toBe(true);
  });
});

describe('changing topic', () => {
  it('needs both sides to agree, then changes for both', async () => {
    const { a, b, id, startA } = await debate();
    await a.say(id, 'before');
    await a.call('topic:request', { debateId: id, round: 1 });
    expect((await a.next('debate:status')).topicRequest).toBe('you');
    expect(await b.next('debate:status')).toMatchObject({ topicRequest: 'opponent', round: 1 });

    // Asking twice, or answering yourself, is not agreement.
    await a.call('topic:request', { debateId: id, round: 1 });
    expect((await a.call('topic:respond', { debateId: id, round: 1, accept: true })).ok).toBe(false);
    expect(app.debates.snapshotFor([...sessionsOf()][0]!)!.round).toBe(1);

    await b.call('topic:respond', { debateId: id, round: 1, accept: true });
    const [statusA, statusB] = [await a.next('debate:status'), await b.next('debate:status')];
    expect(statusA).toMatchObject({ round: 2, topicRequest: null });
    expect(statusB).toMatchObject({ round: 2, topicRequest: null });
    expect(statusA.question.subject).toBe(statusB.question.subject);
    expect(statusA.question.subject).not.toBe(startA.question.subject);
    for (const c of [a, b]) {
      const { message } = await c.next('debate:message', (d) => d.message.author === 'system');
      expect(message.text).toBe(`New topic: ${statusA.question.subject}`);
    }
  });

  it('keeps the topic when declined, and stops the asker from nagging', async () => {
    const { a, b, id, startA } = await debate();
    await a.call('topic:request', { debateId: id, round: 1 });
    await a.next('debate:status');
    await b.call('topic:respond', { debateId: id, round: 1, accept: false });
    const status = await a.next('debate:status');
    expect(status).toMatchObject({ round: 1, topicRequest: null, question: startA.question });
    expect((await a.call('topic:request', { debateId: id, round: 1 })).ok).toBe(false);
    expect((await b.call('topic:request', { debateId: id, round: 1 })).ok).toBe(true);
  });

  it('treats simultaneous requests as agreement, and moves on exactly once', async () => {
    const { a, b, id } = await debate();
    await Promise.all([
      a.call('topic:request', { debateId: id, round: 1 }),
      b.call('topic:request', { debateId: id, round: 1 }),
    ]);
    await a.next('debate:status', (s) => s.round === 2);
    // Late events from the previous round must not affect the new one.
    expect((await a.call('topic:request', { debateId: id, round: 1 })).ok).toBe(false);
    expect((await b.call('topic:respond', { debateId: id, round: 1, accept: true })).ok).toBe(false);
    await wait(50);
    const rounds = a.events.filter((e) => e.name === 'debate:status').map((e) => e.data.round);
    expect(rounds.every((r) => r === 1)).toBe(true); // only the request that came before
    expect((await a.call('topic:request', { debateId: id, round: 2 })).ok).toBe(true);
  });
});

describe('pacing', () => {
  it('goes from the daily question to a country one, then general if they are arguing', async () => {
    const { a, b, id } = await debate('GB', 'FR');
    const change = async (round: number) => {
      await a.call('topic:request', { debateId: id, round });
      await b.call('topic:respond', { debateId: id, round, accept: true });
      const { question } = await a.next('debate:status', (s) => s.round === round + 1);
      return TOPICS.find((t) => t.subject === question.subject)!;
    };
    expect((await change(1)).versus).toBeDefined();
    expect((await change(2)).versus).toBeDefined(); // nobody spoke, so back to the flags
    for (const text of ['one', 'two']) {
      await a.say(id, text);
      await b.say(id, text);
    }
    expect((await change(3)).level).toBe('society');
    const daily = app.stats.get(app.poll.topic.id);
    expect(daily).toEqual({ played: 1, turns: 0, duds: 1, good: 0 });
  });

  it('offers a new question after a silence, until someone speaks', async () => {
    const { a, b, id } = await debate();
    expect((await a.next('debate:status', (s) => s.goneQuiet)).topicRequest).toBeNull();
    await b.next('debate:status', (s) => s.goneQuiet);
    await a.say(id, 'still here');
    expect((await b.next('debate:status')).goneQuiet).toBe(false);
  });
});

describe('ending a debate', () => {
  it('ends on resignation, refuses further messages and lets both play again', async () => {
    const { a, b, id } = await debate();
    await a.call('debate:resign', { debateId: id });
    expect((await a.next('debate:ended')).reason).toBe('you-resigned');
    expect((await b.next('debate:ended')).reason).toBe('opponent-resigned');
    expect((await a.say(id, 'late')).ok).toBe(false);
    expect((await b.say(id, 'late')).ok).toBe(false);

    await a.call('queue:join', { anyone: false });
    await b.call('queue:join', { anyone: false });
    const again = await a.next('debate:started');
    expect(again.debateId).not.toBe(id);
    expect((await b.next('debate:started')).messages).toEqual([]);
    // Something still in flight for the old debate must not land in the new one.
    expect((await a.say(id, 'late')).ok).toBe(false);
    expect((await b.call('debate:resign', { debateId: id })).ok).toBe(false);
  });

  it('survives a refresh with the conversation intact', async () => {
    const { a, b, id, readyA } = await debate();
    await a.say(id, 'mine');
    await b.say(id, 'yours');
    a.socket.disconnect();
    expect((await b.next('debate:status')).opponentConnected).toBe(false);
    expect((await b.say(id, 'while you were out')).ok).toBe(true);

    const [a2, ready] = await connect('GB', readyA.token);
    expect(ready.debate!.debateId).toBe(id);
    expect(ready.debate!.messages.map((m) => [m.author, m.text])).toEqual([
      ['you', 'mine'],
      ['opponent', 'yours'],
      ['opponent', 'while you were out'],
    ]);
    expect((await b.next('debate:status')).opponentConnected).toBe(true);
    await wait(config.reconnectGraceMs + 100);
    expect(b.has('debate:ended')).toBe(false);
    expect((await a2.say(id, 'back')).ok).toBe(true);
  });

  it('reports a lost connection as a disconnection, not a resignation', async () => {
    const { a, b, readyA } = await debate();
    a.socket.disconnect();
    await wait(100);
    expect(b.has('debate:ended')).toBe(false);
    expect((await b.next('debate:ended')).reason).toBe('opponent-disconnected');
    const [, ready] = await connect('GB', readyA.token);
    expect(ready).toMatchObject({ debate: null, missedEnd: 'you-disconnected' });
  });

  it('leaves no ghosts behind', async () => {
    const { a, b } = await debate();
    a.socket.disconnect();
    b.socket.disconnect();
    await wait(config.reconnectGraceMs + config.reportWindowMs + 200);
    expect(app.debates.size).toBe(0);
    expect(app.sessions.onlineCount).toBe(0);
    app.sessions.sweep(Date.now() + 5000);
    expect(app.sessions.size).toBe(0);
  });
});

describe('blocking and reporting', () => {
  it('ends the debate at once and never matches the pair again', async () => {
    const { a, b, id } = await debate();
    await a.call('opponent:block', { debateId: id });
    expect((await a.next('debate:ended')).reason).toBe('you-left');
    expect((await b.next('debate:ended')).reason).toBe('opponent-left');
    await a.call('queue:join', { anyone: false });
    await b.call('queue:join', { anyone: false });
    await wait(1200); // several matchmaking passes, well past the rematch wait
    expect(a.has('debate:started')).toBe(false);
  });

  it('saves one report with the conversation, and blocks', async () => {
    const { a, b, id } = await debate();
    await b.say(id, 'something vile');
    await a.call('opponent:report', { debateId: id, reason: 'hate' });
    await a.call('opponent:report', { debateId: id, reason: 'hate' });
    expect(reports).toHaveLength(1);
    expect(reports[0]).toMatchObject({
      reason: 'hate',
      reporterCountry: 'GB',
      reportedCountry: 'US',
      messages: [{ author: 'reported', text: 'something vile' }],
    });
    expect((await b.next('debate:ended')).reason).toBe('opponent-left');
  });

  it('still accepts a report just after the abuser resigns, but not forever', async () => {
    const { a, b, id } = await debate();
    await b.say(id, 'insult and run');
    await b.call('debate:resign', { debateId: id });
    expect((await a.call('opponent:report', { debateId: id, reason: 'nonsense' })).ok).toBe(false);
    expect((await a.call('opponent:report', { debateId: id, reason: 'harassment' })).ok).toBe(true);
    expect(reports[0]!.messages).toHaveLength(1);
    await wait(config.reportWindowMs + 100);
    expect((await b.call('opponent:report', { debateId: id, reason: 'spam' })).ok).toBe(false);
  });
});

function sessionsOf() {
  // Private on purpose; only the tests need to look inside.
  return (app.sessions as any).byId.values() as Iterable<import('../server/src/sessions/SessionStore.ts').Session>;
}
