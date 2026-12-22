# Editorial methodology

**Version 0.3**

## What a question is for

A question has one job: **get two strangers arguing within seconds.**

It is not the star of the show. The argument is. Think online personality quiz: you read it, you already have an answer, and you want to say it.

| Too clever | Right |
| --- | --- |
| The islanders voted almost unanimously to stay British. Why doesn't that settle it? | Should Britain hand over the Falklands? |
| Maradona admitted it was his hand. Why celebrate a goal he cheated to score? | Hand of God: genius or cheating? |

## Two kinds

**General** (`editorial/research/general.json`). Everyone, everywhere, already has an opinion: abortion, God, money, relationships. Both players see the same words. No research needed.

**Country** (`editorial/research/AR-GB.json`, codes in alphabetical order). The pairing itself brings the opinions: Britain and Argentina on the Falklands. These need research, because the disagreement has to be real.

Countries are a means to an end. Use a country question only when it starts an argument faster than a general one would.

## The five tests

Every question must pass all five. One "no" and it is out.

1. **Instant.** Can you answer in two seconds, without thinking about what it means?
2. **Familiar.** Do ordinary people already have an opinion? For a country question, in both countries?
3. **Splits people.** Would two strangers plausibly give opposite answers, and both mean it?
4. **Fair.** Does it avoid sneaking in a false or disputed fact, or picking a side?
5. **Fresh.** Does it start a different argument from the ones we already have?

## Writing them

- **Ten words or fewer** is the aim. 70 characters is the limit.
- Yes or no, this or that, or who is right. Something you can pick a side on.
- Everyday words. No set-up, no statistics, no "why doesn't..." build-up.
- Blunt is good. Insulting is not: the question is about the issue, never about what a kind of person is like.
- Something has to be at stake: morals, relationships, money, identity or pride. Trivia is boring, even when people disagree about it.
- Country questions use the name each reader uses: Falklands for the UK, Malvinas for Argentina.

**Off limits:** whether a group of people deserves equal rights or safety, wars being fought right now, and anything that invites people to discuss harming themselves.

## Researching country questions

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

### History

- **0.3** (2026-12-22): First review recorded. Something must be at stake.
- **0.2** (2026-12-22): Rebuilt around instant answers. Added general questions. Scores replaced by five yes-or-no tests.
- **0.1** (2026-12-22): First draft, tested on Argentina and the United Kingdom.
