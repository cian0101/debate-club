/** npm run editorial:publish: writes everything approved into the app's question bank. */
import { writeFileSync } from 'node:fs';
import { buildBank } from './bank.ts';

const bank = buildBank();
const target = new URL('../server/src/questions/bank.json', import.meta.url);
writeFileSync(target, JSON.stringify(bank, null, 2) + '\n');
console.log(`Published ${bank.length} approved questions.`);
