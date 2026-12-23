# Changelog

## 1.9.0 - 2026-12-23

- 12 new questions, all six words or fewer, spread through the daily schedule from 25 December. 85 questions in all.

## 1.8.1 - 2026-12-23

- The bluntest approved questions are now the daily ones first. Long ones and mild ones are further back.

## 1.8.0 - 2026-12-23

- 20 new questions that ask what you would do, not what you think of a topic. They are the daily question from 24 December, ahead of the older ones. 73 questions in all.

## 1.7.2 - 2026-12-23

- After 6 seconds, anyone waiting is matched, even with the same vote. It used to take 20 seconds and a button press from both sides. Opposite votes still come first.
- Says so when you are the only one online.

## 1.7.1 - 2026-12-23

- Networks that block WebSockets now fall back to ordinary requests, instead of never connecting.

## 1.7.0 - 2026-12-23

First live beta. No new features.

- Ready for Railway: a `Dockerfile`, with the visitor's address and the volume found automatically. Replaces the Render setup.
- The limit on connections from one address now counts ones that never finish connecting.
- Other websites can no longer use the server, and a socket that floods it is cut off.
- A ceiling of 2,000 connections, and a limit on how many reports one visitor can save.
- Country names no longer clip at the top of a debate on narrow phones.
- Shuts down within three seconds when a new version replaces it.

## 1.6.0 - 2026-12-22

- The site is now called The World Disagrees. The repository keeps its original name.

## 1.5.0 - 2026-12-22

- Debates now build: the daily question, then a country one, then general ones that get deeper as the argument gets better.
- After a minute's silence, both sides are offered a new question.
- `npm run stats` shows which questions start arguments. Totals only, nothing about people.

## 1.4.0 - 2026-12-22

- Ready to host: `render.yaml`, and country detection that works behind the host's proxy.
- Limits on how many connections one address can hold and open.
- Slurs and links are blocked in messages.
- Rules and privacy page, and an over-18s notice beside the debate button.
- Search engines are asked to stay away until `ALLOW_INDEXING` is set.

## 1.3.0 - 2026-12-22

There was no 1.2.0: the redesign planned for it is part of this release.

- The daily question is now the landing page: one yes-or-no question a day, changing at midnight UTC.
- Results for the world and by country after voting, with percentages only from 30 votes.
- Debates match opposite votes and open on the daily question. After 20 seconds, anyone can be chosen instead.
- Choose which country you represent. A different detected location is shown beside it, unless hidden.
- Every visit is a new stranger: the session is forgotten when the tab closes.
- 23 more questions, 53 in all. `npm run editorial:publish` now writes the question bank.

- New look: the flags are the only colour, and the question is set like a tabloid headline.
- The opponent's side turns through flags on the landing page, and spins while searching.
- On wide screens the question sits beside the conversation instead of above it.
- Phone layout built for thumbs: the main button is always on screen, and the header and question shrink to make room for the chat when the keyboard opens.
- `npm run dev:phone` opens the development app to phones on the same Wi-Fi.

## 1.1.0 - 2026-12-22

Questions rebuilt around one idea: get two strangers arguing within seconds.

- 30 short, reviewed questions replace the original 50.
- Three kinds: general, versus (any two countries) and beef (one pair with a real grudge).
- Country questions are the same argument, angled at each side.
- Debates open with a question about the two countries, then mix those with general ones.
- Editorial methodology, research dataset and checks in `editorial/`.

## 1.0.0 - 2026-12-22

First release: the complete anonymous debate lifecycle.

- Landing page with detected country, flag and live player count.
- Matchmaking that prefers different countries and avoids immediate rematches.
- Real-time conversation with typing indicator, retry for failed messages and refresh recovery.
- 50 topics in 10 categories, worded by country and by country pair.
- Topic changes that need both participants to agree.
- Resignation, kept distinct from losing connection, with a 30-second reconnection grace period.
- Report and block, both of which leave the debate immediately.
- Server-side validation, rate limiting and automatic cleanup.
