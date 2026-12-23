# Editorial methodology

**Version 0.5**

## What a question is for

A question has one job: **get two strangers arguing within seconds.**

It is not the star of the show. The argument is. Think online personality quiz: you read it, you already have an answer, and you want to say it.

| Too clever | Right |
| --- | --- |
| The islanders voted almost unanimously to stay British. Why doesn't that settle it? | Should Britain hand over the Falklands? |
| Maradona admitted it was his hand. Why celebrate a goal he cheated to score? | Was Maradona a cheat? |

## Three kinds

| Kind | Who gets it | File | Example |
| --- | --- | --- | --- |
| **General** | Everyone, same words. If it can be answered Yes or No, it can be a daily question | `research/general.json` | Should abortion be legal? |
| **Versus** | Any two countries, names filled in | `research/versus.json` | Is {opponent} a better country than {you}? |
| **Beef** | One pair with a real grudge | `research/AR-GB.json`, codes in alphabetical order | Should Britain hand over the Falklands? |

A debate opens on the daily question if the two voted differently. The next one is always Versus or Beef. After that it depends on how well they are arguing, counted in turns: how often the speaker changes.

| Turns on a question | Next |
| --- | --- |
| 0 to 3 | Another country question |
| 4 to 9 | A general one, no deeper than they have reached |
| 10 or more | A general one, a level deeper |

General questions have a `level`: `society` is easy to jump into, `personal` is better once people have warmed up, and `deep` is for the big ones.

`npm run stats` shows how each question does. Drop the ones with many duds. Only Beef needs research, because the grudge has to be real.

## The angle

Country questions are one argument, worded differently for each side. **Each player gets the version whose answer they would hate.**

| | Reader | Sees |
| --- | --- | --- |
| Versus | UK | Is France a better country than the UK? |
| Versus | France | Is the UK a better country than France? |
| Beef | UK | Should Britain hand over the Falklands? |
| Beef | Argentina | Are the Malvinas British? |

- It must be the same argument from both sides. If the two players would talk past each other, rewrite it.
- Wind up both sides equally.
- The buzzword does the work: "hand over", "steal", "overrated", "ashamed". Pick the one that stings that reader.
- Ask it as a question and it may be loaded. Never state something untrue.

General questions keep the same words for both, because a flag does not tell us which side someone is on.

## The five tests

Every question must pass all five. One "no" and it is out.

1. **Instant.** Can you answer in two seconds, without thinking about what it means?
2. **Familiar.** Do ordinary people already have an opinion? For a country question, in both countries?
3. **Splits people.** Would two strangers plausibly give opposite answers, and both mean it?
4. **Fair.** Does it avoid stating anything untrue, and wind up both sides equally?
5. **Fresh.** Does it start a different argument from the ones we already have?

## Writing them

- **Ten words or fewer** is the aim. 70 characters is the limit.
- Yes or no, this or that, or who is right. Something you can pick a side on.
- Everyday words. No set-up, no statistics, no "why doesn't..." build-up.
- Blunt is good. Insulting is not: the question is about the issue, never about what a kind of person is like.
- Something has to be at stake: morals, relationships, money, identity or pride. Trivia is boring, even when people disagree about it.
- Country questions use the name each reader uses: Falklands for the UK, Malvinas for Argentina.

**Off limits:** whether a group of people deserves equal rights or safety, wars being fought right now, and anything that invites people to discuss harming themselves.

## Researching Beef

Keep the work behind the scenes. Players never see it.

1. Find what the two countries genuinely disagree about. Search in both countries' languages, and check recent news even for old disputes.
2. Drop anything that needs explaining.
3. Record the disagreement, each side's best argument, dissent within each country, the facts and the sources: at least three, with one from each country. Mark facts as `settled` or `contested`.
4. Write two or more options for the reviewer to choose from.

Never invent a disagreement, and never add a weak question to reach a number.

## Review

| Status | Meaning |
| --- | --- |
| `in_review` | Passes all five tests, waiting for a person |
| `approved` | A named person said yes |
| `rejected` | Failed. Kept, with the reason, so nobody tries it again |
| `retired` | Was approved, no longer suitable |

Only a person can approve. Only approved questions are copied into `server/src/questions/bank.json`.

Country entries have a `verifyBy` date, and are checked again when it passes: within 3 months for a `live` dispute, 12 for a `slow` one, 24 for a `settled` one.

`npm run editorial` checks everything and lists what is waiting or overdue.

## Learning from feedback

Record each decision with its reason. When the same reason comes up three times, it becomes a rule here, a person approves the change, and the version goes up.

### Lessons

- **0.1 to 0.2:** The first pilot wrote clever questions built on researched facts. The feedback: they have to be instant, like a personality quiz. The question should not be the star. General topics are welcome.

- **0.2 to 0.3:** 21 heavy, relationship and money questions approved. All the light ones (Messi or Ronaldo, golf, cats or dogs, AI art) rejected as boring. Nothing was at stake in them.

- **0.3 to 0.4:** Both players should feel it immediately, so country questions are angled: same argument, with the buzzwords chosen to make each side mad.

- **0.4 to 0.5:** Only the savage Versus questions were approved. Better food, better country and the other friendly ones were rejected. Research also showed that a famous issue can still fail: Canadians and Americans both overwhelmingly say no to a 51st state, so asking that starts nothing. Check polls for real disagreement between the two sides, not just fame.

- **0.5 to 0.6:** School debate topics are easy to answer and easy to walk away from. Put the reader in it: "would you" beats "should people", and a specific choice beats a general principle.

- **0.6 to 0.7:** For the daily question, short and blunt wins: six words or fewer, no scenario. Long ones belong later in a debate.

### History

- **0.7** (2026-12-23): Fourth review recorded. The daily question is short.
- **0.6** (2026-12-23): Third review recorded. Ask about the reader, not the topic.
- **0.5** (2026-12-22): Second review recorded. Fame is not enough; the two sides must disagree.
- **0.4** (2026-12-22): Added the angle, and split country questions into Versus and Beef.
- **0.3** (2026-12-22): First review recorded. Something must be at stake.
- **0.2** (2026-12-22): Rebuilt around instant answers. Added general questions. Scores replaced by five yes-or-no tests.
- **0.1** (2026-12-22): First draft, tested on Argentina and the United Kingdom.
