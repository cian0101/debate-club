import type { Topic } from '../server/src/questions/QuestionEngine.ts';
import { loadCountries, loadGeneral, loadVersus } from './load.ts';

/** The question bank: everything a person has approved, and nothing else. */
export function buildBank(): Topic[] {
  const approved = <T extends { status: string }>(list: T[]) => list.filter((q) => q.status === 'approved');
  return [
    ...approved(loadGeneral()).map(({ id, category, subject, question, level }) => ({
      id: `general-${id}`, category, subject, level, generic: question,
    })),
    ...approved(loadVersus()).map(({ id, category, subject, question }) => ({
      id: `versus-${id}`, category, subject, versus: question,
    })),
    ...loadCountries().flatMap(({ file }) =>
      approved(file.issues).map(({ id, category, subject, prompts, reviews }) => ({
        id: `beef-${id}`,
        category,
        subject,
        pairs: { [file.pair]: prompts.find((p) => p.id === reviews.at(-1)?.prompt)!.text },
      })),
    ),
  ];
}
