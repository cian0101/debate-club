import { describe, expect, it } from 'vitest';
import { kindFor, nextTopic, pairKey, questionFor, TOPICS, type Topic } from '../server/src/questions/QuestionEngine.ts';
import { nameInSentence, parseCountry } from '../server/src/sessions/country.ts';

const CATEGORIES = [
  'Culture', 'Food', 'Sport', 'National pride', 'Lifestyle',
  'Economics', 'Politics', 'History', 'Technology', 'Social issues',
];

describe('question bank', () => {
  it('has at least 40 uniquely identified topics covering every category', () => {
    expect(TOPICS.length).toBeGreaterThanOrEqual(40);
    expect(new Set(TOPICS.map((t) => t.id)).size).toBe(TOPICS.length);
    expect(new Set(TOPICS.map((t) => t.category))).toEqual(new Set(CATEGORIES));
  });

  it.each(TOPICS.map((t) => [t.id, t] as const))('%s is well formed', (_id, topic) => {
    expect(topic.subject.trim()).not.toBe('');
    const prompts = [topic.generic, topic.versus, ...Object.values(topic.countries ?? {})].filter((p) => p !== undefined);
    expect(topic.generic || topic.versus || topic.pairs).toBeTruthy();
    if (topic.versus) expect(topic.versus).toMatch(/\{(you|opponent)\}/);
    for (const code of Object.keys(topic.countries ?? {})) {
      expect(parseCountry(code)?.code).toBe(code);
    }
    for (const [key, sides] of Object.entries(topic.pairs ?? {})) {
      const codes = key.split('-');
      expect(key).toBe(pairKey(codes[0]!, codes[1]!));
      expect(Object.keys(sides).sort()).toEqual(codes);
      prompts.push(...Object.values(sides));
    }
    for (const prompt of prompts) {
      expect(prompt).toMatch(/\?$/);
      expect(prompt.length).toBeLessThanOrEqual(120);
    }
  });
});

const country = (code: string) => parseCountry(code) ?? { code: 'XX', name: 'Unknown country' };

const general = (id: string): Topic => ({ id, category: 'Culture', subject: id, generic: `${id}?` });
const versus: Topic = { id: 'better', category: 'National pride', subject: 'Best country', versus: 'Is {opponent} better than {you}?' };
const beef: Topic = {
  id: 'falklands',
  category: 'Politics',
  subject: 'Falklands / Malvinas',
  pairs: { 'AR-GB': { AR: 'Are the Malvinas British?', GB: 'Should Britain hand over the Falklands?' } },
};

describe('question wording', () => {
  it('gives each side of a pair its own angle', () => {
    expect(questionFor(beef, country('GB'), country('AR')).text).toMatch(/hand over the Falklands/);
    expect(questionFor(beef, country('AR'), country('GB')).text).toMatch(/Malvinas British/);
  });

  it('fills in a versus question from the side of each reader', () => {
    expect(questionFor(versus, country('GB'), country('FR')).text).toBe('Is France better than the UK?');
    expect(questionFor(versus, country('FR'), country('GB')).text).toBe('Is the UK better than France?');
    const first: Topic = { ...versus, versus: '{you} or {opponent}?' };
    expect(questionFor(first, country('GB'), country('FR')).text).toBe('The UK or France?');
  });

  it('uses names people would say', () => {
    expect(['GB', 'NL', 'CK', 'HK', 'FR'].map((c) => nameInSentence(country(c)))).toEqual([
      'the UK', 'the Netherlands', 'the Cook Islands', 'Hong Kong', 'France',
    ]);
  });
});

describe('choosing topics', () => {
  it('keeps pair questions to their pair', () => {
    expect(kindFor(beef, 'GB', 'AR')).toBe('country');
    expect(kindFor(beef, 'JP', 'BR')).toBeNull();
    const used = new Set<string>();
    for (let i = 0; i < 50; i++) expect(nextTopic(used, null, 'JP', 'BR', [beef, general('a'), general('b')]).id).not.toBe('falklands');
  });

  it('does not compare a country with itself, an unknown one, or one it is at war with', () => {
    for (const [a, b] of [['GB', 'GB'], ['GB', 'XX'], ['UA', 'RU']] as const) expect(kindFor(versus, a, b)).toBeNull();
  });

  it('opens with a country question, then mixes about half and half', () => {
    const topics = [versus, beef, ...Array.from({ length: 200 }, (_, i) => general(`g${i}`))];
    let countryNext = 0;
    for (let i = 0; i < 2000; i++) {
      expect(kindFor(nextTopic(new Set(), null, 'GB', 'AR', topics), 'GB', 'AR')).toBe('country');
      if (kindFor(nextTopic(new Set(), general('g0'), 'GB', 'AR', topics), 'GB', 'AR') === 'country') countryNext++;
    }
    expect(countryNext).toBeGreaterThan(880);
    expect(countryNext).toBeLessThan(1120);
  });

  it.each([['GB', 'US'], ['PE', 'KE'], ['XX', 'XX'], ['RU', 'UA']])('never repeats for %s and %s until all are used', (a, b) => {
    const suitable = TOPICS.filter((t) => kindFor(t, a, b)).length;
    const used = new Set<string>();
    const seen: string[] = [];
    let current: Topic | null = null;
    for (let i = 0; i < suitable; i++) {
      current = nextTopic(used, current, a, b);
      seen.push(current.id);
    }
    expect(suitable).toBeGreaterThan(20);
    expect(new Set(seen).size).toBe(suitable);
    expect(nextTopic(used, current, a, b).id).not.toBe(current!.id);
    expect(used.size).toBe(1);
  });
});
