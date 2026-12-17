// Settings for the native app that differ between test and release builds.
// Until real AdMob accounts exist, these are Google's public TEST ad unit IDs:
// they always fill with sample ads and never pay out. Replace them (and the app
// IDs in android/app/src/main/AndroidManifest.xml and ios/App/App/Info.plist)
// before publishing; see NEXT_STEPS.md.
export const ADMOB = {
  testing: true,
  android: {
    rewarded: 'ca-app-pub-3940256099942544/5224354917',
    interstitial: 'ca-app-pub-3940256099942544/1033173712',
  },
  ios: {
    rewarded: 'ca-app-pub-3940256099942544/1712485313',
    interstitial: 'ca-app-pub-3940256099942544/4411468910',
  },
};

/**
 * The public web address. Links shared from the native app (challenges, gifts)
 * point here, since the app's own address (capacitor://localhost) means nothing
 * to a friend. Change it if the game moves to its own domain.
 */
export const SITE_URL = 'https://kentlord16.github.io/Word-Race/';

/**
 * The app's Apple ID from App Store Connect (the digits in apps.apple.com/app/id…),
 * for the "Rate Word Tower" link in Settings. Until it's set, iOS hides that link;
 * Android finds the Play listing by itself.
 */
export const APP_STORE_ID = '';

/**
 * The Android package name once the game is live on Google Play (the applicationId, e.g. app.wordtower).
 * With it (and APP_STORE_ID for iPhones), players on the web version see a "Get the app" card on Home.
 */
export const PLAY_STORE_ID = '';
