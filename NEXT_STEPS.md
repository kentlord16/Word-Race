# Next steps (handoff notes)

The game is called **Word Tower** (renamed from Word Race; the repo, URL and saved-data key `word-race` keep the old
name so links and saves keep working).

A running backlog for whoever picks this up next — human or AI. Finished items are removed; see `git log` for history.

## How to work in this repo

- **Run:** `npm install`, `npm run dev`. **Check before every commit:** `npx tsc --noEmit && npm test && npm run build`.
- **Publish:** every push to `main` deploys to GitHub Pages (`.github/workflows/pages.yml`). Check the run with
  `gh api "repos/kentlord16/Word-Race/actions/runs?per_page=1"`. If the deploy step fails with "no artifact found",
  trigger a fresh run instead of re-running the failed one.
- **Layout:** `src/App.tsx` routes screens and does end-of-game bookkeeping; each screen lives in `src/screens/`
  (`shared.tsx` holds pieces used by several). The play screen is `src/Play.tsx`.
- **Rules live in pure, tested modules** (`game.ts`, `rewards.ts`, `levels.ts`, `badges.ts`, `missions.ts`). Put new
  rules there with tests; keep components thin. Randomness is passed in as an argument so tests can fix it.
- **Saved data** (`store.ts`) is one localStorage blob. New fields need a default in `DEFAULTS`, and a line in `save()`.
  Old saves must keep loading: migrate in `load()`.
- **Browser testing:** drive the dev server with Playwright (`require('playwright')`, `chromium.launch()`).
  - Get answers with `page.evaluate` importing `/src/game.ts` and calling `nextWord(kind, seed, boards)`.
  - The first `Math.random()` call picks the seed; stub it (`0.123456` → seed `4fzyo8`) for a known word order.
  - `page.clock.install()` fakes timers but **CSS animations still run in real time**, and chained timeouts need small
    steps (`runFor(100)` in a loop with a short real wait). Pulsing buttons need `click({ force: true })`.
- **Changing word lists** (`scripts/*.txt`, then `npm run words`) reshuffles every seed: today's daily words and old
  challenge links change. Saved climbs carry `WORDS_VERSION` and drop in-progress guesses when it differs. Prefer
  shipping list changes rarely; a fuller fix would keep old lists for seeds made before a change.
- **Gotchas already hit:** a CSS class named `sky` collided with the tower floor colour `sky` (container is now
  `.skybox`); `overflow: hidden` on `.done` breaks the sticky action bar (use `clip`); the service worker only
  registers in production builds.

## Product rules the owner has decided

- Towers are **never timed**. Daily tower: 7 floors, 3–9 letters, a miss ends it, 3 power-ups, streak for reaching the
  top. Anytime tower: same climb, fresh words, no streak, challengeable. Race: 5 letters, 3 or 5 minutes.
- 9+ letter words get 7 guesses. Every missed word must be shown to the player (in play and on results).
- The name must not use "Wordle"; the look must stay its own (no green/yellow/grey grid).
- Clean, crisp, simple. Candy-bright colours.

## Recently done (for context)

Tabs (Play / Rewards / Profile / Shop), streak shields, mystery chest, anytime towers saved mid-climb, tower
challenges, share picture, hard mode, month calendar, guess chart, welcome-back gift, first-word coaching, race track
toward your best, known-letter hints, screen-reader announcements, App.tsx split into screens, word-list cleanup with
a version stamp. Each landed after a code review pass; see `git log` for details.

## Backlog (highest value first)

1. **Accounts / backend (big):** real friends lists, live head-to-head, leaderboards, cross-device streaks, verified
   scores, and a server-side daily spin. Everything is device-local today and scores in links are on the honour system.
2. **Native apps:** wrap with Capacitor (the sibling Randomizer repo shows how); use native share and haptics.
3. **Balance check after a week of play:** coin income vs shop prices (Gold is 2,500), chest odds (`rewards.ts`),
   XP curve (`levels.ts`), daily tower difficulty (answer lists in `scripts/`).
4. **More coin sinks:** (mystery chest and shields exist) keyboard skins, board backgrounds, confetti styles, tower
   building styles on results.
5. **Word list curation:** `scripts/answers.txt` (5 letters) is hand-picked; other lengths come from SCOWL tiers and
   could use a pass to remove dull or awkward answers (`scripts/blocked.txt`).
6. **Accessibility:** guess results are announced, reduced motion stops loops, dialogs trap focus; still to do: a check
   with a real screen reader (VoiceOver/TalkBack).
