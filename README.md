# Debate Club

**The world disagrees with you.**

Debate Club matches two strangers from different countries and gives them one question to argue about, live. No accounts and no usernames: your country is your identity.

## Quick start

You need [Node.js](https://nodejs.org) 22.12 or newer.

```
npm install
npm run dev
```

On Windows, if PowerShell says running scripts is disabled, use `npm.cmd` instead of `npm`.

Then open these in two browser windows, side by side, and press **Find opponent** in both:

- http://localhost:5173/?country=GB
- http://localhost:5173/?country=US

`?country=` takes any two-letter country code. It exists because geolocation cannot place a local address: without it you will be shown as "Unknown country". It is always ignored in production.

In development each tab is a separate participant, so two windows of the same browser work.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Server and client with live reload |
| `npm run dev:phone` | The same, but also open to phones on your Wi-Fi. Use the Network address it prints |
| `npm test` | All automated tests |
| `npm run typecheck` | Type-checks client, server and tests |
| `npm run build` | Type-checks, then builds both for production |
| `npm start` | Serves the built app at http://localhost:3001 |

To try the production build on one computer, use two different browsers or one private window. In production, one browser is one participant.

## Configuration

Everything has a sensible default. To change something, copy `.env.example` to `.env`; each setting is explained there.

If you deploy behind a reverse proxy, set `TRUST_PROXY_HOPS`, or every visitor will appear to come from the proxy.

## How it is organised

```
client/src/
  hooks/        useDebateClub (connection and actions) and state (a pure reducer)
  services/     socket connection and session token storage
  pages/        Lobby (landing and searching) and Debate
  components/   Flag, Versus, Messages, Composer, ReportDialog, Button
server/src/
  sessions/     anonymous sessions and country detection
  matchmaking/  the queue and its pairing rules
  questions/    bank.json and the engine that picks and words topics
  debates/      debate lifecycle, and abuse reports
  sockets/      event handling, validation and rate limiting
shared/types/   the event contract used by both sides
tests/          unit tests, plus lifecycle tests against a real server
```

The server is the only authority. A client never says which room it is in or who its opponent is: the server works that out from the session. Clients do send a debate id, but only so that an event arriving late for a finished debate can be rejected.

## Questions

The app reads `server/src/questions/bank.json`. Do not add to it directly: questions are written, reviewed and approved in `editorial/` first. Start with [the methodology](editorial/METHODOLOGY.md).

| Kind | Who gets it | In the bank |
| --- | --- | --- |
| General | Everyone, same words | `"generic": "Should abortion be legal?"` |
| Versus | Any two countries, worded from each side | `"versus": "Is {you} more overrated than {opponent}?"` |
| Beef | One pair only, angled at each side | `"pairs": { "AR-GB": { "AR": "...", "GB": "..." } }` |

A debate opens with a question about the two countries, then mixes those with general ones. `npm run editorial` shows what is waiting for review.

## Privacy

- IP addresses are used once, to look up a country, and are never stored or logged by the app.
- Conversations are held in memory and deleted two minutes after a debate ends.
- The exception is a report: the last 30 messages of that debate are appended to `data/reports.jsonl`. Read that file to review reports, and delete entries once they are dealt with.

## Known limitations

- Everything is in memory. Restarting the server ends all debates, and only one server instance can run.
- Blocks last as long as the session. Someone who clears their browser storage counts as a new person.
- Rate limits are per session, not per IP address. Add limits at the proxy before a public launch.
- There is no automatic filtering of abusive messages. Moderation is report and block only.
- Country is approximate, and a VPN changes it.

## Credits

Country detection uses GeoLite2 data created by MaxMind, available from https://www.maxmind.com, through the `geoip-country` package. The data is bundled with the package, so update the package to refresh it. Flags are from `flag-icons`.
