# Race replays

This optional service lets players race a recorded three-minute sprint and compare Daily Race finishes. A player chooses when to use it. Solo play, the pace car and friend links can work entirely on the static build.

## Run the checks

Use Node 24 from the repository root.

```sh
node --test competition/check.mjs
```

The tests run the worker against a fresh in-memory SQLite database. Browser tests can share one `createLocalWorker()` from `local.mjs` across two profiles. Call the returned function with a Fetch `Request` and call its `.close()` when done.

## Host a private playtest

1. Apply `competition/schema.sql` once to an empty D1 database. Bind that database to the worker as `DB`.
2. Run `VITE_COMPETITION=true npm run build` from the repository root. Serve `dist/` as `ASSETS` on the same HTTPS origin as `competition/worker.js`. Route `/api/races` to this ES module worker. Leave the flag unset on GitHub Pages, native builds and other hosts without the service.
3. Use two browser profiles. Post one three-minute sprint, then match from the other profile and check the same words and timing. Submit both Daily Race finishes and refresh the first rank. Each profile should see a field of two.

## Contract

Send JSON to `POST /api/races` with a random UUID v4 installation `id`.

- `{ action: "match", id, run? }` optionally replaces the player's sprint, then returns `{ opponent }`. The pool prefers a different seed and excludes that installation. A missing rival gives `null`.
- `{ action: "daily", id, day, run }` records the first finish for a local day and returns `{ rank, total, opponent }`. Repeating the same post refreshes the standings. A different score or split sequence from the same installation that day returns HTTP 409 and leaves the original finish in place. The opponent is the best other finish for that day. More solves win, fewer guesses break ties, and identical scores share rank.

A run contains `{ seed, minutes: 3, solved, guesses, splits }`. Each split is elapsed milliseconds at a solve. Guesses count only on solved boards. Sprints need at least one solve. Daily accepts a zero score and the UTC day number plus or minus one to accommodate local time zones.

## Scope and retention

The database holds a hash of the installation ID scoped to the sprint pool or one day, race seed or day number, score, solve times and posting time. The worker never stores names, typed words or raw IDs. Sprint eligibility expires seven days after the latest post. Daily rows expire after three days. Every valid request clears up to 32 expired rows from each table. Expired records stay hidden even during a cleanup backlog. If the host is idle, physical deletion resumes on its next requests.

Rankings cover voluntary submissions. Scores are self-reported and players can reset their browser IDs. Keep prizes independent of online standings. Before public rollout, review hosting logs and retention, add request limits and load-test the selection and ranking queries at the expected pool size.
