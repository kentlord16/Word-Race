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

Latest round: Tower City (500 levels, stars, lives, breathers and bosses), reward ads and a between-games ad with a
test provider, purchases layer (store not connected), local analytics, native iOS/Android projects (Capacitor),
local reminders, progress transfer codes, privacy policy draft, store listing and screenshots, weekly event track,
gift-a-life links, rivals, tower styles, an accessibility pass (axe clean), and three code-review rounds with every
finding fixed. Earlier: tabs, streak shields, mystery chest, anytime towers saved mid-climb, tower challenges,
share picture, hard mode, month calendar, guess chart, welcome-back gift, first-word coaching. See `git log`.

**Idea for soft launch:** test sending brand-new players to Tower City level 1 first instead of the daily tower
(a 3-to-9 climb that ends on one miss is a hard first game). Compare day-1 retention.

## Launch checklist — needs the owner

These need accounts in your name; everything in code is ready to switch on.

1. **Apple Developer Program** ($99/yr) and **Google Play Console** ($25 once). Then:
   - Pick the real app id (now `app.wordtower` in `capacitor.config.ts`; must match both stores and the native
     projects: Xcode bundle id, `android/app/build.gradle` applicationId).
   - Build and run on devices: `npm run ios` (Mac + Xcode) / `npm run android` (Android Studio). These native builds
     have **not** been compiled yet (no Xcode/Android SDK in the cloud session) — expect small fixes on first build.
2. **AdMob account:** create the two apps and four ad units (rewarded + interstitial, iOS + Android). Put the ids in
   `src/config.ts` (set `testing: false`), the app ids in `android/app/src/main/AndroidManifest.xml` and
   `ios/App/App/Info.plist`, and fill AdMob's privacy & messaging (consent form) settings.
3. **In-app purchases:** create the products listed in `docs/store-listing.md` in both stores. Recommended: RevenueCat
   (`@revenuecat/purchases-capacitor`) — implement `setStore(...)` in `src/native.ts` (the `Store` interface in
   `src/monetize.ts`), and keep `grantProduct` in `App.tsx` as the single place rewards are granted. Restore purchases
   for `remove_ads`/`starter_pack`, and set `clubUntil` from the subscription's expiry.
4. **Privacy policy:** fill the placeholders in `public/privacy.html`; it's served at `<site>/privacy.html`.
5. **Store listing:** `docs/store-listing.md` has the copy, keywords, rating notes and screenshot list.
6. **Links that open the app:** challenge and gift links point at the web game (`SITE_URL` in `src/config.ts`), so
   until this is done a friend who has the app collects a gifted life in their *browser's* save, not the app's.
   To have them open the installed app instead, move the site to its own domain and set up Universal Links
   (`apple-app-site-association`) and Android App Links (`assetlinks.json`) there, then handle
   `App.addListener('appUrlOpen')` in `src/native.ts` by setting `location.hash` from the URL.
7. **Optional services:** Firebase (Analytics via `addAnalyticsSink` — see `docs/analytics.md` for the events and a
   soft-launch plan — and Crashlytics), and later Auth + Firestore for
   accounts/leaderboards.

## Backlog (highest value first)

0. **Accounts, cloud save, leaderboards (big):** Sign in with Apple / Google (Firebase Auth or Supabase), store the
   `Saved` blob per user (merge rules: max of stars/xp/coins history), daily-tower and friends leaderboards, real
   friend lists and gifting lives. Until then, Profile → "Move to a new phone" transfer codes cover device moves.
1. **Server-side checks:** verified scores, a server-side daily spin and anti-tamper for coins once accounts exist.
2. **Season pass:** the weekly event track (`events.ts`) is the free lane; a paid lane with extra prizes would sit
   on the same points. Limited-time event towers (own seeds, own leaderboard) need accounts to shine.
3. **Balance check after a week of play:** coin income vs shop prices (Gold is 2,500), chest odds (`rewards.ts`),
   XP curve (`levels.ts`), daily tower difficulty (answer lists in `scripts/`). Rough estimate from the rules: an
   engaged player earns ~500–700 coins a day (a perfect daily climb ~220, a typical fall ~40–60, races 50–100, the
   spin ~50, missions ~265 with the all-done bonus, plus level and event prizes). That makes the $0.99 bag
   (800 coins) about one day of play: if coin packs don't sell in soft launch, make the packs bigger or missions
   smaller before touching anything else, and add coin sinks (item 4).
4. **More coin sinks:** (mystery chest, shields and tower styles exist) keyboard skins, board backgrounds, confetti
   styles; tower styles in the mystery chest.
5. **Word list curation:** `scripts/answers.txt` (5 letters) is hand-picked; other lengths come from SCOWL tiers and
   could use a pass to remove dull or awkward answers (`scripts/blocked.txt`).
6. **Accessibility:** guess results are announced, reduced motion stops loops, dialogs trap focus; still to do: a check
   with a real screen reader (VoiceOver/TalkBack).
