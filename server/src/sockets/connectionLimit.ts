import { createHmac, randomBytes } from 'node:crypto';
import { BlockList, isIP, isIPv6 } from 'node:net';
import { TokenBucket } from './rateLimit.ts';

/** Generous, because a school, an office or a phone network can share one address. */
const MAX_OPEN = 25;
const MAX_BURST = 60;
const PER_SECOND = 0.2;

const internal = new BlockList();
for (const [net, bits] of [['10.0.0.0', 8], ['172.16.0.0', 12], ['192.168.0.0', 16], ['127.0.0.0', 8], ['100.64.0.0', 10]] as const) {
  internal.addSubnet(net, bits, 'ipv4');
}
internal.addSubnet('fc00::', 7, 'ipv6');
internal.addAddress('::1', 'ipv6');

/** One home usually holds a whole /64 of IPv6 addresses, so count them as one. */
function network(ip: string): string {
  if (!isIPv6(ip)) return ip;
  const [head = '', tail] = ip.toLowerCase().split('::');
  const start = head ? head.split(':') : [];
  const end = tail ? tail.split(':') : [];
  const missing = tail === undefined ? 0 : 8 - start.length - end.length;
  return [...start, ...Array<string>(missing).fill('0'), ...end].slice(0, 4).map((g) => parseInt(g, 16).toString(16)).join(':');
}

/**
 * Limits how many connections one address can hold and open. Addresses are only held scrambled,
 * with a key that changes on every restart, and are forgotten once they go quiet.
 */
export class ConnectionLimit {
  private readonly key = randomBytes(32);
  private readonly seen = new Map<string, { open: number; bucket: TokenBucket; last: number }>();

  /** Whether another connection would be refused, without counting this as one. */
  isFull(ip: string): boolean {
    const entry = this.seen.get(this.idFor(ip) ?? '');
    return entry !== undefined && entry.open >= MAX_OPEN;
  }

  /** Returns a function to call when the connection closes, or null if it should be refused. */
  open(ip: string, now = Date.now()): (() => void) | null {
    const id = this.idFor(ip);
    if (id === null) return () => {};
    let entry = this.seen.get(id);
    if (!entry) this.seen.set(id, (entry = { open: 0, bucket: new TokenBucket(MAX_BURST, PER_SECOND), last: now }));
    entry.last = now;
    if (entry.open >= MAX_OPEN || !entry.bucket.take(now)) return null;
    entry.open += 1;
    let closed = false;
    return () => {
      if (closed) return;
      closed = true;
      entry.open -= 1;
    };
  }

  private idFor(ip: string): string | null {
    // A private address means a developer, or a proxy that did not say who it was speaking for.
    // Limiting that would lock everyone out together.
    if (!isIP(ip) || internal.check(ip, isIPv6(ip) ? 'ipv6' : 'ipv4')) return null;
    return createHmac('sha256', this.key).update(network(ip)).digest('base64');
  }

  /** Forgets addresses with nothing open that have been quiet for ten minutes. */
  sweep(now = Date.now()): void {
    for (const [id, { open, last }] of this.seen) {
      if (open === 0 && now - last > 600_000) this.seen.delete(id);
    }
  }

  get size(): number {
    return this.seen.size;
  }
}
