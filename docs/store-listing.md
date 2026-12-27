# Store listing (draft)

Copy for App Store Connect and Google Play Console. Fill the [brackets].

## Name and subtitle

**Word Tower**

*App Store subtitle*
Seven floors. A daily puzzle.

*Google Play short description*
Guess one word per floor. Climb from three letters to nine and beat yesterday.

## Description

The first word has three letters. The last has nine. How high can you build before the tower falls?

Guess the hidden word on each floor. A line under a letter means it belongs right there. A dot means it fits somewhere else. You have six guesses, with a seventh for the longest words. Tap a letter to fix it before you guess. With an empty row, tap a previous guess to try a one-letter change. Only races have a clock.

**Climb together.** Everyone gets the same Daily tower. Swap named score links to compare on your daily friends board. Or send an Anytime challenge with the same words you played.

**Go one floor higher.** Clear three floors today and see if you can clear four tomorrow. If you run out of guesses, see the word you missed and what it means. Unscramble missed words in Word Rescue, then try a fresh tower as often as you like.

**Find your favorite way to play.**

- Earn stars across 500 levels in Tower City. Resume a saved climb without spending another life.
- See how far you can go in Sky Climb, a tower with no top.
- Sprint through five-letter words in three or five minutes. Chase the pace car or your best run and watch the finish again. Track daily race scores and monthly bests in your profile.
- Pass the phone to race a friend. Take turns on the same words and watch the finish together.
- Replay a friend’s race from a timed challenge link. See who was ahead at each solve.
- Send a challenge or share both daily results in one picture without giving away the answers.
- Earn 25 coins once a day by solving three different words in three guesses or fewer each. Finish your rounds and save the power-ups for other words.
- Collect coins in the Daily Rally. Earn seven stamps to unlock a new tower style. Your progress carries over if you miss a day.
- Revisit a Daily you missed on the calendar.

Stuck on a floor? Reveal a letter, sweep away wrong letters or take an extra guess. Your solo rounds fill your word book. Rescue a missed word and come back later to see if you remember it.

Play offline. No account needed.

## Promotional text

How high can you climb from a three-letter start? Take on today's seven floors, then send a friend a fresh tower and see who gets further.

## Release notes for a later update

Omit this field on the initial App Store release. For a later update, describe only the changes from the version players have.

## English listing drafts

Keep the name and subtitle above for each locale. Use the shared description above, with “favourite” for the UK, Australia and Canada. These are keyword ideas to test. No search-volume data has been collected.

| Locale | Keyword field |
| --- | --- |
| English (US) | guess,letter,brain,vocabulary,spelling,streak,challenge,climb,race,logic,friend,practice,offline |
| English (UK) | spelling,letter,guess,brain,teaser,vocabulary,logic,challenge,streak,climb,race,offline,practice |
| English (Australia) | brain,teaser,guess,letter,spelling,challenge,climb,streak,race,friend,offline,vocabulary,logic |
| English (Canada) | vocabulary,guess,letter,spelling,brain,climb,logic,streak,friend,race,challenge,offline,practice |

## Category
Primary: Games → Word. Secondary: Games → Puzzle.

## Age rating
Complete each store’s questionnaire against the shipping build. Check ads, purchases, sharing and any competition features enabled for release. Ratings can vary by region. The Shop offers fixed cosmetic sets with visible prices. Surprise chests are earned during play. Revisit these answers if the economy changes.

## Privacy

The daily friends board is a local collection of scores from named links. The player can accept a challenge or paste a score after finishing. The static web and phone builds keep race data on the device by default. The optional online edition is enabled only with `VITE_COMPETITION=true` and the same-origin race service. Keep matchmaking out of store copy until that edition ships. Before enabling it in a phone build, review the Apple privacy manifest, App Privacy and Google Play Data safety forms. Include optional game activity (puzzle IDs, score, guess count and solve times) and an installation identifier for matching, deduplication and standings. Review linkage and sharing based on the final setup. The race service does not send those records to ad networks. The latest posted sprint is eligible for seven days and a Daily for up to three days. Cleanup runs in batches on requests.

The ad and store labels below are planning notes for configured phone builds. Verify them against the shipped SDKs and actual data flows.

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
Review the drafts in `docs/screenshots/` before uploading.
- `ios/` — 1290 × 2796, the 6.9"/6.7" iPhone slot (App Store Connect scales these for smaller iPhones).
- `android/` — 1080 × 2160 phone screenshots for Google Play.
- `ipad/` — 2064 × 2752, the 13" iPad slot (needed while the iOS app also runs on iPad).

Lead with the real board (2-climb), the live chase (7-race), then the finished tower (4-top).
Test the combined daily share graphic in the third slot. It lives in `alternates/10-pair.jpg` on iPhone and iPad, and `alternates/8-pair.jpg` on Android. Use `ONLY=pair` to regenerate it. The sample profile plays against a clearly identified pace car. The Race board screenshot uses a staged best run.

Follow with the first invitation, retry target, City map, word book, Rewards and Pass & play. Android alternates can each replace one of the eight main shots. The December gallery uses the illustrated skyline and circuit. Player names and scores are examples from test saves.
Regenerate after UI changes with `npx vite --port 5199 --strictPort` running, then
`node scripts/screenshots.cjs` (captions are in the script; add `http://localhost:5199/ ipad` to redo one slot,
and `ONLY=sky,city` in front to redo just those shots). On iPad the game draws its column larger, so it fills the screen.

## App preview video
`docs/preview/word-tower-preview.mp4`: 29.9 s of earlier gameplay (the previous home screen, a daily tower climbed floor by floor
with lucky chests and a near miss, then the topped tower, a 7-day streak prize and the rewards), with the game's
own music as the soundtrack. 886 × 1920, 30 fps, H.264 with AAC stereo, which is the size used by this project for the iPhone preview. Hold this older video until an updated recording passes device review. With the dev server running, use
`node scripts/preview.cjs` (needs ffmpeg); keep it under 30 seconds.

## In-App Events (App Store) and Promotional content (Google Play)
Treat these as concepts. Before scheduling, build and test the event deep link for a cold launch and a warm resume, and check the current [Apple event guidance](https://developer.apple.com/app-store/in-app-events/). The game already runs weekly themes from Monday to Sunday. Check that each promoted challenge matches the actual bonus in that build.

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
`src/events.ts`).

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
