import type { IncomingMessage } from 'node:http';
import { describe, expect, it } from 'vitest';
import { clientIp, countryFromIp, parseCountry } from '../server/src/sessions/country.ts';
import { SessionStore } from '../server/src/sessions/SessionStore.ts';
import { TokenBucket } from '../server/src/sockets/rateLimit.ts';

const GB = { code: 'GB', name: 'United Kingdom' };
const request = (remoteAddress: string, forwarded?: string) =>
  ({ socket: { remoteAddress }, headers: { 'x-forwarded-for': forwarded } }) as unknown as IncomingMessage;

describe('country detection', () => {
  it('resolves public IPs and falls back for private or invalid ones', () => {
    expect(countryFromIp('8.8.8.8').code).toBe('US');
    expect(countryFromIp('2a00:23c4::1').code).toBe('GB');
    for (const ip of ['127.0.0.1', '192.168.1.4', '::1', '', 'nonsense']) {
      expect(countryFromIp(ip).code).toBe('XX');
    }
  });

  it('accepts only real country codes', () => {
    expect(parseCountry('gb')).toEqual(GB);
    expect(parseCountry('UK')).toEqual(GB);
    for (const bad of ['ZZ', 'QQ', 'EU', 'GBR', '', null, 7, {}, '<b']) {
      expect(parseCountry(bad)).toBeNull();
    }
  });

  it('ignores X-Forwarded-For unless a proxy is trusted', () => {
    const hops = (trustProxyHops: number) => ({ clientIpHeader: null, trustProxyHops });
    expect(clientIp(request('::ffff:5.6.7.8', '1.1.1.1'), hops(0))).toBe('5.6.7.8');
    expect(clientIp(request('10.0.0.1', '1.1.1.1, 5.6.7.8'), hops(1))).toBe('5.6.7.8');
    expect(clientIp(request('10.0.0.1'), hops(1))).toBe('10.0.0.1');
  });

  it("uses the host's own header when there is one, and ignores nonsense in it", () => {
    const config = { clientIpHeader: 'cf-connecting-ip', trustProxyHops: 0 };
    const req = request('10.0.0.1', '1.1.1.1');
    expect(clientIp(req, config)).toBe('10.0.0.1');
    req.headers['cf-connecting-ip'] = '5.6.7.8';
    expect(clientIp(req, config)).toBe('5.6.7.8');
    req.headers['cf-connecting-ip'] = 'nonsense';
    expect(clientIp(req, config)).toBe('10.0.0.1');
  });
});

describe('sessions', () => {
  it('finds issued tokens and rejects anything else', () => {
    const store = new SessionStore(1000);
    const session = store.create(GB);
    expect(store.find(session.token)).toBe(session);
    for (const bad of [session.id, 'x'.repeat(43), '', undefined, { a: 1 }]) {
      expect(store.find(bad)).toBeUndefined();
    }
  });

  it('sweeps only expired sessions that are offline and not debating', () => {
    const store = new SessionStore(1000);
    const online = store.create(GB);
    online.socketId = 's1';
    const debating = store.create(GB);
    debating.debateId = 'd1';
    const gone = store.create(GB);
    online.blocked.add(gone.id);

    store.sweep(Date.now() + 500);
    expect(store.size).toBe(3);
    store.sweep(Date.now() + 5000);
    expect(store.size).toBe(2);
    expect(store.find(gone.token)).toBeUndefined();
    expect(online.blocked.size).toBe(0);
  });
});

describe('rate limiting', () => {
  it('allows a burst, then refills over time', () => {
    const bucket = new TokenBucket(3, 1);
    const t = Date.now();
    expect([1, 2, 3, 4].map(() => bucket.take(t))).toEqual([true, true, true, false]);
    expect(bucket.take(t + 1000)).toBe(true);
    expect(bucket.take(t + 1000)).toBe(false);
  });
});
