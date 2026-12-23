# The World Disagrees

A daily question, and a stranger who voted the other way. (The repository keeps its original name, `debate-club`.)

The World Disagrees asks the world one hard question a day. Vote, see how everyone else voted, then argue live with a stranger who said the opposite. No accounts and no usernames: your country is your identity.

## Quick start

You need [Node.js](https://nodejs.org) 22.12 or newer.

```
npm install
npm run dev
```

On Windows, if PowerShell says running scripts is disabled, use `npm.cmd` instead of `npm`.

Then open these in two browser windows, side by side, vote **Yes** in one and **No** in the other, then press **Argue** in both:

- http://localhost:5173/?country=GB
- http://localhost:5173/?country=US

`?country=` takes any two-letter country code. It exists because geolocation cannot place a local address: without it you will be shown as "Unknown country". It is always ignored in production.

Each tab is a separate stranger, so two windows of the same browser work.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Server and client with live reload |
| `npm run dev:phone` | The same, but also open to phones on your Wi-Fi. Use the Network address it prints |
| `npm test` | All automated tests |
| `npm run stats` | Which questions start arguments, best first. Reads your own computer's totals, not the live site's |
| `npm run typecheck` | Type-checks client, server and tests |
| `npm run build` | Type-checks, then builds both for production |
| `npm start` | Serves the built app at http://localhost:3001 |

## Configuration

Everything has a sensible default. To change something, copy `.env.example` to `.env`; each setting is explained there.

## Putting it online

The `Dockerfile` is the whole setup. On [Railway](https://railway.com):

1. New project from this GitHub repository.
2. Add the variable `VITE_CONTACT_EMAIL`. It is shown publicly on the rules page, and the build stops without it.
3. Attach a volume mounted at `/data`, for abuse reports. Railway tells the server where it is.
4. Generate a public domain.

Keep it to **one replica in one region**, with Serverless off: everything lives in memory. Turn automatic deploys off once it is live, because every deploy ends the running debates and resets the day's votes. Just after midnight UTC loses the least.

The visitor's address comes from Railway's own `X-Real-IP` header. Do not put Cloudflare's proxy or another CDN in front, or everyone will appear to share one address. Use "DNS only".

`Report saved` in the deploy log means there is a report to read. With the [Railway CLI](https://docs.railway.com/cli), `railway volume browse /` opens the volume; `reports.jsonl` holds one report per line. Delete them once dealt with.

On another host, set `CLIENT_IP_HEADER` or `TRUST_PROXY_HOPS`, or every visitor will appear to come from the proxy.

## How it is organised

```
client/src/
  hooks/        useDebateClub (connection and actions) and state (a pure reducer)
  services/     socket connection and session token storage
  pages/        Today (vote and results), Searching and Debate
  components/   flags, identity, results, messages and other parts
server/src/
  sessions/     anonymous sessions and country detection
  daily/        the daily question, its schedule and its vote counts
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

`npm run editorial` shows what is waiting for review, and `npm run editorial:publish` writes everything approved into the bank.

### The daily question

`server/src/daily/schedule.json` lists approved general questions in order, one per day from the start date, repeating at the end. They must be answerable with Yes or No. `npm test` checks this.

A debate between opposite votes opens on the daily question. One between people who agree opens on a question about their countries.

## Privacy

- IP addresses are used to look up a country and to limit floods. They are never written down: only a scrambled version is kept, in memory, for about ten minutes after someone leaves.
- A session lasts as long as its tab. Nothing recognises a returning visitor.
- Votes are kept as totals. An opponent sees how you voted; nobody else can.
- Your detected country is shown to opponents only if you represent a different one, and you can hide it. They are not told if you do.
- Conversations are held in memory and deleted two minutes after a debate ends.
- The exception is a report: the last 30 messages of that debate are appended to `reports.jsonl`. Read that file to review reports, and delete entries once they are dealt with.

## Known limitations

- Everything is in memory. Restarting the server ends all debates and resets the day's votes, and only one server instance can run. Choose a host that does not put the app to sleep.
- Opening another tab allows another vote, or arguing with yourself. Results are for fun, not for measuring opinion.
- Blocks last as long as the visit. Someone who opens a new tab counts as a new person.
- The message filter catches obvious English slurs and links. Everything else relies on report and block.
- The over-18s notice is a notice. It does not check anyone's age.
- Country is approximate, and a VPN changes it.

## Credits

Country detection uses GeoLite2 data created by MaxMind, available from https://www.maxmind.com, through the `geoip-country` package. The data is bundled with the package, so update the package to refresh it. Flags are from `flag-icons`.
