import type { IncomingMessage } from 'node:http';
import { isIP } from 'node:net';
import { lookup } from 'geoip-country';
import { UNKNOWN_COUNTRY, type Country } from '@shared';

const names = new Intl.DisplayNames(['en'], { type: 'region', fallback: 'none' });
const ALIASES: Record<string, string> = { UK: 'GB' };
/** Codes Intl can name that are not countries. */
const NOT_COUNTRIES = new Set(['ZZ', 'EU', 'EZ', 'UN', 'QO', 'XA', 'XB']);

/** Returns null unless the value is a recognised two-letter country code. */
export function parseCountry(input: unknown): Country | null {
  if (typeof input !== 'string' || !/^[a-z]{2}$/i.test(input)) return null;
  const upper = input.toUpperCase();
  const code = ALIASES[upper] ?? upper;
  if (NOT_COUNTRIES.has(code)) return null;
  const name = names.of(code);
  return name ? { code, name } : null;
}

/** Where the official name reads badly in the middle of a sentence. */
const SPOKEN_NAMES: Record<string, string> = {
  GB: 'the UK',
  US: 'the US',
  AE: 'the UAE',
  BA: 'Bosnia',
  BS: 'the Bahamas',
  CD: 'the DR Congo',
  CF: 'the Central African Republic',
  CG: 'the Republic of the Congo',
  CI: 'Ivory Coast',
  DO: 'the Dominican Republic',
  GM: 'the Gambia',
  HK: 'Hong Kong',
  KM: 'the Comoros',
  MM: 'Myanmar',
  MO: 'Macau',
  MV: 'the Maldives',
  NL: 'the Netherlands',
  PH: 'the Philippines',
  PS: 'Palestine',
  VA: 'the Vatican',
};

/** "the UK", "France", "the Cook Islands". */
export function nameInSentence({ code, name }: Country): string {
  return SPOKEN_NAMES[code] ?? (name.endsWith('Islands') ? `the ${name}` : name);
}

/**
 * The visitor's address. Behind a proxy that puts it in a header of its own, that header is the one
 * to use. Otherwise, X-Forwarded-For is client-controlled except for the entries our own proxies
 * append, so we count back from the right by the number of proxies we trust.
 */
export function clientIp(
  req: IncomingMessage,
  { clientIpHeader, trustProxyHops }: { clientIpHeader: string | null; trustProxyHops: number },
): string {
  const named = clientIpHeader && req.headers[clientIpHeader];
  if (typeof named === 'string' && isIP(named)) return named;

  const direct = req.socket.remoteAddress ?? '';
  const header = req.headers['x-forwarded-for'];
  const forwarded = (Array.isArray(header) ? header.join(',') : (header ?? ''))
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);
  const chain = [...forwarded, direct];
  const ip = chain[Math.max(0, chain.length - 1 - trustProxyHops)] ?? direct;
  return ip.replace(/^::ffff:/i, '');
}

/** The IP is used for this lookup only; it is never stored or logged. */
export function countryFromIp(ip: string): Country {
  try {
    return parseCountry(lookup(ip)?.country) ?? UNKNOWN_COUNTRY;
  } catch {
    return UNKNOWN_COUNTRY;
  }
}
