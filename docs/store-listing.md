# Store listing (draft)

Copy for App Store Connect and Google Play Console. Fill the [brackets].

## Name and subtitle
- **Name:** Word Tower
- **Subtitle (App Store, 30 chars):** Climb a tower of words daily
- **Short description (Play, 80 chars):** Guess words from 3 to 9 letters and climb the tower. A new tower every day!

## Description
Build a tower, one word at a time.

Each floor is a hidden word. Guess it in six tries (seven for the longest words): tiles turn mint for the right letter in the right spot, orange for the right letter in the wrong spot. Solve it and a new floor goes up, one letter longer than the last. Miss, and the whole tower comes tumbling down.

🏗️ DAILY TOWER — Seven floors, 3 to 9 letters, the same words for everyone. Reach the top to build your streak. Missed a day? Every past tower waits on the calendar: fill in a whole month.
🏙️ TOWER CITY — 500 levels across ten districts, from Sandbox Square to Golden Summit. Earn up to three stars on every level, and clear them in a row to build a hot streak that sweeps letters off your keyboard. Every 20 stars fills a star chest.
☁️ SKY CLIMB — A tower with no top. Floor after floor, tier after tier: how high can you build before it falls?
⚡ RACE — Solve as many five-letter words as you can in 3 or 5 minutes.
🤝 CHALLENGE FRIENDS — Send a link; your friend gets the exact same words. Who climbs higher?
🎁 DAILY REWARDS — A prize wheel, missions, lucky chests, combos, and prizes for every streak milestone.
💡 POWER-UPS — Reveal a letter, sweep away wrong letters, or take an extra guess.
📖 LEARN AS YOU PLAY — Every word that gets away comes with a short meaning, and every word you solve goes in your own word book.
🏅 BADGES & LEVELS — 33 badges to earn, ranks from Rookie to Mythic, and Game Center leaderboards and achievements.
🎨 THEMES — Candy, Ocean, Neon, Gold, and a high-contrast theme for colorblind players.

No account needed. Play offline.

## Promotional text (App Store, 170 chars; change it any time without a review)
A new tower every day, 500 levels in Tower City, and Sky Climb: a tower with no top. Send friends the same words and see who climbs higher!

## What's New (version 1.0)
Welcome to Word Tower! A new daily tower every day (and every past one on the calendar), 500 Tower City levels, Sky Climb, races, friend challenges and Game Center leaderboards.
Tell us what you think: Profile → Settings → Rate Word Tower.

## Keywords (App Store, 100 chars)
word,puzzle,daily,tower,guess,letters,brain,vocabulary,streak,challenge,spelling,word game

## Category
Primary: Games → Word. Secondary: Games → Puzzle.

## Age rating
Answer the questionnaire honestly; expected 4+ / Everyone. Note: contains ads and in-app purchases. The mystery chest is bought with coins, and coins can also be bought, so treat it as a loot box: its odds are shown in the Shop next to it (App Store guideline 3.1.1; Google Play's equivalent).

## Privacy
- Privacy policy URL: https://kentlord16.github.io/Word-Race/privacy.html (update after any repo rename or a move
  to your own domain).
- Support URL (required by Apple): https://kentlord16.github.io/Word-Race/support.html — fill its contact email.
- Terms of use (EULA) URL: https://kentlord16.github.io/Word-Race/terms.html — Apple asks for it with any
  subscription: put it in the App Store description or the EULA field. The Shop shows the renewal terms and both links
  under Tower Club.
- App Store "nutrition label": Data used to track you: Device ID (AdMob, only with permission). Data linked to you: none. Data not linked to you: usage data (if analytics is connected), advertising data (AdMob).
- Google Play Data safety: similar; declare AdMob's advertising ID use.
- iOS privacy manifest: `ios/App/App/PrivacyInfo.xcprivacy` says the game's own code doesn't track or collect
  anything. The Google Mobile Ads SDK brings its own manifest; Xcode merges both into the privacy report
  (Product → Archive → Generate Privacy Report) — check that report against the label above before submitting.
  If you connect analytics that sends data off the device, add those data types to the manifest.

## Icon and graphics
Rendered in Blender by `art/store.py` (see `art/README.md`); the finished files are in `art/store/`:
- `app-icon-1024.png` — App Store icon (no transparency; iOS rounds the corners).
- `play-icon-512.png` — Google Play hi-res icon.
- `feature-graphic.png` — Google Play feature graphic, 1024 × 500.
- `splash-2732.png` — the launch screen (already copied into the iOS and Android projects).

The script also writes the app icons into the native projects (iOS AppIcon, Android adaptive and
legacy launcher icons, and the Android notification icon `ic_stat_icon`) and the web icons in `public/`.

## Screenshots
Ready to upload in `docs/screenshots/`:
- `ios/` — 1290 × 2796, the 6.9"/6.7" iPhone slot (App Store Connect scales these for smaller iPhones).
- `android/` — 1080 × 2160 phone screenshots for Google Play.
- `ipad/` — 2064 × 2752, the 13" iPad slot (needed while the iOS app also runs on iPad).

Order: daily tower, mid-climb, the fall, topped tower, a Sky Climb record, Tower City, race, rewards, word book
(9 on the App Store, which takes up to 10; Google Play's phone limit is 8, so Android leaves out rewards).
Regenerate after UI changes with `npx vite --port 5199 --strictPort` running, then
`node scripts/screenshots.cjs` (captions are in the script; add `http://localhost:5199/ ipad` to redo one slot,
and `ONLY=sky,city` in front to redo just those shots). On iPad the game draws its column larger, so it fills the screen.

## App preview video
`docs/preview/word-tower-preview.mp4`: 29.6 s of real play (the home screen, a daily tower climbed floor by floor
with lucky chests and a near miss, then the topped tower, a 7-day streak prize and the rewards), with the game's
own music as the soundtrack. 886 × 1920, 30 fps, H.264 with AAC stereo, which is the App Store's preview size for
6.5"–6.9" iPhones; upload it as the first preview there. For Google Play, upload the same file to YouTube
(unlisted is fine) and paste the link as the promo video. Re-record after UI changes with the dev server running:
`node scripts/preview.cjs` (needs ffmpeg); keep it under 30 seconds.

## In-App Events (App Store) and Promotional content (Google Play)
Both stores feature live events on the listing, in search and on the Today/Games tabs, and they're the cheapest
way to get noticed after launch. The game already runs a weekly event (Monday to Sunday, `src/events.ts`); the six
themes take turns in this order, so schedule each card for its week. Event badge: **Challenge**. Card art: a
1920 × 1080 picture (16:9) with no text over the middle; the theme's icon on the event's sky works.

| Week | Event name (30) | Short description (50) | Long description (120) |
| --- | --- | --- | --- |
| Lantern | Lantern Week | Long words score double all week | Seven letters or more? Double points on the weekly track. Light up the tower and fill the prize track. |
| Storm | Storm Week | Quick solves score double | Solve in three guesses or fewer for double points all week, and race up the prize track. |
| Candy | Candy Week | Race words score double | Every word in a 3- or 5-minute race scores double this week. How many can you solve? |
| Skyline | Skyline Week | Tower City levels score double | Every floor you clear in Tower City scores double. Push your hot streak and fill the star chest. |
| Blaze | Blaze Week | Combos score double all week | Chain solves for a combo: every combo word scores double on this week's prize track. |
| Summit | Summit Week | Daily tower floors score double | Climb the daily tower every day this week: every floor counts double toward the prize track. |

Dates: weeks start on Mondays and the cycle repeats every six weeks — Lantern 28 Dec 2026, Storm 4 Jan 2027,
Candy 11 Jan, Skyline 18 Jan, Blaze 25 Jan, Summit 1 Feb, Lantern again 8 Feb, and so on (`themeFor` in
`src/events.ts`). Apple allows up to 5 approved events shown at a time and wants them submitted about two
weeks ahead.

## In-app products (create in both stores; ids must match src/monetize.ts)
| Product id | Type | Price |
|---|---|---|
| starter_pack | Non-consumable (one-time) | $2.99 |
| remove_ads | Non-consumable | $3.99 |
| coins_small | Consumable | $0.99 |
| coins_medium | Consumable | $2.99 |
| coins_large | Consumable | $6.99 |
| coin_jar | Consumable (pays out the coins saved in the player's coin jar, 1,000–3,000) | $1.99 |
| tower_club | Auto-renewing subscription (1 month) | $2.99 |
