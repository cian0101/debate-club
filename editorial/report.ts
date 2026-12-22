/** npm run editorial: checks the dataset and shows what needs attention. */
import bank from '../server/src/questions/bank.json' with { type: 'json' };
import { loadCountries, loadGeneral } from './load.ts';
import { validate, validateGeneral } from './schema.ts';

const bankTopicIds = new Set(bank.map((topic) => topic.id));
const today = new Date().toISOString().slice(0, 10);

function printProblems(problems: string[]) {
  for (const problem of problems) console.error(`  PROBLEM  ${problem}`);
  if (problems.length > 0) process.exitCode = 1;
}

const general = loadGeneral();
console.log('General');
for (const q of general) console.log(`  ${q.status.padEnd(11)}${q.question}`);
printProblems(validateGeneral(general));

for (const { name, file } of loadCountries()) {
  console.log(`\n${file.pair}`);
  for (const issue of file.issues) {
    const overdue = issue.status !== 'rejected' && issue.verifyBy < today ? '  OVERDUE for checking' : '';
    const why = issue.rejection ? ` (${issue.rejection.code})` : '';
    console.log(`  ${issue.status.padEnd(11)}${issue.subject}${why}${overdue}`);
    if (issue.status !== 'in_review') continue;
    for (const { id, text } of issue.prompts) {
      for (const [country, question] of Object.entries(text)) console.log(`    ${id} ${country}: ${question}`);
    }
  }
  const problems = validate(file, bankTopicIds);
  if (name !== `${file.pair}.json`) problems.push(`File should be called ${file.pair}.json`);
  printProblems(problems);
}
