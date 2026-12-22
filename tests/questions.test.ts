import { describe, expect, it } from 'vitest';
import { kindFor, nextTopic, pairKey, questionFor, TOPICS, type Topic } from '../server/src/questions/QuestionEngine.ts';
import { nameInSentence, parseCountry } from '../server/src/sessions/country.ts';

describe('question bank', () => {
  it('has uniquely identified topics, with enough for any pair', () => {
    expect(new Set(TOPICS.map((t) => t.id)).size).toBe(TOPICS.length);
    expect(new Set(TOPICS.map((t) => t.subject)).size).toBe(TOPICS.length);
    expect(TOPICS.filter((t) => t.generic).length).toBeGreaterThanOrEqual(20);
  });

  it.each(TOPICS.map((t) => [t.id, t] as const))('%s is well formed', (_id, topic) => {
    expect(topic.subject.trim()).not.toBe('');
    const prompts = [topic.generic, topic.versus].filter((p) => p !== undefined);
    expect(topic.generic || topic.versus || topic.pairs).toBeTruthy();
    if (topic.versus) expect(topic.versus).toMatch(/\{(you|opponent)\}/);
    for (const [key, sides] of Object.entries(topic.pairs ?? {})) {
      const codes = key.split('-');
      expect(key).toBe(pairKey(codes[0]!, codes[1]!));
      for (const code of codes) expect(parseCountry(code)?.code).toBe(code);
      expect(Object.keys(sides).sort()).toEqual(codes);
      prompts.push(...Object.values(sides));
    }
    for (const prompt of prompts) {
      expect(prompt).toMatch(/\?$/);
      expect(prompt.length).toBeLessThanOrEqual(70);
    }
  });
});

const country = (code: string) => parseCountry(code) ?? { code: 'XX', name: 'Unknown country' };

const general = (id: string): Topic => ({ id, category: 'Culture', subject: id, level: 'society', generic: `${id}?` });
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
    for (let i = 0; i < 50; i++) expect(nextTopic(used, null, 'JP', 'BR', 'country', [beef, general('a'), general('b')]).id).not.toBe('falklands');
  });

  it('does not compare a country with itself, an unknown one, or one it is at war with', () => {
    for (const [a, b] of [['GB', 'GB'], ['GB', 'XX'], ['UA', 'RU']] as const) expect(kindFor(versus, a, b)).toBeNull();
  });

  it('gives the kind that was asked for, and society when there is none', () => {
    const deep: Topic = { ...general('deep'), level: 'deep' };
    const topics = [versus, general('society'), deep];
    const pick = (a: string, b: string, wanted: 'country' | 'deep' | 'personal') =>
      nextTopic(new Set(), null, a, b, wanted, topics).id;
    expect(pick('GB', 'FR', 'country')).toBe('better');
    expect(pick('GB', 'FR', 'deep')).toBe('deep');
    expect(pick('GB', 'FR', 'personal')).toBe('society');
    expect(pick('GB', 'GB', 'country')).toBe('society');
  });

  it('has plenty of approved questions at every level', () => {
    for (const level of ['society', 'personal', 'deep']) {
      expect(TOPICS.filter((t) => t.level === level).length).toBeGreaterThanOrEqual(10);
    }
    expect(TOPICS.every((t) => !t.generic || t.level)).toBe(true);
  });

  it.each([['GB', 'US'], ['PE', 'KE'], ['XX', 'XX'], ['RU', 'UA']])('never repeats for %s and %s until all are used', (a, b) => {
    const suitable = TOPICS.filter((t) => kindFor(t, a, b)).length;
    const used = new Set<string>();
    const seen: string[] = [];
    let current: Topic | null = null;
    for (let i = 0; i < suitable; i++) {
      current = nextTopic(used, current, a, b, 'country');
      seen.push(current.id);
    }
    expect(suitable).toBeGreaterThan(20);
    expect(new Set(seen).size).toBe(suitable);
    expect(nextTopic(used, current, a, b, 'country').id).not.toBe(current!.id);
    expect(used.size).toBe(1);
  });
});
