import { describe, expect, it } from 'vitest';
import { nextTopic, pairKey, questionFor, TOPICS } from '../server/src/questions/QuestionEngine.ts';
import { parseCountry } from '../server/src/sessions/country.ts';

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
    const prompts = [topic.generic, ...Object.values(topic.countries ?? {})];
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

describe('question engine', () => {
  const healthcare = TOPICS.find((t) => t.id === 'economics-healthcare')!;

  it('prefers pair, then country, then generic wording', () => {
    expect(questionFor(healthcare, 'GB', 'US').text).toMatch(/American healthcare system over the NHS/);
    expect(questionFor(healthcare, 'US', 'GB').text).toMatch(/everyone else's healthcare/);
    expect(questionFor(healthcare, 'GB', 'FR').text).toBe(healthcare.countries!.GB);
    expect(questionFor(healthcare, 'PE', 'US').text).toBe(healthcare.generic);
    expect(questionFor(healthcare, 'XX', 'XX').text).toBe(healthcare.generic);
  });

  it('never repeats a topic until the pool is exhausted, then starts again', () => {
    const used = new Set<string>();
    const seen: string[] = [];
    let current = null;
    for (let i = 0; i < TOPICS.length; i++) {
      current = nextTopic(used, current, 'GB', 'US');
      seen.push(current.id);
    }
    expect(new Set(seen).size).toBe(TOPICS.length);
    const next = nextTopic(used, current, 'GB', 'US');
    expect(next.id).not.toBe(current!.id);
    expect(used.size).toBe(1);
  });
});
