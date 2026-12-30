# Word Tower launch commerce

The game works without store access or a sponsor. Browser play stays ad-free and has no checkout. Shop previews use the same PNG renderer as sharing.
The native code has no credentials, inventory or purchase plugin installed in the default build.
Everything below applies to a separate owner-approved native release. Do not commit credentials.

## Player experience

- Everyone starts with the Daily Tower invitation. A held first level or incoming challenge retains priority.
- Shop → Special → Preview compares both looks with the current or free style on the last completed tower. Only the outline and score metadata are saved. An older save can use its completed daily. Otherwise show a sample. A purchase never changes gameplay or auto-equips a style.
- A valid guess starts the first active day. The local puzzle day controls resets. Old saves get a fresh protected day.
- Only settled Tower City wins count. On a later day, only wins 3, 6, 9 and subsequent multiples of three qualify.
  At most two breaks per day, with 15 minutes between breaks even across midnight. An expired opportunity is discarded.
- No ads on launch, play, losses, retries, races, challenges, Daily Tower, archive, Anytime, Sky Climb,
  share, or return taps. Protect unlimited lives, levels started under them, legacy Club and ad-free purchases.
- A qualifying City win settles first. Save the rewards first. The normal results screen shows the level, stars, score and coins. The action area offers Skip ad for 1.8 seconds, then a labeled, locally bundled sponsor with immediate Close ad and automatic dismissal within five seconds. The same result remains mounted. Next, Map and Share only appear after dismissal.
  A failed save, obscured score, late timer, navigation or interruption skips the break. A reserved slot remains spent if interrupted.
- Only show the City map link after a break has actually shown. No sales popups. No rewarded ads, paid coins,
  coin jar deposits or new subscriptions. Restore existing permanent unlocks without minting more coins.
- Stored pacing and ownership are local to a save. Legacy backup codes are portable. Local flags are not proof
  of payment. Store receipts and store-side entitlements are needed for reliable purchase recovery.

## Delete monetization implementation phase 1

The exact ad-free starting point is `9834886a4383bfe55a76b59b0e07c2795a646083` on `rollback/before-monetization-phase-1`. The private playtest checkpoint is version 11. Neither rollback requires clearing user data.

- For the original launch tree, apply the prepared inverse commit on `rollback/delete-monetization-implementation-phase-1` to the launch branch. If there are later changes, revert only the Phase 1 commit and check for conflicts. Never force-reset the branch.
- For an operational stop after sales, rebuild with `VITE_PHASE_ONE=off` and keep the store plugin and public keys to allow restore. Remove all sponsorship settings. Already installed offline builds require an update. A bundled sponsor expires automatically.
- Re-run verification before distributing a replacement. Keep the existing save key, coins, streak shields, City progress and legitimate owner unlocks.

## Release configuration

`VITE_PHASE_ONE` defaults to off. Unknown modes fail closed. Use `styles` to sell Firefly alone. Use `city` only with an approved sponsor, offer and audience review. No third-party ad SDK ships. The store checks non-subscription products and rejects stale, missing or failed ownership lookups for new purchases and breaks. Positive restores preserve prior purchases. Restore and checkout are mutually exclusive.

Run `npm run phase1:native -- ios` or `npm run phase1:native -- android` from the committed release branch with the mode and matching **public** SDK key supplied through the environment. This stages a separate temporary checkout of committed HEAD, installs the pinned purchase plugin, runs tests and the production build, and syncs only that platform. It never signs or submits an app. Use sandbox accounts before distribution. The regular build retains no SDK dependency.


1. The separate build installs
   [RevenueCat Purchases](https://www.revenuecat.com/docs/getting-started/installation/capacitor)
   and syncs the native target. The bridge in src/nativeStore.ts registers the native Purchases plugin.
   Do not add the discontinued AdMob plugin. Check the built manifests and declarations.
2. Set up the two non-consumables specified in [store-listing.md](store-listing.md). Match product IDs and
   entitlement IDs exactly, with one package per product in the current offering. Do not add a subscription.
   Preserve existing starter_pack and tower_club entitlements for older owners where applicable.
3. Use VITE_RC_IOS and VITE_RC_ANDROID for the platform-specific **public** SDK keys in the release environment.
   Never use a secret API key. Without native plugin, key, account lookup and localized package price, checkout
   stays unavailable. A cancelled purchase or a receipt missing its entitlement gives no new unlock.
4. Only for a reviewed direct sponsorship, set VITE_SPONSOR_NAME (32 characters maximum), VITE_SPONSOR_COPY
   (96 maximum), VITE_SPONSOR_UNTIL (ISO timestamp with time zone) and VITE_AD_REPORT_EMAIL (support inbox).
   Omit these to keep the app ad-free. The message has no network request, external CTA, sound or end card.
   Do not offer removal if there is no eligible sponsor. A missing removal price also suppresses breaks.
5. Confirm native purchase, cancellation, pending approval and restore with sandbox accounts. Check both platforms
   for localized prices, lost connectivity, backgrounding, large text, email reporting, and restored Club owners.
   Review refund and account-change handling before taking real money. The current additive local restore
   preserves old saves and does not automatically revoke prior unlocks after refunds. Resolve privacy and
   support placeholders, confirm the audience declarations and get release approval before distribution.

## Verification

Run `npm ci`, `npm test` and `npm run build`. The policy tests are in `src/cityBreaks.test.ts` and `src/phaseOne.test.ts`. With Playwright installed and Vite running at localhost port 5199, run `node scripts/phase-one-check.cjs` for disposable mobile browser sessions. The sponsor used in those checks exists only inside the test process. Keep the existing answer data and word-race save key unchanged.
