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
