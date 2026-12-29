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
   privacy policy, terms, support page, and later the files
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
  sponsor-free play when offline or unconfigured, Game Center (after the first game, check Profile →
  Leaderboards), and an iPad if you keep iPad support.
- The iOS app has three small plugins of its own, `ios/App/App/GameCenter.swift`, `CloudSave.swift` and
  `HomeWidget.swift` (registered in `GameBridgeViewController`, used by `CapacitorView.swift`). If the first build
  trips on them, look there.
- Capabilities come from `ios/App/App/App.entitlements`: **Game Center** and **iCloud (key-value storage)**. In
  Signing & Capabilities check both show up with no signing errors (automatic signing adds them to the App ID).
- Saves: every save is also copied to the app's own storage and, on iPhone, to iCloud (`src/backup.ts`). Test:
  play a few games, delete the app, reinstall (same Apple Account): Home offers "Welcome back! … Bring it back".
- iPhone-only at first? Set Targeted Device Families to iPhone in Xcode and skip `docs/screenshots/ipad/`.

## Step 3 — Optional purchases and sponsorship

1. Follow [the launch policy](launch-commerce.md). The web game has no checkout or ads.
2. Only offer Firefly and Remove Ads Forever through the native storefront with localized prices.
3. Keep the same experience for everyone. No experiments or third-party ad network are required.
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
`docs/screenshots/` (iPhone, iPad, Android), and a newly recorded preview if available. The video in `docs/preview/` shows earlier gameplay.

- **App Store Connect** needs the name, subtitle, promotional text, description, keywords, support and
  marketing URLs, categories, age questionnaire, privacy disclosures and screenshots. Verify the final build against
  Xcode's privacy report. The first release omits What’s New. Check the current review notes on a physical device.
- **Google Play Console:** short and full description, icon, feature graphic, screenshots, an optional link to an updated preview, content rating (IARC questionnaire), the **Data safety** form (declare AdMob's advertising ID and
  analytics), the ads declaration, app access (no login). **Target audience: 13 and over**, unless you want to
  join the Families program and its ad rules.

## Step 5 — Beta test (1–2 weeks; Play's 14-day closed test runs here)

- iPhone: TestFlight. Internal testers right away; external testers after a short beta review.
- Android: the closed test track, with your 12+ testers opted in.
- Ask testers to play a few days in a row (streaks, reminders, the daily spin) and to try a purchase with sandbox
  accounts. Watch Crashlytics: aim for 99.5%+ crash-free sessions before going wider.

## Step 6 — Soft launch (2–4 weeks)

Use one set of rules for everyone. Review feedback on interruptions, replay, daily returns,
store errors and missing purchases. Leave sponsor inventory empty whenever the quality
or availability requirements in the launch policy cannot be met.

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
