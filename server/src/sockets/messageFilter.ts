import {
  DataSet,
  RegExpMatcher,
  englishDataset,
  englishRecommendedTransformers,
  parseRawPattern,
} from 'obscenity';

/** Slurs with no everyday meaning. Swearing is allowed: this is an argument. */
const SLURS = new Set([
  'abo', 'abeed', 'africoon', 'arabush', 'boonga', 'chingchong', 'chink',
  'fag', 'kike', 'nigger', 'retard', 'spastic', 'tranny',
]);
/** Missing from the package's list, or worse than a slur. "|" marks the edge of a word. */
const ALSO_BLOCKED = ['|paki|', '|pakis|', '|wog|', '|wogs|', '|gook|', 'towelhead', 'raghead', 'wetback', '|gyppo', 'kill yourself', 'kill urself', '|kys|'];

const dataset = new DataSet<{ originalWord: string }>()
  .addAll(englishDataset)
  .removePhrasesIf((phrase) => !SLURS.has(phrase.metadata!.originalWord));
for (const raw of ALSO_BLOCKED) {
  dataset.addPhrase((phrase) => phrase.setMetadata({ originalWord: raw }).addPattern(parseRawPattern(raw)));
}
dataset.addPhrase((phrase) => phrase.setMetadata({ originalWord: 'idiom' }).addWhitelistedTerm('chink in'));
/** Sees through common disguises such as symbols and numbers used as letters. */
const blocked = new RegExpMatcher({ ...dataset.build(), ...englishRecommendedTransformers });

const LINK =
  /https?:\/\/|www\.|[a-z0-9-]+\.(?:com|net|org|io|gg|xyz|ru|cn|info|biz|app|dev|link|ly|tv|co|online|site|shop)\b/i;

/** Why a message cannot be sent, or null if it can. Catches the obvious; reporting covers the rest. */
export function messageProblem(text: string): string | null {
  if (LINK.test(text)) return "Links aren't allowed here.";
  if (blocked.hasMatch(text)) return "That's not allowed. Attack the argument, not the person.";
  return null;
}
