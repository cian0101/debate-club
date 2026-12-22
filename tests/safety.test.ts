import { describe, expect, it } from 'vitest';
import { ConnectionLimit } from '../server/src/sockets/connectionLimit.ts';
import { messageProblem } from '../server/src/sockets/messageFilter.ts';

describe('message filter', () => {
  it.each([
    'That is bullshit and you know it.', 'What the fuck are you on about?', 'You absolute muppet',
    'There is a chink in your armour of logic', 'What about abolition? Aboriginal rights?',
    'Pakistan beat India at cricket', 'El gato negro es bonito', 'I went to Scunthorpe to watch Arsenal',
    'e.g. taxes. No.Seriously', 'He said 3.5 million people, i.e. everyone', 'Skyscrapers and monkeys',
    'It would flag up problems', 'She is a retired teacher', 'Dykes in the Netherlands hold back the sea',
    'Golliwogs were in the old books', 'Should murderers be executed? Kill the bill!',
  ])('allows: %s', (text) => {
    expect(messageProblem(text)).toBeNull();
  });

  it.each(['you n1gger', 'fag', 'go k1ll yourself', 'kys', 'dirty paki', 'r3tard'])('blocks: %s', (text) => {
    expect(messageProblem(text)).toMatch(/not allowed/);
  });

  it.each(['https://x.y', 'www.spam.example', 'join discord.gg/abc', 'mail me: a@gmail.com'])('blocks link: %s', (text) => {
    expect(messageProblem(text)).toMatch(/Links/);
  });
});

describe('connection limit', () => {
  it('frees a place when a connection closes, once', () => {
    const limit = new ConnectionLimit();
    const closers = Array.from({ length: 25 }, () => limit.open('8.8.8.8'));
    expect(limit.open('8.8.8.8')).toBeNull();
    closers[0]!();
    closers[0]!();
    expect(limit.open('8.8.8.8')).not.toBeNull();
    expect(limit.open('8.8.8.8')).toBeNull();
  });

  it('limits rapid reconnecting, and recovers', () => {
    const limit = new ConnectionLimit();
    const now = Date.now();
    for (let i = 0; i < 60; i++) limit.open('8.8.8.8', now)!();
    expect(limit.open('8.8.8.8', now)).toBeNull();
    expect(limit.open('8.8.8.8', now + 10_000)).not.toBeNull();
  });

  it('counts one IPv6 home as one, and never limits private addresses', () => {
    const limit = new ConnectionLimit();
    for (let i = 1; i <= 25; i++) expect(limit.open(`2a00:23c4:1:2::${i.toString(16)}`)).not.toBeNull();
    expect(limit.open('2a00:23c4:1:2:ffff::1')).toBeNull();
    expect(limit.open('2a00:23c4:1:3::1')).not.toBeNull();
    for (const ip of ['10.1.2.3', '127.0.0.1', '::1', '', 'nonsense']) {
      for (let i = 0; i < 100; i++) expect(limit.open(ip)).not.toBeNull();
    }
  });

  it('forgets quiet addresses', () => {
    const limit = new ConnectionLimit();
    limit.open('8.8.8.8')!();
    limit.open('1.1.1.1');
    limit.sweep(Date.now() + 700_000);
    expect(limit.size).toBe(1);
  });
});
