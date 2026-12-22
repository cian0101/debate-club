import { MAX_MESSAGE_LENGTH, REPORT_REASONS, type Choice, type ReportReason } from '@shared';
import { parseCountry } from '../sessions/country.ts';

/** Control characters (tab and newline allowed), and bidi overrides that can scramble a page. */
const UNSAFE = /[\u0000-\u0008\u000B-\u001F\u007F-\u009F\u202A-\u202E\u2066-\u2069]/g;

type Fields = Record<string, unknown>;

const isObject = (value: unknown): value is Fields =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isId = (value: unknown): value is string =>
  typeof value === 'string' && /^[\w-]{8,64}$/.test(value);
const isRound = (value: unknown): value is number => Number.isInteger(value);

/** Trimmed text, or null if it is empty, too long or not text at all. */
export function cleanText(value: unknown): string | null {
  // Bound the work before running any regular expression over it.
  if (typeof value !== 'string' || value.length > MAX_MESSAGE_LENGTH * 2) return null;
  const text = value.replace(/\r\n?/g, '\n').replace(UNSAFE, '').trim();
  return text.length > 0 && text.length <= MAX_MESSAGE_LENGTH ? text : null;
}

// Each parser returns a clean, fully typed payload, or null if anything about it is wrong.
export const parse = {
  identity(p: unknown) {
    if (!isObject(p) || typeof p.showLocation !== 'boolean') return null;
    const country = parseCountry(p.country);
    return country && { country, showLocation: p.showLocation };
  },
  vote(p: unknown) {
    if (!isObject(p) || typeof p.day !== 'string') return null;
    if (p.choice !== 'yes' && p.choice !== 'no') return null;
    const choice: Choice = p.choice;
    return { day: p.day, choice };
  },
  queue(p: unknown) {
    return isObject(p) && typeof p.anyone === 'boolean' ? { anyone: p.anyone } : null;
  },
  message(p: unknown) {
    if (!isObject(p) || !isId(p.debateId) || !isId(p.clientId)) return null;
    const text = cleanText(p.text);
    return text === null ? null : { debateId: p.debateId, clientId: p.clientId, text };
  },
  typing(p: unknown) {
    if (!isObject(p) || !isId(p.debateId) || typeof p.typing !== 'boolean') return null;
    return { debateId: p.debateId, typing: p.typing };
  },
  topicRequest(p: unknown) {
    if (!isObject(p) || !isId(p.debateId) || !isRound(p.round)) return null;
    return { debateId: p.debateId, round: p.round };
  },
  topicResponse(p: unknown) {
    if (!isObject(p) || !isId(p.debateId) || !isRound(p.round)) return null;
    if (typeof p.accept !== 'boolean') return null;
    return { debateId: p.debateId, round: p.round, accept: p.accept };
  },
  debate(p: unknown) {
    return isObject(p) && isId(p.debateId) ? { debateId: p.debateId } : null;
  },
  report(p: unknown) {
    if (!isObject(p) || !isId(p.debateId)) return null;
    const reason = REPORT_REASONS.find((r) => r === p.reason);
    return reason ? { debateId: p.debateId, reason: reason as ReportReason } : null;
  },
};
