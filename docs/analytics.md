# Analytics and soft launch

Everything the game measures goes through `track(event, props)` in `src/monetize.ts`. Today the events are only
kept on the device (the last 200, under the localStorage key `word-race-events`). Nothing is sent anywhere, which
is what the privacy policy draft says. To send them to a real service, add a sink once at startup:

```ts
// src/native.ts, inside initNative(), once Firebase is set up (@capacitor-firebase/analytics)
import { FirebaseAnalytics } from '@capacitor-firebase/analytics';
addAnalyticsSink((name, props) => void FirebaseAnalytics.logEvent({ name, params: props }));
```

If you send events off the device, update `public/privacy.html` and the store privacy labels in
`docs/store-listing.md` before release.

## Events

| Event | When | Props |
|---|---|---|
| `app_open` | The app starts | `games`, `streak`, `native` |
| `app_crash` | A screen threw and the crash screen showed | `message` (first 120 characters) |
| `review_prompt` | The store's rating card was requested after a big win (native only; the OS may not show it) | `games` |
| `streak_saved` | A fallen daily tower's streak was saved on the results screen | `via` (coins/ad), `streak` |
| `reminder_ask` | The game's own "Remind me?" card was answered (the system prompt follows a yes) | `yes` |
| `tutorial_done` | The first-word coaching finishes | — |
| `game_start` | A tower or race starts | `kind`, `daily` or `challenge`, optional `resumed` |
| `game_end` | A tower or race ends | `kind`, `daily`, `solved`, `powers` |
| `level_start` | A Tower City level starts (spends a life unless unlimited lives are running) | `level`, `streak`, `boosted` (a head start was bought) |
| `star_chest` | A star chest opened on the map | `chest`, `coins`, `unlimited_min` |
| `level_clear` / `level_fail` | A level ends | `level`, `solved`, `stars`, `powers` |
| `share` | Results shared | `screen` |
| `spin` | Daily or bonus spin claimed | `coins`, `xp`, `bonus` |
| `mission_claim` | A daily mission (or the all-done bonus) claimed | `mission` |
| `event_claim` | A weekly-event milestone claimed | `milestone`, `prize` |
| `gift_send` / `gift_collect` | A gift-a-life link shared / collected | — |
| `shop_buy` | Something bought with coins (`item` includes `unlimited_lives`, `head_start`, `shield`, `mystery`) | `item`, `coins` |
| `ad_offer` / `ad_reward` | A reward ad was offered / paid out | `placement` (`continue`, `double-coins`, `life`, `bonus-spin`) |
| `ad_interstitial` | A between-games ad was shown | — |
| `purchase_attempt` / `purchase_done` | A real-money purchase started / went through | `id` |
| `purchase_restore` | Restore purchases found the account's products | `count` |
| `past_start` | A past tower started from the calendar | `day`, `ago` (days back), `coins` (0 = today's free one) or `resumed` |
| `book_page` | The word book reached a prize page | `words` |
| `streak_prize` | A daily streak milestone paid out | `days` |
| `get_app` | The web "Better in the app" card was used | `action` (open/dismiss), `store` |
| `cloud_restore` | A fresh iPhone install found progress in iCloud | `action` (restore/fresh), `games` |

## What to watch in a soft launch

Run the soft launch in one or two smaller English-speaking markets (for example Canada, Australia or New Zealand)
for 2–4 weeks before a full release. The numbers that decide whether the game is ready:

1. **Retention**, from `app_open` per player: day 1 ≥ 40%, day 7 ≥ 15%, day 30 ≥ 6% is a healthy puzzle game.
   Treat these as internal targets until the beta gives us a baseline. Compare first opens by installation, including players who leave early.
2. **First session.** Follow `app_open` → first start → first finish → another start. Count `level_start` for City,
   then `level_clear` or `level_fail` as the finish. For a Daily use `game_start` and `game_end`. Record the chosen
   route separately from the assigned arm because players can browse. Inspect `tutorial_done` separately. A resume
   continues an existing attempt. Do not count it as a fresh game. Look at next-day returns after a first fall
   and after a first win separately. Events currently stay on the device.
3. **Tower City funnel:** `level_clear` count per level. A level where far more players fail or quit than on the
   levels around it is too hard: change its twist or lengths in `src/campaign.ts`.
4. **Daily habit:** share of players with `game_start` + `daily` each day, and the `streak` on `app_open`.
5. **Ads:** `ad_reward` ÷ `ad_offer` per placement (players finishing the ads they start), and reward ads watched
   per player per day. Interstitials per player per day should stay low (the cap is one per 5 minutes after 5 games).
6. **Purchases:** `purchase_done` ÷ players (conversion), and which product sells. The starter pack should carry
   first purchases; if it doesn't, test its price or contents.
7. **Economy:** coins earned versus spent (`shop_buy`). If most players sit on thousands of coins, prices are too
   low or there's too little to buy; if they never afford a theme, income is too low.
8. **Past towers:** `past_start` per player per day, and how many are paid (`coins` > 0). Paid catch-ups are a coin
   sink; if almost nobody pays, the free one a day is enough for most, which is fine. If new players start many
   past towers in their first week, the backlog is doing its job as extra content.

## A/B tests

`src/experiments.ts` puts each install in one arm of each experiment (hashed from its install id, so it never
changes), and every event carries the arms as properties (`exp_first_game: 'daily' | 'city'`). Compare the
numbers above per arm. Running now:

- **`first_game`** — which climb a new player can start with a single tap: today's daily tower (`daily`; 3 to 9 letters,
  one miss ends it) or Tower City level 1 (`city`; three short floors, a quick first win). Read day-1 and day-7
  retention and the first-session funnel per arm. Keep the winner by leaving only it in the list.

To try an arm on a test device, set `localStorage['word-tower-arm:first_game']` to the arm (web inspector).

## Tuning knobs

| What | Where |
|---|---|
| Coins per game, combos, chests, spin prizes | `src/rewards.ts` |
| XP curve | `src/levels.ts` |
| Level shapes, twists, stars, lives, unlimited lives, hot streak, head start, star chest | `src/campaign.ts` |
| Weekly event themes and milestones | `src/events.ts` |
| Daily missions | `src/missions.ts` |
| Ad frequency (`INTERSTITIAL`) and products | `src/monetize.ts` |
| Reminder times | `src/reminders.ts` |
