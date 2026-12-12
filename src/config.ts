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
