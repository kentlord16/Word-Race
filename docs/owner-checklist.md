# Owner checklist (archived)

> **The step-by-step launch plan is now `docs/go-live.md`.** This list stays for reference.

Archived on 16 Dec 2026 so the handoff notes stay about work that can be done without the owner. Everything below
needs the owner's accounts, money or decisions; the code for each is already in place and waiting.

## Launch checklist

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
   `src/monetize.ts`), and keep `grantProduct` in `App.tsx` as the single place rewards are granted. Implement
   `restore()` on the store too: the Restore purchases buttons (Shop, and Profile → Settings) are already wired and
   give back `remove_ads`/`starter_pack`, and `clubExpiry()` sets `clubUntil` from the subscription's expiry.
4. **Privacy policy and terms:** fill the placeholders in `public/privacy.html` and `public/terms.html`; they're served
   at `<site>/privacy.html` and `<site>/terms.html`.
5. **Store ids in `src/config.ts`:** once listed, set `APP_STORE_ID` (the digits in the App Store URL) and
   `PLAY_STORE_ID` (the Android package name). Besides the iOS rating link below, they switch on a "Better in
   the app" card on Home for phone players of the web version (where challenge links land), pointing to the
   right store and to the progress transfer.
6. **Ratings:** the app asks for a store rating after a big win (topping the daily tower, a 3-star level, a won
   challenge or a new best) for players with 10+ games on 3+ days — at most 3 times, 120 days apart. Once the App
   Store listing exists, put its Apple ID in `APP_STORE_ID` (`src/config.ts`) to show "Rate Word Tower" in Settings
   on iOS too (Android shows it already).
7. **Store listing:** `docs/store-listing.md` has the copy, keywords, rating notes and screenshot list.
8. **Links that open the app:** challenge and gift links point at the web game (`SITE_URL` in `src/config.ts`), so
   until this is done a friend who has the app collects a gifted life in their *browser's* save, not the app's.
   To have them open the installed app instead, move the site to its own domain and set up Universal Links
   (`apple-app-site-association`) and Android App Links (`assetlinks.json`) there, then handle
   `App.addListener('appUrlOpen')` in `src/native.ts` by setting `location.hash` from the URL.
9. **Optional services:** Firebase (Analytics via `addAnalyticsSink` — see `docs/analytics.md` for the events and a
   soft-launch plan — and Crashlytics), and later Auth + Firestore for
   accounts/leaderboards.

## Also waiting on the owner

- **Repo rename:** GitHub → Settings → Repository name → `Word-Tower` (the API can't do it from here). Then update
  `SITE_URL` in `src/config.ts`; GitHub redirects the old Pages address for a while, not forever.
- **Native builds:** never compiled in the cloud sessions (no Xcode or Android SDK). First builds on a Mac / Android
  Studio will likely need small fixes (signing, AdMob app ids). Phones are locked to portrait (iPad keeps every
  orientation, as Apple expects of iPad apps; the layout is a centred column drawn larger on tablets, so it works
  sideways too). Status-bar
  text is light on both platforms. If you'd rather ship iPhone-only at first, set Targeted Device Families to
  iPhone in Xcode — then skip the iPad screenshots in `docs/screenshots/ipad/`.
