/** npm run stats: which questions start arguments, best first. */
import { loadConfig } from './config.ts';
import { readStats } from './debates/QuestionStats.ts';
import { TOPICS } from './questions/QuestionEngine.ts';

const stats = Object.entries(readStats(loadConfig().statsFile))
  .map(([id, s]) => {
    const topic = TOPICS.find((t) => t.id === id);
    const text = topic?.generic ?? topic?.versus ?? Object.values(Object.values(topic?.pairs ?? {})[0] ?? {})[0];
    return { question: text ?? `${id} (removed)`, average: s.turns / s.played, ...s };
  })
  .sort((a, b) => b.average - a.average);

if (stats.length === 0) console.log('No questions have been played yet.');
else console.log('Turns  Played  Good  Dud   Question');
for (const s of stats) {
  const percent = (n: number) => `${Math.round((100 * n) / s.played)}%`;
  console.log(
    s.average.toFixed(1).padStart(5),
    String(s.played).padStart(7),
    percent(s.good).padStart(5),
    percent(s.duds).padStart(5),
    ' ',
    s.question,
  );
}
