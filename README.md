# 🏗️ Word Tower

**Play it:** https://kentlord16.github.io/Word-Race/ (the repository and link keep their original name)

Two word-guessing games, built for speed and bragging rights.

The `astra-work` playtest includes resumable City levels, editable opening guesses, Race checkpoints, a monthly race calendar and follow-up word practice. See the [playtest notes](docs/return-play.md) for the release plan. The public link above follows `main`.

## Tower City (the level map)

500 levels on a winding map that climbs upward through ten districts (Sandbox Square, Brick Lane, Glass Heights, Neon Row…). Each level is a fixed tower with the same words for everyone; the first 40 teach (3 floors growing to 6), later ones vary in shape (4–6 floors, up to 7 after level 75; up, down or zig-zag) and the longest word grows with the city (8 letters until level 75, then 9). Every fifth level is a short breather and every 25th is a boss: the full 3-to-9 climb. Twists come more often as you go, never on bosses or breathers: ⏳ Tight (5 guesses), 💪 No power-ups, 🧠 Hard.

- **Stars:** 3★ for averaging 3.5 guesses a floor or fewer, 2★ for 4.5 or fewer, 1★ otherwise; power-ups cost a star. Coins pay out for a first clear and for each new star.
- **Lives:** 5, one spent to start a level and refunded when you clear it; they refill one every 20 minutes, or all at once for 🪙120.

## Modes

- **🏗️ Daily tower** (the main event): climb 7 floors, one word each, from 3 letters up to 9. No clock — come back whenever you like; progress saves after every guess. Miss a word and the tower falls. Same words for everyone each day.
- **🔥 Streaks:** reach the top on consecutive days to build a streak. The home screen shows your streak, your last 7 days and when the next tower goes up.
- **⚡ Daily race:** one 3-minute race a day, five-letter words, same for everyone.
- **🏗️ Anytime tower:** the same 7-floor climb with fresh words, as often as you like, no clock. It doesn't affect your streak. Finish one and challenge a friend to the exact same words.
- **⚡ Race:** five-letter words in 3 or 5 minutes, with a best score for each. Missed or skipped words are replaced by a fresh word.

## Power-ups

One of each per game (so three for the whole daily climb):

- 💡 **Letter** — shows one letter you haven't found, in its spot
- 🧹 **Sweep** — greys out five common letters that aren't in the word
- ➕ **Extra** — one more guess on the current word

## Badges

25 achievements in six groups — Daily (top out, flawless, 3/7/14/30-day streaks, daily race regular, daily double), Tower (ten-letter word, sky high, level two), Race (speed demon: a solve under 10 s; sprinter: 3 solves in the first 30 s; fast lane; marathoner), Head to head (win 1/10/25 challenges, share a result), Skill (hole in one, clutch) and Milestones (100/500/1,000 words). Locked badges show progress; new ones pop up on the results screen. The daily card names your next streak target and the date you'd reach it.

## Profile

Level and XP, lifetime stats, a month calendar of daily towers (✓ top, floors reached, 🛡️ shielded), a guesses-per-solve chart, settings (hard mode, sound) and all badges. Coming back after three or more days away brings a 🎁 welcome-back gift of 🪙100.

## Hard mode

A switch in Profile: letters already revealed must be used (right-spot letters stay put, wrong-spot letters must appear). Words solved in hard mode earn +25% XP, and a HARD tag shows during play.

## Levels

Every solved word earns XP: 10 per letter, plus 5 for each guess you had to spare. Bonuses: +100 for reaching the top of the daily tower, +50 for doing it flawlessly, +50 for winning a challenge. Levels take a little more XP each time and come with ranks, Rookie through Mythic. The home screen shows your level; the Profile screen adds lifetime stats and all badges. Results show the XP earned, celebrate a level-up, and point at the badge you're closest to.

## Shop

Coins buy tile themes that recolor the board and keyboard: Candy, Ocean, Neon and Gold, plus a free High contrast theme (blue and orange) that's easier for colorblind players. Tower styles (Red brick, Sunset, Glass, Gold) rebuild your results tower and share picture in new colors. Tap the coin balance on the home screen to open it. A 🎁 Mystery chest (🪙150) opens to coins (up to 400), a streak shield, or a theme you don't own yet.

## Streak shields

Buy a 🛡️ shield in the shop (🪙300, hold up to 2). It's used automatically to save your daily streak when the tower falls or you miss a day; a shielded day keeps the streak alive without adding to it.

## Rivals

Every named challenge you answer adds that friend to **Rivals** on your profile, with your win–loss record; the challenge card shows it too ("Your record vs Sam: 2–1 👑"). Kept on the phone, most recent 30.

## Gift a life

Tower City has a **💌 Send a friend a life** button. It shares a link; whoever opens it collects a life (or coins if their lives are full). One gift collected per day, links last three days, and the first gift sent each day pays the sender 10 coins. Links from the native app point at the public site (`SITE_URL` in `src/config.ts`).

## Weekly event

A free points track that runs Monday to Sunday. Every solved letter scores a point, and each week has a theme that doubles one kind of word (long words, quick solves, races, Tower City levels, combos, the daily tower). Six milestones pay coins, lives and a streak shield; a prize that wouldn't fit (lives or shields already full) pays its shop price in coins instead.

## Daily missions

Three small goals a day, the same for everyone (solve N words, hit a ×3 combo, open a chest, climb 6 floors…). Progress fills as you play; finished missions are claimed for coins from the home or results screen, and clearing all three pays a 🎁 +100 bonus.

## Coins, combos, chests and the daily spin

- **Coins:** every solved word pays a coin per letter, plus bonuses for topping the tower, a flawless climb, challenge wins, each level reached and each new badge. Spend them to buy back a used power-up once per game (🪙60).
- **🔥 Combo:** solve words back to back and coins are multiplied: ×1.5 at 2 in a row, ×2 at 4, ×3 at 6, ×4 at 8 (XP gets half the boost). A miss resets it.
- **🎁 Lucky chests:** any solve may drop a chest — common, rare, epic or a rare 500-coin jackpot. A first-guess solve always drops one.
- **🎡 Daily spin:** a free prize wheel once a day for coins or XP. Spinning on consecutive days multiplies the prize, up to ×2.
- **Near misses:** a word missed by one letter says so.
- **⭐ Bonus floor:** one floor of each day's tower is marked with a star; solving it always drops a lucky chest.
- **Frenzy:** the last 30 seconds of a race pay double coins.
- **Race track:** a race shows your car moving toward a 🏁 at your personal best (or your friend's score in a challenge), with a cheer when you pass it. Tower challenges mark your friend's floor on the meter.

When a word beats you, the tower falls: your floors, stacked with their words and the missed word cracked on top, get knocked and tumble into a heap before the word is revealed. The sky behind a tower changes as you climb: day at the bottom, sunset halfway, stars near the top. The results tower is drawn as a building, with a roof — and a flag when you reach the top.

## Ads, purchases and analytics

Everything goes through `src/monetize.ts`, so the game never knows the provider. On the web build ads are clearly labelled **test ads** and purchases say they open in the store apps; the native app swaps in AdMob and store billing (see `NEXT_STEPS.md`).

- **Rewarded ads (always optional):** keep climbing after a fall (levels and anytime towers, once per climb; the forgiven word costs a star), double a game's coins, a bonus daily spin, a life when you're out.
- **Between-game ads:** only after quick play (never the dailies or levels), not in a player's first 5 games, at most one every 5 minutes, and never for players who removed ads or are in the Tower Club.
- **Premium (real money):** Starter pack, Remove ads, three coin packs, and the Tower Club subscription (no ads, a monthly shield and 500 coins, a daily bonus spin). The mystery chest shows its odds.
- **Analytics:** game, level, ad, purchase, spin, mission, share and shop events, kept locally (last 200) until an analytics service is connected.

## Playing friends

- **Challenge links:** after an anytime tower or a race, "Challenge a friend" opens the share sheet or copies a link. Your friend gets the same words (and, for a race, the same clock) and sees who won. Ties go to whoever needed fewer guesses.
- **Share picture:** on phones that can share files, sharing attaches a picture of your result: the tower as colored bricks with blank windows (no letters, so friends aren't spoiled), or a race's row of squares.
- **Brag text:** a race shares one square per word (🟩 solved, ⬛ missed); a tower shares the tower itself, a row of bricks per floor.
- Daily games use the same words for everyone that day, so friends can compare without a link.

## Feel

Letters you've placed correctly show as faint hints in the row you're typing. Six guesses a word (seven for 9- and 10-letter words, whose seventh row rises up from below with a jolt); a missed word is always revealed and listed on the results. 3-2-1-GO start, praise for fast solves, a spark burst and a chime that climbs in pitch with every floor, a stacking-tower finale, "Flawless climb" for reaching the top without power-ups. A pause button in every game: timed games stop the clock and hide the board (and pause themselves if you switch apps), with options to resume, end early and see results, or quit; the daily tower can be saved and left, or given up (with a confirmation, revealing the word).

No account, no server: scores, totals, your name and today's tower stay on the device.

## Run it

```bash
npm install
npm run dev      # http://localhost:5173
npm test
npm run build    # static site in dist/ — host it anywhere
```

Every push to `main` publishes the game to GitHub Pages (`.github/workflows/pages.yml`). Challenge links point at wherever the game is being served.

## Code map

```
src/game.ts        rules: scoring a guess, tower lengths, seeded word order, scores, challenge links (tested)
src/Play.tsx       a game in progress: clock or hearts, board, keyboard
src/App.tsx        screen routing, end-of-game bookkeeping (XP, coins, badges, missions, streaks)
src/screens/       one file per screen: Home, Rewards, Profile, Shop, Results; shared.tsx for common pieces
src/shareCard.ts   the picture attached when sharing
src/store.ts       what's saved on the device
src/badges.ts      achievements: definitions, the stats behind them, streak targets (tested)
src/monetize.ts    ads, purchases and analytics behind small interfaces (tested)
src/campaign.ts    Tower City: level generation, stars, lives (tested)
src/levels.ts      XP and levels (tested)
src/rewards.ts     coins, combos, lucky chests, the daily spin (tested)
src/missions.ts    daily missions (tested)
src/events.ts      weekly event track (tested)
src/gifts.ts       gift-a-life links (tested)
src/rivals.ts      win-loss record per friend (tested)
src/towerStyles.ts tower colour sets sold in the shop
src/themes.ts      tile themes sold in the shop
src/dictionary.ts  fetches the guess dictionary one word length at a time
src/sound.ts       synthesized sound effects
src/words/         generated word lists
scripts/answers.txt   five-letter answers, hand-picked
scripts/blocked.txt   words never used as answers
```

After editing either list, run `npm run words`. Other answer lengths come from the most common tiers of SCOWL (`wordlist-english`), minus plurals and blocked words. Guesses are checked against a general English dictionary (`an-array-of-english-words`), split by length so each is only downloaded when a game first needs it.

## Good to know

- Scores in a challenge link are on the honour system — there is no server checking them.
- The daily tower and streak live on one device; clearing browser data clears them.
- Live head-to-head races, friend lists and leaderboards would need accounts and a backend; the link-based challenge is the no-backend version of "play your contacts".
