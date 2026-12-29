# Word Tower launch commerce

The game works without store access or a sponsor. The browser offers sample previews only.
The native code has no credentials, inventory or purchase plugin installed in the default build.
Everything below applies to a separate owner-approved native release. Do not commit credentials.

## Player experience

- Everyone starts with the Daily Tower invitation. A held first level or incoming challenge retains priority.
- Shop → Special displays both styles with sample words. A purchase never changes gameplay or auto-equips a style.
- A valid guess starts the first active day. The local puzzle day controls resets. Old saves get a fresh protected day.
- Only settled Tower City wins count. On a later day, only wins 3, 6, 9 and subsequent multiples of three qualify.
  At most two breaks per day, with 15 minutes between breaks even across midnight. An expired opportunity is discarded.
- No ads on launch, play, losses, retries, races, challenges, Daily Tower, archive, Anytime, Sky Climb,
  share, or return taps. Protect unlimited lives, levels started under them, legacy Club and ad-free purchases.
- A qualifying City win settles first. Show level, stars and earned coins for 1.5 seconds, then a locally bundled
  text sponsor with immediate Close and automatic dismissal within five seconds. Full results follow.
  A delayed or backgrounded transition is skipped. A reserved slot remains spent if interrupted.
- Only show the City map link after a break has actually shown. No sales popups. No rewarded ads, paid coins,
  coin jar deposits or new subscriptions. Restore existing permanent unlocks without minting more coins.
- Stored pacing and ownership are local to a save. Legacy backup codes are portable. Local flags are not proof
  of payment. Store receipts and store-side entitlements are needed for reliable purchase recovery.

## Release configuration

1. In the native release project, install a Capacitor-compatible version of
   [RevenueCat Purchases](https://www.revenuecat.com/docs/getting-started/installation/capacitor)
   and run the project's cap:sync script. The bridge in src/nativeStore.ts registers the native Purchases plugin.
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

Run npm ci, npm test and npm run build with the project toolchain. The new policy checks are in
src/cityBreaks.test.ts. Keep the existing answer data and word-race save key unchanged.
