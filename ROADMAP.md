# Roadmap

Provisional. Nothing here is a commitment.

| Version | Objective |
| --- | --- |
| **1.0** | Fully functional anonymous debate platform (released) |
| **1.1** | Question quality, country-specific content and matchmaking improvements (questions released) |
| **1.3** | Daily question with country results, and debates between opposite votes (in progress) |
| Later | Persistent results, statistics and leaderboards, if people come back |
| 1.4 | Visual identity, retention and shareability |
| 2.0 | Monetisation and advanced competitive features |

## Before a public launch

- Rate limiting per IP address, at the proxy.
- A routine for reviewing abuse reports, and automatic filtering of the worst messages.
- An age policy, terms and a privacy notice.

## Where later features attach

- **Statistics (later):** `DebateManager.end` is the single place every debate finishes, with the reason. Record results there.
- **Persistence and more than one server:** `SessionStore`, `Matchmaker` and `DebateManager` own all state. Move those to shared storage and add a Socket.IO adapter.
