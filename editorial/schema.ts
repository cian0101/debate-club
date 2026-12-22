/**
 * The format of files in editorial/research, and the checks they must pass.
 * The reasoning behind each rule is in METHODOLOGY.md.
 */

/** A value for each of the two countries, keyed by country code. */
export type PerCountry<T> = Record<string, T>;

export interface ResearchFile {
  /** Alphabetical, for example "AR-GB". Same as the file name. */
  pair: string;
  issues: Issue[];
}

export interface Issue {
  id: string;
  category: string;
  /** Neutral name shown to both players. */
  subject: string;
  /** Existing topic in the question bank that this belongs to, or null if it needs a new one. */
  bankTopic: string | null;

  // Stage 3: understanding the conflict
  disagreement: string;
  whyItMatters: PerCountry<string>;
  perspectives: PerCountry<{ argument: string; dissent: string }>;
  tension: string;
  relevanceToday: string;
  claims: Claim[];
  sources: Source[];
  sensitivity: string | null;

  // Stages 4 and 5
  prompts: PromptPair[];
  tests: Tests;

  // Stage 6
  status: 'researched' | 'in_review' | 'approved' | 'rejected' | 'retired';
  rejection: { code: RejectionCode; reason: string } | null;
  /** Human decisions only, oldest first. */
  reviews: Review[];
  volatility: 'live' | 'slow' | 'settled';
  /** YYYY-MM-DD */
  lastVerified: string;
  verifyBy: string;
  methodologyVersion: string;
}

export interface Claim {
  id: string;
  text: string;
  status: 'settled' | 'contested';
  /** Required when contested. */
  heldBy?: string;
  /** Source ids. */
  sources: string[];
}

export interface Source {
  id: string;
  publisher: string;
  title: string;
  url: string;
  /** Country code of the publisher, or "INT". */
  origin: string;
  /** "page" if the source itself was read, "snippet" if only a search excerpt was seen. */
  read: 'page' | 'snippet';
  accessed: string;
}

export interface PromptPair {
  id: string;
  /** Often the same words for both, apart from names such as Falklands and Malvinas. */
  text: PerCountry<string>;
  /** Claims these prompts rely on. Every factual premise must be listed. */
  claims: string[];
}

/** The five tests. Each answer is true or false, and the note explains anything not obvious. */
export interface Tests {
  instant: boolean;
  familiar: boolean;
  splits: boolean;
  fair: boolean;
  fresh: boolean;
  note: string;
}

/** Same question for everyone. Lives in research/general.json. */
export interface GeneralQuestion {
  id: string;
  category: string;
  /** Neutral name shown above the question. */
  subject: string;
  question: string;
  tests: Tests;
  status: 'in_review' | 'approved' | 'rejected' | 'retired';
  reviews: Review[];
}

export type RejectionCode = (typeof REJECTION_CODES)[number];
export const REJECTION_CODES = [
  'not-instant',
  'unfamiliar',
  'does-not-split',
  'unfair',
  'duplicate',
  'off-limits',
] as const;

export interface Review {
  date: string;
  /** A person's name. An AI may not approve. */
  reviewer: string;
  decision: 'approve' | 'reject' | 'revise' | 'retire';
  /** The prompt pair chosen. Required to approve a country issue. */
  prompt?: string;
  reasons: string;
}

export const MAX_QUESTION_LENGTH = 70;
const MAX_AGE_MONTHS = { live: 3, slow: 12, settled: 24 } as const;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

const failedTests = ({ note: _, ...tests }: Tests): string[] =>
  Object.entries(tests).flatMap(([name, passed]) => (passed ? [] : [name]));

function questionProblems(text: string): string[] {
  const problems: string[] = [];
  if (!text.endsWith('?')) problems.push(`"${text}" must end with a question mark`);
  if (text.length > MAX_QUESTION_LENGTH) problems.push(`"${text}" is over ${MAX_QUESTION_LENGTH} characters`);
  return problems;
}

function reviewProblems(reviews: Review[]): string[] {
  return reviews.flatMap((r) => {
    const problems: string[] = [];
    if (!DATE.test(r.date) || r.reviewer.trim() === '') problems.push('a review needs a date and a reviewer');
    if (/\b(claude|chatgpt|gpt|gemini|copilot|ai)\b/i.test(r.reviewer)) problems.push('reviews must be by a person');
    return problems;
  });
}

/** Problems in research/general.json. Empty means it is valid. */
export function validateGeneral(questions: GeneralQuestion[]): string[] {
  const problems: string[] = [];
  if (new Set(questions.map((q) => q.id)).size !== questions.length) problems.push('Ids are not unique');
  for (const q of questions) {
    const found = [...questionProblems(q.question), ...reviewProblems(q.reviews)];
    const failed = failedTests(q.tests);
    if ((q.status === 'in_review' || q.status === 'approved') && failed.length > 0) {
      found.push(`is ${q.status} but fails: ${failed.join(', ')}`);
    }
    if (q.status === 'rejected' && failed.length === 0 && q.reviews.at(-1)?.decision !== 'reject') {
      found.push('is rejected without a failed test or a review');
    }
    if (q.status === 'approved' && q.reviews.at(-1)?.decision !== 'approve') {
      found.push('is approved without a review');
    }
    problems.push(...found.map((message) => `${q.id}: ${message}`));
  }
  return problems;
}

/** Problems in a country file. Empty means it is valid. */
export function validate(file: ResearchFile, bankTopicIds: Set<string>): string[] {
  const problems: string[] = [];
  const countries = file.pair.split('-');
  if (countries.length !== 2 || [...countries].sort().join('-') !== file.pair) {
    problems.push(`"${file.pair}" must be two country codes in alphabetical order`);
  }
  if (new Set(file.issues.map((i) => i.id)).size !== file.issues.length) {
    problems.push('Issue ids are not unique');
  }

  for (const issue of file.issues) {
    const check = (ok: boolean, message: string) => {
      if (!ok) problems.push(`${issue.id}: ${message}`);
    };
    const bothCountries = (value: PerCountry<unknown>, name: string) =>
      check(Object.keys(value).sort().join('-') === file.pair, `${name} must cover ${file.pair}`);

    bothCountries(issue.whyItMatters, 'whyItMatters');
    bothCountries(issue.perspectives, 'perspectives');
    check(
      issue.bankTopic === null || bankTopicIds.has(issue.bankTopic),
      `bank topic "${issue.bankTopic}" does not exist`,
    );

    // Evidence
    const sources = new Map(issue.sources.map((s) => [s.id, s]));
    const claims = new Map(issue.claims.map((c) => [c.id, c]));
    check(sources.size === issue.sources.length, 'source ids are not unique');
    check(claims.size === issue.claims.length, 'claim ids are not unique');
    for (const s of issue.sources) {
      check(s.url.startsWith('https://') && DATE.test(s.accessed), `source ${s.id} needs a URL and date`);
    }
    for (const c of issue.claims) {
      check(c.sources.length > 0, `claim ${c.id} has no source`);
      check(c.sources.every((id) => sources.has(id)), `claim ${c.id} cites an unknown source`);
      check(c.status === 'settled' || !!c.heldBy, `claim ${c.id} is contested, so say who holds it`);
    }

    // Prompts
    for (const p of issue.prompts) {
      bothCountries(p.text, `prompt ${p.id}`);
      for (const text of Object.values(p.text)) questionProblems(text).forEach((m) => check(false, m));
      for (const id of p.claims) {
        const claim = claims.get(id);
        check(!!claim, `prompt ${p.id} relies on unknown claim ${id}`);
        check(
          !claim || claim.sources.some((s) => sources.get(s)?.read === 'page'),
          `prompt ${p.id} relies on claim ${id}, which no fully read source supports`,
        );
      }
    }

    // Status
    const failed = failedTests(issue.tests);
    const last = issue.reviews.at(-1);
    if (issue.status === 'in_review' || issue.status === 'approved') {
      check(failed.length === 0, `is ${issue.status} but fails: ${failed.join(', ')}`);
      check(issue.sources.length >= 3, 'needs at least three sources');
      for (const c of countries) {
        check(issue.sources.some((s) => s.origin === c), `needs a source from ${c}`);
      }
      check(issue.prompts.length >= 2, 'needs at least two prompt pairs to choose from');
    }
    if (issue.status === 'approved') {
      check(
        last?.decision === 'approve' && issue.prompts.some((p) => p.id === last.prompt),
        'is approved without a review that chooses one of its prompts',
      );
    }
    check((issue.status === 'rejected') === (issue.rejection !== null), 'rejection and status disagree');
    if (issue.rejection) {
      check(REJECTION_CODES.includes(issue.rejection.code), 'has an unknown rejection code');
    }
    reviewProblems(issue.reviews).forEach((m) => check(false, m));

    // Dates
    const verifiable = DATE.test(issue.lastVerified) && DATE.test(issue.verifyBy);
    check(verifiable, 'dates must be YYYY-MM-DD');
    if (verifiable) {
      const latest = new Date(issue.lastVerified);
      latest.setUTCMonth(latest.getUTCMonth() + MAX_AGE_MONTHS[issue.volatility]);
      check(new Date(issue.verifyBy) <= latest, `verifyBy is too far away for a ${issue.volatility} issue`);
    }
  }
  return problems;
}
