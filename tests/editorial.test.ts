import { describe, expect, it } from 'vitest';
import { loadCountries, loadGeneral, loadVersus } from '../editorial/load.ts';
import { validate, validateSingle, type ResearchFile } from '../editorial/schema.ts';
import { TOPICS } from '../server/src/questions/QuestionEngine.ts';
import { parseCountry } from '../server/src/sessions/country.ts';

const bankTopicIds = new Set(TOPICS.map((t) => t.id));
const research = loadCountries();

describe('editorial research', () => {
  it('the bank holds exactly what was approved', () => {
    const approved = [
      ...loadGeneral().filter((q) => q.status === 'approved').map((q) => [`general-${q.id}`, q.question]),
      ...loadVersus().filter((q) => q.status === 'approved').map((q) => [`versus-${q.id}`, q.question]),
      ...research.flatMap(({ file }) =>
        file.issues
          .filter((i) => i.status === 'approved')
          .map((i) => {
            const chosen = i.prompts.find((p) => p.id === i.reviews.at(-1)!.prompt)!;
            return [`beef-${i.id}`, { [file.pair]: chosen.text }];
          }),
      ),
    ];
    const inBank = TOPICS.filter((t) => /^(general|versus|beef)-/.test(t.id)).map((t) => [
      t.id,
      t.generic ?? t.versus ?? t.pairs,
    ]);
    expect(inBank).toEqual(approved);
  });

  it('general and versus questions are valid', () => {
    expect(validateSingle(loadGeneral())).toEqual([]);
    expect(validateSingle(loadVersus())).toEqual([]);
    for (const q of loadVersus()) expect(q.question).toMatch(/\{opponent\}/);
    for (const q of loadGeneral()) expect(q.question).not.toMatch(/[{}]/);
  });

  it.each(research.map((r) => [r.name, r.file] as const))('%s is valid', (name, file) => {
    expect(validate(file, bankTopicIds)).toEqual([]);
    expect(name).toBe(`${file.pair}.json`);
    for (const code of file.pair.split('-')) expect(parseCountry(code)?.code).toBe(code);
  });
});

describe('editorial checks', () => {
  /** Problems reported after making one change to a valid file. */
  const problemsAfter = (change: (issue: ResearchFile['issues'][number]) => void) => {
    const file = structuredClone(research.find((r) => r.file.pair === 'AR-GB')!.file);
    const issue = file.issues.find((i) => i.id === 'falklands-sovereignty')!;
    change(issue);
    return validate(file, bankTopicIds).join('\n');
  };
  const approval = { date: '2027-01-01', reviewer: 'A Person', decision: 'approve', prompt: 'A', reasons: 'Good' } as const;

  it('accepts an approval by a person who chose a prompt', () => {
    expect(problemsAfter((i) => { i.status = 'approved'; i.reviews = [approval]; })).toBe('');
  });

  it('refuses approval without a review, without a prompt, or by an AI', () => {
    expect(problemsAfter((i) => { i.status = 'approved'; i.reviews = []; })).toMatch(/without a review/);
    expect(problemsAfter((i) => { i.status = 'approved'; i.reviews = [{ ...approval, prompt: 'Z' }]; })).toMatch(/without a review/);
    expect(problemsAfter((i) => { i.status = 'approved'; i.reviews = [{ ...approval, reviewer: 'Claude' }]; })).toMatch(/by a person/);
  });

  it('refuses to send an issue for review if any one test fails', () => {
    expect(problemsAfter((i) => { i.tests.familiar = false; })).toMatch(/fails: familiar/);
    expect(problemsAfter((i) => { i.tests.fair = false; })).toMatch(/fails: fair/);
  });

  it('refuses prompts whose facts were never properly checked', () => {
    expect(problemsAfter((i) => { i.sources.forEach((s) => { s.read = 'snippet'; }); })).toMatch(/no fully read source/);
    expect(problemsAfter((i) => { i.prompts[0]!.claims.push('made-up'); })).toMatch(/unknown claim/);
  });

  it('refuses long questions, and general questions nobody approved', () => {
    expect(problemsAfter((i) => { i.prompts[0]!.text.GB = `${'very '.repeat(15)}long?`; })).toMatch(/over 70/);
    const [first] = loadGeneral();
    expect(validateSingle([{ ...first!, status: 'approved', reviews: [] }]).join()).toMatch(/without a review/);
  });

  it('refuses one-sided sourcing and distant verification dates', () => {
    expect(problemsAfter((i) => { i.sources.forEach((s) => { if (s.origin === 'AR') s.origin = 'INT'; }); })).toMatch(/source from AR/);
    expect(problemsAfter((i) => { i.verifyBy = '2028-01-01'; })).toMatch(/too far away/);
  });
});
