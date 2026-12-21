# Word Tower: brief for the next helper

For an AI agent or a developer helping take Word Tower from "feature-complete" to a strong App Store and Google Play
launch. Read **Before you start** in full, then work through the phases in order. Each step says what to do, where
to do it, and how to know it's done. Tick the boxes in this file as you go and commit them, so the next helper knows
where you stopped.

## Branch review

Read [the playtest notes](return-play.md) for the evidence, screenshot experiment and limits of the current data.

- [x] Test interrupted City saves at zero lives, the first editable guess, keyboard taps and held inputs, and a race ending at the clock boundary.
- [x] Test later Word Rescue rounds, monthly Race scores, a suggested City replay and coin credit on partially owned sets.
- [x] Capture both daily scores together and refresh the climb, finish, near miss, City, race and word book screenshots in three sizes.


See the Race and Rally notes in `NEXT_STEPS.md` for browser coverage and the optional race service. Native builds, field testing and store sign-off are pending.

- [x] Compare and share both daily games. Test challenge links, first posts, rankings, an interrupted Race and random replays with separate browser profiles.
- [x] Refresh Home, Race and Rally store images at all three sizes. Test buying, equipping and reloading a coin-funded tower style.
- [x] Test Pass & play with turn swaps, two-player replays and a private series score. Check the lesson, Word Rescue, combined share poster and weekly styles in the browser.
- [ ] Hand a phone to two people. Check whether they can start a match, swap turns without spoilers and explain the score after a tie.
- [ ] Check the OS share sheets and native invite handling on phones. Re-record the preview before submission.


## Before you start

### What the game is

- A word-guessing game: find the hidden word in a few tries, and each guess colours its letters.
  - **Daily tower:** the headline mode. Seven floors of words growing from 3 to 9 letters. One miss ends the climb.
    There are 3 power-ups per climb, and reaching the top builds a daily streak.
  - **Anytime tower:** the same climb with fresh words, as often as you like. It can be sent to a friend as a
    challenge with the same words.
  - **Race:** 5-letter words against the clock, 3 or 5 minutes.
  - **Pass & play** runs two three-minute turns on one device. Leaving the game clears both names and the series.
  - **Word Rescue** offers up to three recent misses at once from results or the Word Book. Practice never grants coins or changes records.
  - **Tower City:** a 500-level map with lives and stars.
  - **Sky Climb:** a tower with no top.
  - **Past towers:** catch up on missed daily towers from a calendar.
- Around the game: coins, XP levels, a daily spin, daily missions, a weekly event, chests, a shop, 33 badges, a word
  book with meanings, themes and tower styles, gift links, and local reminders.
- **Tech:** a React 19 and TypeScript web app (Vite) inside native shells built with Capacitor 9 (`ios/`,
  `android/`). Every push to `main` deploys the web version to https://kentlord16.github.io/Word-Race/.
- **Status:** feature-complete for 1.0 and tested in browsers.
  - The phone apps have never been compiled on a Mac or run on a real device.
  - No store, ads, analytics or crash-report accounts are wired up yet.

### Read these first, in order

1. `NEXT_STEPS.md`: how to work in the repo, the owner's decided rules, recent history and the backlog.
2. `docs/go-live.md`: the launch plan, mostly the owner's account and store steps.
3. `docs/analytics.md`: every event, soft-launch targets and where each tuning knob lives.
4. `docs/store-listing.md`: store text, product ids, screenshots and In-App Events.
5. `docs/game-center.md`, `docs/widget.md`, `docs/app-links.md`: iPhone extras.

### Rules you must not break

These rules are the owner's decisions; don't change them without asking.

- **Name and look:**
  - Never use "Wordle" in the name, store text or keywords.
  - No green/yellow/grey grid look.
  - Keep it clean, crisp and simple, with candy-bright colours.
- **Game rules:**
  - Towers are **never timed**; only races are.
  - The daily tower has 7 floors of 3 to 9 letters, one miss ends it, and there are 3 power-ups.
  - Words of 9+ letters get 7 guesses.
  - **Every missed word is shown to the player**, both during play and on the results screen.

Engineering rules:

- **Old saves must keep loading.**
  - Save data is one blob in `src/store.ts`, kept under the storage key `word-race`, which must never be renamed.
  - A new field needs a default in `DEFAULTS` and a line in `save()`; migrate old data in `load()`.
- **Don't change word lists after launch** (`scripts/*.txt`, then `npm run words`).
  - It reshuffles every seed, so players on old and new builds would get different daily words.
  - Do curation before launch, or first build the per-seed versioning fix described in `NEXT_STEPS.md`.
- **Don't edit the `MISSIONS` pool in place after launch.** Picks are by day number. Add new missions with a
  start day instead.
- **Solo gameplay stays local by default.** The optional web service only accepts voluntary Race requests. See `competition/README.md`. Any new network service (analytics, crash reports, accounts, remote config)
  must update `public/privacy.html` and the store privacy labels (`docs/store-listing.md`) in the same change.
- **Rules go in pure, tested modules** (`src/*.ts` with a matching `*.test.ts`), and randomness is passed in as
  an argument. Keep React components thin.
- **TypeScript targets ES2020:** no `Array.prototype.at`, `Object.hasOwn` or other newer helpers.
- **Test data uses the name "Sam".** Never put real people's details in code, tests or screenshots.
- **Owner-only:** anything that needs the owner's Apple, Google, AdMob, RevenueCat or Firebase accounts, money,
  the domain or the GitHub repo settings.
  - Prepare the code behind config so the app still works without keys.
  - Then give the owner a short numbered list of what to paste where.

### How to work

- **Run:** `npm install`, then `npm run dev`. The browser scripts expect port 5199:
  `npx vite --port 5199 --strictPort`.
- **Before every commit:** `npx tsc --noEmit && npm test && npm run build`. CI runs the tests and build again
  before deploying.
- **Check every UI change:**
  - at 390×844 and at 320×568 (the smallest iPhone SE);
  - with reduced motion turned on;
  - with axe-core for accessibility.
  - Use Playwright to drive the dev server. `NEXT_STEPS.md` → "Browser testing" has the tricks: fixing the seed,
    fake clocks, getting answers.
- **Commits:** one topic each. The message says what changed for the player.
- **Art:** made in Blender by scripts in `art/` (`art/build.py`, `art/icons.py`) and needs Blender's Python
  (`bpy`). Re-rendering shifts existing images slightly, so commit only the images you meant to change.

---

## Phase 1: Prove the phone apps

Needs a Mac with Xcode, Android Studio, and real phones.

Do this first: nothing else matters if the app doesn't build. The Swift code for Game Center, the iCloud save and
the widget was written without a compiler. It was checked by eye against Capacitor 9's sources, but expect a small
fix or two.

### 1.1 iOS build

- [ ] Run `npm ci && npm run ios`. This builds the web app, syncs Capacitor and opens Xcode.
- [ ] Set the signing team.
  - The bundle id is `app.wordtower` (`capacitor.config.ts`).
  - It must match the app the owner creates in App Store Connect; if they chose another id, change it in both
    places.
- [ ] Fix any compile errors in `ios/App/App/GameCenter.swift`, `CloudSave.swift` and `HomeWidget.swift`.
  - Keep the plugin names (`GameCenter`, `CloudSave`, `HomeWidget`) and their method names: the web side calls
    them from `src/gameCenter.ts`, `src/backup.ts` and `src/widget.ts`.
  - The plugins are registered in `GameBridgeViewController` (in `GameCenter.swift`).
- [ ] Check the App target's capabilities: Game Center, iCloud → Key-value storage (`App/App.entitlements` already
  asks for both), and App Groups `group.app.wordtower` for the widget.
- [ ] Add the widget extension by following `docs/widget.md`. The widget needs iOS 17; the app stays at iOS 16.
- [ ] On a real iPhone, check every item below. Watch Safari's Web Inspector for console errors the whole time.
  - [ ] **First launch:** tutorial, first game, results. No errors.
  - [ ] **Game Center:**
    - The sign-in appears after the first game.
    - A score reaches a sandbox leaderboard and an achievement banner shows.
    - This needs the App Store Connect items from `docs/game-center.md`. Without them, calls fail quietly, which is
      the intended behaviour.
  - [ ] **Saves:**
    - Play, force-quit and relaunch: progress is kept.
    - Delete the app and reinstall with iCloud on: Home shows "Welcome back!", and "Bring it back" restores coins,
      streak and badges.
  - [ ] **Widget:** shows the streak and floors, updates after a climb, and shows "New tower is up" after midnight
    without opening the app.
  - [ ] **Reminders:** after allowing notifications, the daily reminder arrives (times are in `src/reminders.ts`).
  - [ ] **Ads:**
    - Test ads show (`src/config.ts` has `testing: true`).
    - The tracking prompt and the ad consent form appear once, after the first game, never before it.
  - [ ] **Sound:** goes quiet when the ringer switch is on silent and mixes with the player's own music
    (`src/sound.ts` asks for this; confirm it happens).
  - [ ] **Feel:** the share sheet, haptics and keyboard work, and layout respects safe areas (notch, Dynamic Island,
    home indicator). On iPad, the layout holds up if iPad support stays on (`docs/go-live.md` covers going
    iPhone-only).
  - [ ] **App links:** once the domain is live (`docs/app-links.md`), a challenge link opens the app on the
    challenge.
- **Done when:** the build is clean and the checklist passes on one small iPhone (SE or mini) and one large one.

### 1.2 Android build

- [ ] Run `npm run android` and install a debug build on a real mid-range or budget phone.
- [ ] Check:
  - [ ] **Back button** on every screen and sheet: it closes the sheet, then returns Home, then leaves the app.
    It never loses a climb in progress.
  - [ ] **Notifications:** the permission prompt appears on Android 13+, and the reminder arrives.
  - [ ] **Ads:** AdMob test ads show.
  - [ ] **Basics:** sharing works, and the keyboard and navigation-bar insets look right.
  - [ ] **Saves:** progress survives a force-stop and "Clear cache". The phone backup copy uses Preferences
    (`src/backup.ts`).
- Google Play Games isn't wired yet (`NEXT_STEPS.md` backlog item 0).
- **Done when:** the same checklist as iOS passes, minus Game Center, iCloud and the widget.

### 1.3 Speed on older phones

- [ ] Measure cold start to a tappable Home screen on an older iPhone and a budget Android. Target: under 2 seconds.
  - The main script is about 475 KB before compression.
  - The 8–10-letter word lists are already split out and load later; keep them that way.
- [ ] Profile a daily climb on the budget phone. Tile flips, the new floor rising, the tower falling and confetti
  should hold 60 fps.
  - If they don't, first remove the costly parts: shadows and filters on moving elements, large blurred
    backgrounds.
  - Only cut effects if that isn't enough.
- [ ] Play Sky Climb for 20 minutes and watch memory and battery.
- **Done when:** the numbers and device names are written in `NEXT_STEPS.md`.

---

## Phase 2: The first ten minutes

This decides whether players come back the next day. The game has a lot of systems, so a new player should meet them
one at a time, after a first win.

### 2.1 Play it as a stranger

- [ ] With empty storage (a private window) at 390×844, play the first 10 minutes as a brand-new player.
  - Do it once for each arm of the `first_game` experiment in `src/experiments.ts` (`daily` and `city`).
  - Force the arm temporarily, and don't commit that.
- [ ] Write down:
  - the taps from launch to typing the first letter (target: 2 or fewer);
  - every card, popup, sheet and prompt that appears, before and after the first game;
  - every currency, meter and system mentioned in the first session;
  - anything you had to think about.
- [ ] Put the findings as a short list in `NEXT_STEPS.md` **before** changing code.

### 2.2 Reveal systems gradually

- [ ] Audit what Home, Play and Results show at 0, 1, 2, 3, 5 and 10 games played.
- [ ] A starting point, to adjust after 2.1:

  | When | What opens |
  |---|---|
  | First session | The climb, its results and coins |
  | After the first game | The spin and Tower City |
  | After about 3 games | Missions, the weekly event and shop offers |
  | After the first top | Badges and the word book |

  - Don't remove any feature: gate its card or button.
- [ ] Put the thresholds in one pure module, for example `src/unlocks.ts` with `isOpen(feature, saved)`, and test
  every threshold. Screens ask that module.
  - Show a small "New!" dot the first time something opens.
- [ ] Existing players must keep everything they already see. Their game counts are past every threshold, but check.
- **Done when:**
  - at most one thing appears before the first game;
  - tests cover each threshold;
  - screenshots at 0, 1, 3 and 10 games all look clean.

### 2.3 Losing must still feel good

- [x] After a fall in the daily tower, the results screen should:
  - show the missed word and its meaning;
  - give a clear reason to come back: the streak, tomorrow's tower, past towers or an anytime tower;
  - never feel like a paywall.
- [x] Invalid words: the feedback is instant and clear (a shake and a short message), with no lost guess.
- [ ] Confirm that no full-screen ad appears before the 5th game (`INTERSTITIAL` in `src/monetize.ts`). Ads should
  never appear between floors of a climb.

---

## Phase 3: Polish and simplicity

### 3.1 One visual system

- [ ] List every spacing, corner radius, font size, shadow and button variant in `src/styles.css` (about 8,700 lines).
- [ ] Define a small set of CSS variables and move stragglers onto it.
- [ ] Split `styles.css` by screen (home, play, results, city, sheets, shop and so on) **with no visual change**.
  - To prove it, take Playwright screenshots of every screen and sheet before and after, and pixel-compare them
    (for example with `pixelmatch`).
  - The split is done only when there are zero differences.

### 3.2 Code health

- [x] `src/App.tsx` (about 1,050 lines): move the end-of-game bookkeeping (`finish`) into a pure, tested module.
  - It updates history, coins, XP, badges, streaks, past towers and challenges, so it is where bugs would hide.
- [ ] Add tests for every rule you touch, and keep the existing 140 passing.

### 3.3 Words and copy

- [ ] Read every on-screen string:
  - Use the shortest wording that works.
  - Use the same terms everywhere: tower, floor, climb, top, fall.
  - Keep one voice: friendly, not cute.
- [ ] Word lists (**before launch only**, see the rules):
  - Scan the answers for obscure, offensive, dated or brand words, and for too many plurals.
  - Add them to `scripts/blocked.txt`, then run `npm run words`.
- [x] Spot-check 100 word meanings (`src/words/meanings.ts`) for odd, wrong or offensive definitions.

### 3.4 Accessibility

- [ ] Do a full run with VoiceOver (iPhone) and TalkBack (Android): start, play a daily climb, read the results, open
  the shop and the profile. Fix labels and focus order.
- [ ] Check the game with the phone's largest text size and Bold Text on, and decide whether to honour them.
- [ ] Colour blindness:
  - Letter states must differ by more than colour alone.
  - Test with Chrome DevTools → Rendering → Emulate vision deficiencies.
- [ ] Reduced motion: every looping animation stops, including on newer screens such as the past-towers sheet.

### 3.5 Feel on the device

- [ ] Haptics: a light tap per key, and distinct patterns for a solved word and a fall. No haptics on decorative
  animations.
- [ ] Sound and music levels are balanced, and the mute setting is remembered.

---

## Phase 4: Production wiring

Write the code now; the owner provides the account keys. Build each piece behind config so the app works without
keys, and give the owner a short "paste this here" list.

### 4.1 Purchases

- [ ] Add RevenueCat (`@revenuecat/purchases-capacitor`) and implement the store interface in `src/monetize.ts`
  (`docs/go-live.md`, Step 3).
  - Product ids must match `PRODUCTS`: `starter_pack`, `remove_ads`, `coins_small`, `coins_medium`, `coins_large`,
    `coin_jar`, `tower_club`.
- [ ] Test in the sandbox:
  - every product, plus a cancelled and a failed payment;
  - Restore purchases on a fresh install;
  - a Tower Club renewal and expiry (see `clubMonthsOwed`).
- [ ] The Shop already has Restore purchases and the subscription terms with a Terms link (`public/terms.html`).
  Check that the terms text matches the real price and period.

### 4.2 Analytics

- [ ] Send the existing events to Firebase Analytics with `addAnalyticsSink`; the code snippet is in
  `docs/analytics.md`.
  - Send only the listed events.
  - Send no personal data. Free text is limited to the 120-character crash message.
- [ ] Update `public/privacy.html` and the store privacy labels in the same commit.
- [ ] Build the soft-launch dashboard: day-1, day-7 and day-30 retention, the first-session funnel, the Tower City
  level funnel, and ad and purchase numbers. The targets are in `docs/analytics.md`.

### 4.3 Crash reports

- [ ] Add Crashlytics or Sentry.
  - On the web side: the crash screen's error boundary (`src/Crash.tsx`) plus `window` error and
    `unhandledrejection` handlers.
  - On the native side: native crashes.
- [ ] Never attach the save (it holds the player's name). Update the privacy texts.

### 4.4 Real ads

- [ ] Put the real AdMob ids in three places:
  - `src/config.ts` (`ADMOB`);
  - `ios/App/App/Info.plist` (`GADApplicationIdentifier`);
  - `android/app/src/main/AndroidManifest.xml`.
- [ ] Publish `app-ads.txt` at the domain root.
- [ ] Better than the hand-edited `testing` flag: pick test or real ids from the build mode, so a debug build can
  never show real ads.

### 4.5 Remote tuning

- [ ] Add Firebase Remote Config, or a JSON file on the site, for the knobs in `docs/analytics.md` →
  "Tuning knobs": coin prizes, the ad gap, mission rewards and shop prices.
  - Defaults stay in code, and fetched values are clamped to safe ranges.
  - Never change daily words remotely.
  - This lets balance fixes ship without an app review.

---

## Phase 5: The store page

This decides how many people install.

- [ ] **Screenshots:**
  - Refresh them with `node scripts/screenshots.cjs http://localhost:5199/ ios` (and `ipad`, `android`) into
    `docs/screenshots/`. Captions are in `CAPTIONS` in the script.
  - The first three must sell the game on their own: the daily tower, the dramatic fall, and bragging rights.
  - Consider a later slot for the past-towers calendar or the widget; they aren't in the current set.
- [ ] **Preview video** (`docs/preview/`): 15–30 seconds, with real play in the first 3 seconds.
- [x] **Name, subtitle and keywords** (`docs/store-listing.md`):
  - No other company's trademarks (Apple rejects them).
  - Don't repeat words from the name or subtitle in the keyword field.
  - Use singular forms, and commas without spaces.
- [x] **Extra English localizations:** add English (UK), (Australia) and (Canada). Each gets its own keyword field
  for more search terms. The description can stay the same.
- [ ] **In-App Events:** plan the first four around the weekly event themes (`docs/store-listing.md`).
- [ ] **Icon:**
  - Look at it at 60 px next to the top word games: it must read at a glance.
  - After launch, test alternatives with Product Page Optimization (App Store) and store listing experiments
    (Google Play).
- **Done when:** the owner signs off on the listing.

---

## Phase 6: Beta and soft launch

Done together with the owner. Follow `docs/go-live.md`, Steps 5 and 6. Your part:

- [ ] Triage tester feedback every day: crashes first, then first-session confusion, then balance.
- [ ] After two weeks of soft-launch data, compare against the targets in `docs/analytics.md`.
  - Fix the worst funnel step first.
  - Change tuning knobs remotely where you can, rather than in a new build.
- [ ] Before the worldwide launch, freeze the word lists (or ship per-seed versioning) and the `MISSIONS` order.

## Phase 7: After launch

From the `NEXT_STEPS.md` backlog, highest value first:

1. **Accounts, friends' leaderboards and server-side checks.** Playing against people you know is the biggest
   growth lever.
2. **Google Play Games:** the same leaderboards and achievements as Game Center.
3. **Per-seed word-list versioning,** so the lists can keep improving safely.
4. **A season pass and limited-time event towers.**
5. **Other languages:** only once English proves out. A word game needs its own word lists per language, not just
   translated menus.

## At the end of every work session

- [x] Type check, tests and build passed on the review branch.
- [ ] Check the deployment after an approved merge to main.
  `gh api "repos/kentlord16/Word-Race/actions/runs?per_page=1"`.
- [x] `NEXT_STEPS.md` is updated with what you did, what's next and anything the owner must do.
- [x] Anything you couldn't verify is listed plainly, never implied as done.
- [ ] Owner steps are a short numbered list naming exactly where to click or what to paste.

## Known gaps today

- The Swift code (Game Center, iCloud save, widget) hasn't been compiled. The Android app hasn't been run on a phone.
- Coin income and difficulty balance are estimates from reading the rules, not from players.
- There has been no real screen-reader run.
- The later gallery slots predate this pass. The new four-image set focuses on gameplay and the return goal.
- Analytics stay on the device. There is no crash reporting, purchases aren't connected, and AdMob uses test ids.
