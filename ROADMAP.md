# Roadmap

Provisional. Nothing here is a commitment.

| Version | Objective |
| --- | --- |
| **1.0** | Fully functional anonymous debate platform (released) |
| **1.1** | Question quality, country-specific content and matchmaking improvements (questions released) |
| **1.3** | Daily question with country results, and debates between opposite votes (released) |
| Later | Persistent results, statistics and leaderboards, if people come back |
| 1.4 | Visual identity, retention and shareability |
| 2.0 | Monetisation and advanced competitive features |

## Before a public launch

- Online Safety Act: an illegal content risk assessment and a children's access assessment, using Ofcom's guidance.
- A routine for reading abuse reports.
- Set `ALLOW_INDEXING=true`.

## Where later features attach

- **Statistics (later):** `DebateManager.end` is the single place every debate finishes, with the reason. Record results there.
- **Persistence and more than one server:** `SessionStore`, `Matchmaker` and `DebateManager` own all state. Move those to shared storage and add a Socket.IO adapter.
