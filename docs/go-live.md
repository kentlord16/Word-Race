# Go-live plan

Word Tower is feature-complete for 1.0 and builds for the web. What's left needs your accounts, money, a Mac, or
your decisions. This is the order to do it in, with what each step needs. File names point to where the code or
copy for that step already waits. (The older, flat list is in `docs/owner-checklist.md`; this replaces it as the
plan.)

Rough costs: Apple $99/year, Google $25 once, a domain ~$15/year, RevenueCat and Firebase free at launch scale.
Rough time: 4–6 weeks to a soft launch, mostly waiting on reviews and test periods.

## Step 1 — Accounts and the name (start today: some of these take days)

1. **Apple Developer Program** (developer.apple.com, $99/year). As a company you'll need a D-U-N-S number, which
   can take a week or more; as an individual it's quicker, and your own name shows as the seller.
2. **Google Play Console** ($25 once). New personal accounts must run a **closed test with at least 12 testers for
   14 days** before they can publish to everyone (check the current rule when you sign up). Start recruiting
   testers now: friends, family, a Discord.
3. **Check the name.** App Store names must be unique, and other "Word Tower" apps may exist. Search both stores
   and the USPTO trademark search. If it's taken, keep "Word Tower" under the icon (that's `CFBundleDisplayName`
   in `ios/App/App/Info.plist` and `appName` in `capacitor.config.ts`) and list it as, for example,
   **"Word Tower: Daily Climb"**.
4. **Pick the app id** (it can never change after release), for example `com.yourname.wordtower`. Put it in
   `capacitor.config.ts` (`appId`), the Xcode project's bundle identifier, and `android/app/build.gradle`
   (`applicationId`).
5. **A domain** (recommended), for example `wordtower.app`: it hosts the web game (where challenge links land), the
   privacy policy, terms, support page, `app-ads.txt` (AdMob needs it at the domain's root), and later the files
   that make challenge links open the installed app (`docs/app-links.md`: the app side is done). Point it at
   GitHub Pages, then set `SITE_URL` in `src/config.ts`.
6. **Banking and tax:** App Store Connect → Agreements, Tax, and Banking (paid apps agreement), and a Google
   payments profile. Without these, in-app purchases can't go live and ad money can't be paid.

## Step 2 — Build the native apps (a Mac with Xcode, and Android Studio)

The iOS and Android projects exist (Capacitor) but have never been compiled; expect small fixes the first time.

```
npm ci
npm run build && npx cap sync
npx cap open ios        # Xcode: Signing & Capabilities → your team; version 1.0, build 1
npx cap open android    # Android Studio: run on a phone; Build → Generate Signed Bundle (AAB)
```

- Android: create an upload keystore when Android Studio asks and **back it up** (losing it is painful).
  Turn on Play App Signing.
- Test on real phones: haptics, the share sheet, notifications (the "Remind me?" card), the Android back button,
  sound and music (the iPhone silent switch mutes them, as it should), the rating prompt, playing offline,
  test ads (they say "Test Ad"), Game Center (after the first game: a sign-in sheet or "Welcome back"; Profile →
  Leaderboards), and an iPad if you keep iPad support.
- The iOS app has three small plugins of its own, `ios/App/App/GameCenter.swift`, `CloudSave.swift` and
  `HomeWidget.swift` (registered in `GameBridgeViewController`, used by `CapacitorView.swift`). If the first build
  trips on them, look there.
- Capabilities come from `ios/App/App/App.entitlements`: **Game Center** and **iCloud (key-value storage)**. In
  Signing & Capabilities check both show up with no signing errors (automatic signing adds them to the App ID).
- Saves: every save is also copied to the app's own storage and, on iPhone, to iCloud (`src/backup.ts`). Test:
  play a few games, delete the app, reinstall (same Apple Account): Home offers "Welcome back! … Bring it back".
- iPhone-only at first? Set Targeted Device Families to iPhone in Xcode and skip `docs/screenshots/ipad/`.

## Step 3 — Ads, purchases, analytics

1. **AdMob** (admob.google.com): add the iOS and Android apps, and a rewarded and an interstitial unit for each.
   - Put the unit ids in `src/config.ts` and set `testing: false`; put the app ids in `ios/App/App/Info.plist`
     (`GADApplicationIdentifier`) and `android/app/src/main/AndroidManifest.xml`.
   - Privacy & messaging: create the **GDPR consent message** and the **iOS tracking (IDFA) explainer**. The app
     already shows them (after the first game, see `askAdConsent` in `src/native.ts`).
   - The app already asks AdMob for ads rated **PG** at most (`src/native.ts`); set the same under Blocking
     controls → Maximum ad content rating, to suit a 4+/Everyone game.
   - Publish `app-ads.txt` (AdMob gives you the line) at your domain's root, and list that domain as the
     developer website in both stores.
2. **In-app purchases:** create the products in both stores with the ids in `docs/store-listing.md` (they must
   match `src/monetize.ts`). Tower Club is a subscription: it needs a subscription group and a review screenshot.
   Then wire a store: RevenueCat (`@revenuecat/purchases-capacitor`) is recommended — implement `setStore(...)` in
   `src/native.ts`, including `restore()` and `clubExpiry()`; rewards are already granted in one place
   (`grantProduct` in `src/App.tsx`).
3. **Analytics and crash reports:** Firebase Analytics and Crashlytics. Plug analytics in with `addAnalyticsSink`
   (`src/monetize.ts`); every event already carries the A/B test arm. Read `docs/analytics.md` for what to watch.
4. **Privacy policy, terms, support:** fill the [brackets] in `public/privacy.html`, `public/terms.html` and
   `public/support.html` (a support email at least). The stores require a privacy policy URL and Apple a support
   URL.
5. **Store ids:** once each store gives you an id, set `APP_STORE_ID` and `PLAY_STORE_ID` in `src/config.ts`. That
   turns on "Rate Word Tower" on iPhone and the "Better in the app" card for web players.
6. **Game Center (iPhone):** the app signs players in, posts to six leaderboards and reports the 33 badges as
   achievements. Create them in App Store Connect with the IDs, text, points and images in
   `docs/game-center.md` (images in `art/store/game-center/`), and tick Game Center on the version. Game Center
   games appear in Apple's Games app, and leaderboards can become Game Center Challenges there.
7. **App links (with the domain):** `docs/app-links.md`, so challenge links open the app for friends who have it.
8. **Home Screen widget (optional for 1.0, worth it soon after):** `docs/widget.md`. The code is written; adding
   the widget target in Xcode takes a few minutes.

## Step 4 — Store listings

Everything to paste is in `docs/store-listing.md`; the art is in `art/store/`, screenshots in
`docs/screenshots/` (iPhone, iPad, Android), and the 30-second preview video in `docs/preview/`.

- **App Store Connect:** name, subtitle, promotional text, description, keywords, What's New, support and
  marketing URLs, category (Word, then Puzzle), the age rating questionnaire (expect 4+; the mystery chest counts
  as a loot box and its odds are shown in the Shop), the privacy "nutrition label" (in `store-listing.md`; check it
  against Xcode's privacy report), screenshots and the preview. Review notes: "No account needed. Tap Start
  climbing. Ads are AdMob (test ads in review builds are fine). Purchases: Shop tab."
- **Google Play Console:** short and full description, icon, feature graphic, screenshots, the YouTube link to the
  preview, content rating (IARC questionnaire), the **Data safety** form (declare AdMob's advertising ID and
  analytics), the ads declaration, app access (no login). **Target audience: 13 and over**, unless you want to
  join the Families program and its ad rules.

## Step 5 — Beta test (1–2 weeks; Play's 14-day closed test runs here)

- iPhone: TestFlight. Internal testers right away; external testers after a short beta review.
- Android: the closed test track, with your 12+ testers opted in.
- Ask testers to play a few days in a row (streaks, reminders, the daily spin) and to try a purchase with sandbox
  accounts. Watch Crashlytics: aim for 99.5%+ crash-free sessions before going wider.

## Step 6 — Soft launch (2–4 weeks)

Release in one or two smaller English-speaking countries only (Canada, Australia, New Zealand). In
`docs/analytics.md`: day-1 retention ≥ 40%, day-7 ≥ 15% is healthy for a word game; read the first-game A/B
test (`first_game` in `src/experiments.ts`: daily tower vs. an easy Tower City level first) and keep the winner;
check ad and purchase numbers and the coin economy (`NEXT_STEPS.md`, backlog item 3). Fix what the data says,
ship an update or two.

## Step 7 — Worldwide launch

- Submit with **phased release** (App Store, 7 days) and a **staged rollout** (Play, 10% → 100%).
- **Ask to be featured:** App Store Connect → Featuring nominations, about 3–4 weeks before launch day; Google
  Play's Console has a similar featuring form.
- Schedule the **In-App Events** for the weekly themes (the cards are written in `store-listing.md`).
- Marketing that suits this game: short vertical videos of a tower falling and a near-miss save (record from the
  app; the share picture is made for social), a launch post in word-game communities, and the share/challenge
  links doing the rest. A press kit is everything in `art/store/`, `docs/screenshots/` and `docs/preview/`.
- Answer reviews in both consoles, especially early ones.

## After launch

- Weekly: the events rotate by themselves; keep In-App Event cards scheduled a couple of weeks ahead.
- Monthly: a new theme or tower style (more things to spend coins on), a word-list pass using "gave up on" data,
  and an economy check.
- Next big features, in order: Google Play Games achievements and leaderboards (Game Center is done on iPhone;
  the same IDs and art carry over), accounts with cloud save and friends leaderboards (backlog item 0 in
  `NEXT_STEPS.md`), the Home Screen widget if it didn't make 1.0 (`docs/widget.md`), and real asynchronous friend
  play.
