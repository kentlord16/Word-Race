# Next steps (handoff notes)

## Monetization implementation phase 1

“Delete monetization implementation phase 1” means restore the [ad-free checkpoint](docs/launch-commerce.md#delete-monetization-implementation-phase-1), keeping player progress and unrelated later work. The web game and ordinary builds remain ad-free.

## Launch commerce update

[Current launch rules](docs/launch-commerce.md) replace older notes about ad networks, reward ads, paid coins, subscriptions and first-game experiments. Prior build notes below are historical. Keep public release and live commerce disabled until the owner authorizes them.


The game is called **Word Tower** (renamed from Word Race; the repo, URL and saved-data key `word-race` keep the old
name so links and saves keep working).

**New helper? Start with `docs/helper-brief.md`**: the rules, then a step-by-step plan from the first device build
to launch.

A running backlog for whoever picks this up next — human or AI. Finished items are removed; see `git log` for history.

## Playtest 3 on astra-work

See [the research and release plan](docs/return-play.md). The private site and this branch share the same game source. Public Pages follows main.

- The first coach offers an editable example. Try it and erase a letter. A turn starts counting only when GO accepts a guess.
- Tower City saves one paid run, including its boost, stake, guesses and draft. Resume it at zero lives. Replacing a different saved climb requires confirmation.
- For the two newest browser checks, run `node scripts/city-resume-check.cjs http://localhost:5199/` and `node scripts/play-input-check.cjs http://localhost:5199/` against a local Vite server. They use disposable saves.
- Try recording a Daily Race and then open Profile → Races. Select a score. The month keeps both tied records and zeroes. The Tower calendar still opens past climbs.
- Rescue a word and return to Profile → Word book the following day. Recall rounds preserve earlier marks. In Shop, inspect a paired style and the credit for either owned piece.

## Two-player and practice playtest on astra-work

The owner-only playtest and this branch use the same game source. Public Pages still follows main. The two origins store progress separately. No billing, ads, player access, or production database schema changes are part of this pass.

### Try these paths

- Open the question mark on the first screen. Practice a three-letter and a five-letter example. Closing the lesson leaves today's game available.
- Under Race, choose Pass & play. Each player gets three minutes on the same device with the same words and no powers. Hand over the device on the lock screen. Compare the finish and try a rematch. Names and series wins swap with the turn order. Ties award no win. Changing players starts a new series. Leaving clears the series. No scores post or enter the main save.
- Miss a word and try Word Rescue under results or in the Word Book. Up to 24 recent answers stay in the save. Each practice round uses at most three. Correcting a miss removes it with no change to coins, badges or personal records.
- Finish both dailies. Share both opens the spoiler-free poster with tower colors and a race chart. Switch to one game to challenge a friend on the same words. A link on the private site requires the recipient to have access. Anyone can view an exported image.
- Earn seven stamps across play days to unlock a new tower style. Missed days keep partial progress. Finishing a style opens the next on Monday. Each daily coin claim remains separate. The six new styles come only from play.
- The active tower style now follows a climb from the first floor to the share card. New players get clue examples from their own guesses, including repeated letters.

### Checks for this pass

TypeScript, 226 app tests, nine race-service tests and the production build passed. The private package also verified the landing page and all 127 assets. Run the existing offline, first-climb and race checks below. Use the same local Vite dev server for `node scripts/duel-check.cjs` and `node scripts/lesson-check.cjs`. The duel check exercises both turns, handoff privacy, missed answers, shuffled order, series scoring and unchanged storage. Run with the competition flag both enabled and disabled.

Chromium checks covered 320 × 568 and 390 × 844 with reduced and normal motion, plus Home at 844 × 390 and 1366 × 800. Retest on phones with VoiceOver and TalkBack, native share targets and genuine app backgrounding before a wider beta. Ask pairs whether they know when to hand over the device and how the replay works. No player retention, conversion, or ranking data is available from these tests.

## Race and Rally pass on astra-work

The public GitHub Pages build still follows main. Keep the service flag off for static or native builds. The private playtest includes an optional server for races. Device saves are scoped to the current browser and origin.

### What to try

- Pick Race on your first visit. Start the Daily, solve a word, pause and return. The clock, skips, guesses and draft should survive a reload. A full run has a double-coin finish. Quick races can chase a prior best. A pace car is a practice target.
- Watch or scrub the finish. The timing line compares when both sides reached the same solve count. The winner is decided by words, then fewest guesses on solved words. A Daily shows a rank only after the player posts. First submission is final. The pool is casual and self-reported.
- Try Share on both results screens and on Home. Check the optional name, picture, copy fallback and same-word link. A second device can open the link or paste it under Play a friend. Finishing the Daily first changes an incoming invite into a comparison. Past invites can be tried as practice. A saved challenge survives a break. A custom City course or a climb with a second life can share its card only.
- Complete one round, play both modes, then play three rounds total for 10, 20 and 35 coins. A full set buys Sorbet. The Shop previews tower styles before spending. Billing offers require a configured provider. The web version skips forced demo ads. No paid service, product pricing or subscription entitlement changed.

### Verification and rollout

The app suite passed 200 tests and `node --test competition/check.mjs` passed nine. TypeScript and the production web build passed. Run `scripts/race-check.cjs` like the first-climb check below. Set `VITE_COMPETITION=true` for both Vite and that script to exercise two isolated players against in-memory SQLite. The same script without the flag tests the static game. Both modes passed. Tested 320×568 and 390×844 in Chromium with touch, keyboard, regular and reduced motion, plus axe scans. The production offline check passed at the root and under /Word-Race/.

Before opening to a larger audience, review abuse and traffic controls, the privacy draft and deployment setup in `competition/README.md`. Check physical sharing, interruption handling and billing sandboxes on phones. Observe first-time Tower and Race players separately. Compare repeat rounds per first visit, friend invitations accepted and day-one and day-seven returns in a consented beta. No retention or chart placement is established by browser checks.

## Earlier Word Tower playtest pass on astra-work

The branch is for review. No merge, production deployment, account setup or monetization changes were made.

### First session and return

- Previously, the first screen presented coins, a rank, several game modes, rewards and a weekly event alongside the first action. A fresh profile now sees one invitation, sound and More ways to play. Both experiment arms take one tap to reach the keyboard. Gift links, challenges, existing progress and restores keep their own routes.
- First-word tips explain the colors with extra shapes. Duplicate and invalid guesses do not take a turn. Wins and falls surface a real highlight when one is available. XP and coins stay visible, with optional reward details. The weekly event shortcut appears at three games. The Rewards tab remains available from full Home.
- A fall shows the missed word and its meaning. A partial climb can lead to a fresh Anytime target one floor higher. A saved tower or friend challenge takes priority. Home offers a direct resume even when Quick play is set to Race.
- After a partial, unshielded Daily, the next Daily marks a target one floor higher. It is only a personal goal. The shared puzzle, seven-floor win, streak and reward rules stay the same. We need real players to tell us whether this improves returns.
- Reopening the app reconciles missed days. Completing a climb across midnight credits its starting day. Fresh iPhone saves stay local until a game is complete, so opening and closing the app while waiting for iCloud does not write empty progress. Transfers and restores replace pending backup snapshots.
- All 5,003 answer entries have a complete meaning. The answer lists, guess dictionaries, seed order, missions and save key were preserved. The web app warms the offline cache after page load, including art, meanings and long words.

### Checks and next decisions

- Type check, 162 tests and the production web build passed. With Playwright available, run `node scripts/first-climb-check.cjs` against the dev server on port 5199. The script covers City and Daily, a duplicate, a fall, a retry, a reload and tomorrow's goal. For a production build, start `npm run preview` and run `node scripts/offline-check.cjs` against port 4173.
- Checked 320×568 and 390×844 in Chromium with fresh profiles and returning profiles at 1, 2, 3, 5 and 10 games. Also checked normal and reduced motion, the final nine-letter board, a goal on a bonus floor, a saved challenge and a day change. Automated axe checks reported no violations across 29 sampled views. These are synthetic browser tests.
- The first four listing images in each size, preview movie and copy drafts are in `docs/store-listing.md`. The remaining images need another look after device QA. There is no measured retention lift yet.
- Next on devices, follow Phase 1 in `docs/helper-brief.md`. Check signing, restore from a real iCloud save, Game Center, the widget, reminders, Android Back, safe areas and performance. Simulated backup tests cannot prove the phone integrations. VoiceOver and TalkBack still need human testing.
- For beta, watch new players try both openings without guidance. Ask what the tile marks mean, what happens to their Daily after a retry, and what they expect tomorrow. Compare next-day and week-one returns in each arm before choosing a default.

## How to work in this repo

- **Run:** `npm install`, `npm run dev`. **Check before every commit:** `npx tsc --noEmit && npm test && npm run build`.
- **Publish:** every push to `main` deploys to GitHub Pages (`.github/workflows/pages.yml`). Check the run with
  `gh api "repos/kentlord16/Word-Race/actions/runs?per_page=1"`. If the deploy step fails with "no artifact found",
  trigger a fresh run instead of re-running the failed one.
- **Layout:** `src/App.tsx` routes screens. `src/settlement.ts` calculates the end-of-game changes, `src/session.ts` handles returning to play and `src/journey.ts` chooses introductions and goals. Each screen lives in `src/screens/`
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
  shipping list changes rarely; a fuller fix would keep old lists for seeds made before a change. **After launch,
  don't change lists without that fix** (players on old and new builds would get different daily words). The last
  curation pass landed before launch, so it costs nothing.
- **Daily missions** are picked from `MISSIONS` by day number: adding or removing one reshuffles every day's picks
  (and mid-day, saved progress would line up with different missions). After launch, add missions with a start day
  rather than editing the pool in place.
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

Latest round ("App Store winner" pass): **Past towers** (`src/past.ts`, `screens/PastTowers.tsx`): every daily
tower stays playable from the calendar (Profile, or the daily card once today's climb is done); one catch-up a
day is free, then `PAST_PRICE` (50) coins; a catch-up saves as it goes (`Saved.pastTower`), never changes the
streak, keeps its best in `Saved.past`, and shows as an outlined check; topping every day of a month is a full
month (results celebrate; badges Catch Up and Full Month, 33 badges now, new `calendar-star` icon).
**Game Center** on iPhone/iPad (`src/gameCenter.ts`, `ios/App/App/GameCenter.swift`): sign-in after the first
game, six leaderboards and every badge as an achievement with progress; Profile has Leaderboards/Achievements
buttons on iOS; setup list, points and images: `docs/game-center.md`, `art/store/game-center/`
(`python3 art/game_center.py`). **App links**: links that open the app are read (`initAppLinks`/`linkHash` in
`native.ts`); the domain side is `docs/app-links.md`. **Safe saves** (`src/backup.ts`): phone apps copy every
save to Preferences and restore it before start if the web view lost it; iPhone also keeps a copy in iCloud
key-value storage (`CloudSave.swift`) and a fresh install offers it back on Home (`screens/CloudRestore.tsx`).
**Widget** (`src/widget.ts`, `App/HomeWidget.swift`, `widget-source/WordTowerWidget.swift`): code ready; the
widget target is added in Xcode (`docs/widget.md`). The iOS app's own plugins are registered in
`GameBridgeViewController` (GameCenter.swift). Entitlements: Game Center and iCloud KVS (`App.entitlements`).

Round before (repeat play and store readiness): **Sky Climb** (endless tower; power-ups refill each tier; record
pays per floor; friend challenges), **streak prizes** (and reminders that name one a climb away), **word book
prizes**, a soft **music** bed, a **first-game A/B test** (`experiments.ts`), a "Better in the app" card for web
players (`getApp.ts`, off until store ids are set), ad consent and tracking prompts moved off the first screen,
"keep playing for free" (Sky Climb) when out of lives, dimmed disabled buttons, App Store promo text / What's New /
In-App Event copy, a support page, regenerated screenshots (a Sky Climb record shot) and a preview video with
music, and the step-by-step launch plan in `docs/go-live.md`.

Latest round (Tower City depth): a **hot streak** (levels cleared in a row: 1, 3 and 5 in a row sweep 2, 3 and 4
letters that aren't in the word off the keyboard on every floor; rules in `campaign.ts` `HOT_TIERS`; the streak is held
"at stake" while a level is played, so a fall, giving up, leaving or closing the app ends it); the map plays an unlock
moment once per new level (`city.shown`: the lock flies off, your pin hops up); boss levels say so on the level sheet
with their coin bonus, breathers say they're quick; clearing a boss drops in the next district's banner on results;
four Tower City badges (Star Collector, On Fire, Boss Buster, City Builder; 29 badges now) with a new comet icon; a
glossier heart and a three-layer flame; the Home city card shows the district art and progress to the next district
(and a countdown when out of lives); two Tower City daily missions; the lives-full reminder names your next level; a
**star meter** in level play (the stars you're on course for, dropping and popping back as floors go); a fallen
anytime climb or level can carry on for 150 coins as well as by ad (`CONTINUE_PRICE`, still once per climb); Profile
shows city stars and best hot streak; level shares (text and picture) brag about a hot streak. The star meter counts
each guess as it goes (it shows the stars you'd get if the next guess solves the floor). The last guess of a one-miss
climb warns you ("Last guess!", the row glows, usable power-ups pulse). **Unlimited lives**: 300 coins buys an hour
(another hour on top if one's running) of levels that spend no life (`UNLIMITED_PRICE`, `city.unlimitedUntil`); buy it
from the Shop or the out-of-lives sheet; the map pill and Play chips show ∞ and the time left. A **star chest**
(`STAR_CHEST` = 20 map stars, `city.chests` opened) sits in the City header: it fills as stars land (the results
screen shows the bar filling), wiggles gold when full, and pays 100–200 coins plus 30 minutes of unlimited lives on
every other chest; the City tab gets a dot and Home's city card shows the chest while one is waiting. New icon:
`chest-star`. Each district has a Blender **landmark** (`DISTRICTS[].landmark`: sandcastle, brick house, garden gate,
glass towers, neon shopfront, lighthouse, floating island, cloud castle, star spire, golden peaks) on its map banner,
the level sheet, Home's city card and the district-unlocked card. Locked map levels show their number with a lock
badge. A fall on the top floor says "So close"; a retry with no lives opens that level's sheet. A **head start**
booster on the level sheet (`HEAD_START_PRICE` 80 coins, `HEAD_START_SWEEP` 3 letters, stacks with the hot streak,
doesn't cost stars) is paid when the level starts. Sheets taller than a short phone now scroll instead of clipping. Next
level (after a clear) goes back to the map, plays the unlock, then opens the next level's sheet; a retry still
starts at once. Profile shows the districts as a swipeable collection (landmarks lit once reached,
silhouettes ahead). New map props per district (sand pail, sailboat, drifting hot-air balloon). **Brix**, a tile
mascot in a hard hat (`buddy`, `buddy-cheer`, `buddy-sad` in `art/icons.py` `buddy_model`), waves beside the
first-word tips, stands by your tower on results (cheers at the top, glum after a fall), greets you on the welcome-back
card and sits on the out-of-lives sheet. If the owner doesn't want a mascot, swap those four `Icon` names back.
**Word meanings**: every missed or skipped word shows a short meaning on its reveal and in "The one that got
away" (`src/meanings.ts`, `MeaningLine` in `shared.tsx`; the table is a lazy chunk, ~100 KB gzipped, fetched a
few seconds into a game). It's generated from WordNet 3.0 by `scripts/build-meanings.py` (needs `pip install nltk`
and the WordNet corpus folder; see the script's docstring), with hand-written meanings in `scripts/meanings.txt`
winning over WordNet for common words whose first sense reads oddly (3–10 letter lists were reviewed once).
Re-run it after changing the answer lists. Licenses for WordNet, SCOWL and the guess list are on
`public/credits.html` (Settings → Credits).
**Word book**: every solved word is kept with the day it was first solved (`Saved.book`, `src/book.ts`); results
say "+N new words in your word book", and Profile → Word book lists them newest first with meanings, filtered by
length (`screens/WordBook.tsx`). Tapping a floor of the results tower shows that word's meaning underneath. The
book starts empty for existing players (words weren't kept before). Every "page" of the book pays coins
(10, 25, 50, 100 … 1,000, then every 500: `pagesCrossed`/`bookPrize`); the results line and the Profile card show
progress to the next prize. Ideas: collection badges, "word of the day".
**Sky Climb** (the long-session mode): an endless tower on Home (`ClimbCard`), floors 3→9 letters per tier of 7
then round again (`CLIMB_LENGTHS`, `tierOf` in `game.ts`; `Result.endless`, `goalOf` is Infinity). The top floor of
every tier always drops a chest and pays `TIER_COINS`, and power-ups refill at each new tier (`free` in Play: one
of each per tier, each buyable back once per tier); a new best pays `CLIMB_RECORD_COINS` per floor above the old
one; a toast marks each new tier and passing your best
(`best.climb`). One continue per climb like other towers; saved mid-climb in `Saved.climb`. Two badges (Cloud
Climber 14, Skyscraper 35). Challenge links carry it (`t=climb`, `Challenge.endless`): the friend climbs the same
floors with your height marked on the meter and a "You passed Sam!" toast. Leaderboards for best height want accounts.
**Streak prizes**: the daily tower streak pays at 3, 7, 14, 30, 50, 100 and 365 days (then every 100):
coins, and from 7 days a streak shield (`streakPrizeFor` in `rewards.ts`; a shield that won't fit pays its
price). The daily card shows the next milestone's prize; results show a prize line.
**Music** (`src/music.ts`): a soft procedural bed (F-major chords, bass, a kalimba melody on a pentatonic random
walk, reverb), about 10 dB under the sound effects; on by default, its own toggle in Settings, silent while
Sound is off, during ads (`withoutMusic`) and while the app is hidden. Starts on the first tap (browser rule).
iPhone audio session is "ambient": it mixes with the player's own music and respects the silent switch. If
players turn it off a lot (watch for it in analytics later), ship it off by default instead.
**Spin ladder**: after today's spin, Rewards shows the spin streak as five steps (×1 → ×2 prizes, from
`spinBonusFor`), with tomorrow's step pulsing.

Round before (polish): the daily spin has a gold rim of chasing bulbs, a pin pointer, a star hub and lights up the
winning slice (store screenshot 7 now shows it); one vector checkmark everywhere instead of the ✓ glyph; the mystery
chest can drop tower styles; a curation pass over the 6–10 letter answers; level-ups pop a gold level ring; friend
avatars (colour per name) on rivals, the challenge card and head-to-head results; the fall shows jagged cracks on
results and on the share picture; the fall screen lets the streak-save card speak alone until it's used; a Blender gold medallion behind level
numbers; a **coin jar** ("piggy bank": 5 coins per solved word saved up to 3,000, opened for $1.99 once it holds
1,000; rules in `monetize.ts` `JAR`, card in the Shop, a line on results) with its own rendered jar icon. Since
then: a 30-second **App Store preview video** of real play (`docs/preview/`, `scripts/preview.cjs`); a sunset sun
in the climb sky; a you-are-here avatar pin on the City map; new crown, trophy, medal, palette and coin-jar art;
results show many new badges three across; US spelling and copy fixes. Latest: the app icon, launch screen and
feature graphic stand on a soft contact shadow (the old cast shadow was clipped by the render frame); a challenge
card with both avatars and a VS, and a crown on the winner's results card; readable badge progress counts; a vector
play mark on ad buttons; new bulb, quill and book art; Tower City districts each washed in their own colors on the
map, with their own scenery and their own time of day when you play their levels; a share picture with a level's
stars; an accessibility pass (axe: no issues left but the deliberate no-zoom viewport).

Round before (store readiness): share today's finished tower from Home; a store-rating prompt after big wins
(native, rare; "Rate Word Tower" in Settings once `APP_STORE_ID` is set); save a fallen streak on the spot (a
shield's worth of coins, or an ad once a week) on results and on Home until midnight; event prizes evenly spaced
on the track; tidier results (short again-labels, new badges in a grid, "Share my score" for races); iPad draws
the column larger, with 13" iPad store screenshots in `docs/screenshots/ipad/`; the game's own "Remind me?" card
before the phone's one-time notification prompt; a rendered sun and moon in the play sky; soft UI blips on buttons.

Round before (graphics and store polish): every emoji in the interface replaced by a Blender-rendered icon set
(`art/`, see `art/README.md`; 84 icons, re-render with `python art/build.py`), app icon, launch screen and Play
feature graphic rendered in Blender (`art/store.py`), store screenshots with 3D props; flying coins and counters
that roll up on payouts; tab switches that cross-fade (View Transitions); settings moved into a sheet behind the
Profile gear (name, sound, vibration, reminders, hard mode, transfer, how to play, Restore purchases, privacy,
version); Restore purchases in the Shop too; a featured starter-pack card and coin packs in a row; weekly events
with their own icons and colours; a crash screen instead of a blank page; Escape closes every dialog; portrait lock
and light status bar on phones; the iOS privacy manifest.

Before that: Tower City (500 levels, stars, lives, breathers and bosses), reward ads and a between-games ad with a
test provider, purchases layer (store not connected), local analytics, native iOS/Android projects (Capacitor),
local reminders, progress transfer codes, privacy policy draft, store listing and screenshots, weekly event track,
gift-a-life links, rivals, tower styles, an accessibility pass (axe clean), and three code-review rounds with every
finding fixed. Earlier: tabs, streak shields, mystery chest, anytime towers saved mid-climb, tower challenges,
share picture, hard mode, month calendar, guess chart, welcome-back gift, first-word coaching. See `git log`.

**First game experiment.** `first_game` in `src/experiments.ts` offers Tower City level 1 or the Daily as the one-tap opening. See `docs/analytics.md` for comparing the two paths.

## Owner checklist

Everything that needs the owner's accounts (Apple / Google developer accounts, AdMob, in-app purchases, privacy
policy details, domain and app links, analytics service, repo rename) is in the launch plan, `docs/go-live.md`
(the older flat list: `docs/owner-checklist.md`).
Don't start those without the owner.

## Backlog (highest value first)

0. **Google Play Games (Android):** the same leaderboards and achievements as Game Center (IDs and art in
   `docs/game-center.md`). Needs the Play Console game project and its APP_ID before any code: the SDK crashes at
   start without it, so guard initialization on the ID being set.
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
4. **More coin sinks:** (the current Shop includes shields, tower designs and guaranteed cosmetic sets)
   keyboard skins, board backgrounds, confetti styles.
5. **Word list curation:** `scripts/answers.txt` (5 letters) is hand-picked; other lengths come from SCOWL tiers.
   One pass done (comparatives/superlatives, tech jargon, crude, grim and political words now in
   `scripts/blocked.txt`); a second pass after soft launch can use "gave up on" data per word.
6. **Accessibility:** guess results are announced, reduced motion stops loops, dialogs trap focus; still to do: a check
   with a real screen reader (VoiceOver/TalkBack).
