// Everything that only exists inside the iOS/Android app. On the web none of
// this loads; each piece is imported on demand so the web bundle stays small.
import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core';
import { ADMOB, APP_STORE_ID, SITE_URL } from './config';
import { setAdProvider } from './monetize';
import type { Reminder } from './reminders';
import { setBuzzImpl } from './sound';

export const isNative = () => Capacitor.isNativePlatform();

/** Where shared links point: this page on the web, or the public site from the app. */
export const shareBase = () => (isNative() ? SITE_URL : `${location.origin}${location.pathname}`);

/** Set up native services. Safe to call on the web (does nothing). */
export async function initNative() {
  if (!isNative()) return;
  // Light status-bar text over the dark purple (iOS reads its launch style from Info.plist).
  void SystemBars.setStyle({ style: SystemBarsStyle.Dark }).catch(() => {});
  await Promise.all([initAds(), initHaptics(), initBackButton(), initAppLinks()]).catch(() => {});
}

/**
 * The part of an opened link the game reads (challenges and gifts live in the hash), if the link
 * is one of ours: the game's site (SITE_URL, or any page under it) or the app's own scheme.
 */
export function linkHash(url: string, site = SITE_URL): string | null {
  try {
    const u = new URL(url);
    const home = new URL(site);
    const ours = u.protocol === 'wordtower:' || (u.host === home.host && u.pathname.startsWith(home.pathname.replace(/[^/]*$/, '')));
    return ours && u.hash.length > 1 ? u.hash : null;
  } catch {
    return null;
  }
}

async function initAppLinks() {
  const { App } = await import('@capacitor/app');
  // A challenge or gift link that opens the app (Universal Links / App Links, once the site has its own
  // domain: see docs/app-links.md) lands in the hash, where the game already looks for one.
  const open = (url: string | undefined) => {
    const hash = url && linkHash(url);
    if (hash && hash !== location.hash) location.hash = hash;
  };
  await App.addListener('appUrlOpen', ({ url }) => open(url));
  open((await App.getLaunchUrl())?.url);
}

let consent: Promise<void> | null = null;

/**
 * Privacy first: Google's consent form where the law requires it, then Apple's tracking prompt.
 * Asked once, at a calm moment (back home after the first game) or just before the first ad,
 * never over the first screen. Ads still show (non-personalized) if either is declined.
 */
export function askAdConsent(): Promise<void> {
  if (!isNative()) return Promise.resolve();
  consent ??= (async () => {
    const { AdMob } = await import('@capacitor-community/admob');
    try {
      const info = await AdMob.requestConsentInfo();
      if (info.isConsentFormAvailable && info.status === 'REQUIRED') await AdMob.showConsentForm();
    } catch {
      // Consent service unavailable: carry on with defaults.
    }
    if (Capacitor.getPlatform() === 'ios') {
      try {
        const { status } = await AdMob.trackingAuthorizationStatus();
        if (status === 'notDetermined') await AdMob.requestTrackingAuthorization();
      } catch {
        // ignore
      }
    }
  })();
  return consent;
}

async function initAds() {
  const { AdMob, MaxAdContentRating, RewardAdPluginEvents, InterstitialAdPluginEvents } = await import('@capacitor-community/admob');
  // Ads fit a game rated 4+ / Everyone: nothing past PG.
  await AdMob.initialize({ initializeForTesting: ADMOB.testing, maxAdContentRating: MaxAdContentRating.ParentalGuidance });
  const ids = Capacitor.getPlatform() === 'ios' ? ADMOB.ios : ADMOB.android;

  setAdProvider({
    async rewarded() {
      await askAdConsent();
      await AdMob.prepareRewardVideoAd({ adId: ids.rewarded, isTesting: ADMOB.testing });
      // Granted only when the SDK says the reward was earned, not just on close.
      return new Promise<boolean>((resolve) => {
        let earned = false;
        let settled = false;
        const subs = [
          AdMob.addListener(RewardAdPluginEvents.Rewarded, () => (earned = true)),
          AdMob.addListener(RewardAdPluginEvents.Dismissed, () => finish()),
          AdMob.addListener(RewardAdPluginEvents.FailedToShow, () => finish()),
        ];
        // Dismissed and FailedToShow can both fire (and the show call can fail too): settle once.
        const finish = () => {
          if (settled) return;
          settled = true;
          subs.forEach((s) => s.then((h) => h.remove()));
          resolve(earned);
        };
        AdMob.showRewardVideoAd().catch(() => finish());
      });
    },
    async interstitial() {
      await askAdConsent();
      await AdMob.prepareInterstitial({ adId: ids.interstitial, isTesting: ADMOB.testing });
      await new Promise<void>((resolve) => {
        const subs = [
          AdMob.addListener(InterstitialAdPluginEvents.Dismissed, () => done()),
          AdMob.addListener(InterstitialAdPluginEvents.FailedToShow, () => done()),
        ];
        const done = () => {
          subs.forEach((s) => s.then((h) => h.remove()));
          resolve();
        };
        AdMob.showInterstitial().catch(() => done());
      });
    },
  });
}

async function initHaptics() {
  const { Haptics, ImpactStyle } = await import('@capacitor/haptics');
  // The web vibrate call does nothing on iOS; use the phone's haptics instead.
  setBuzzImpl((pattern) => {
    const strong = Array.isArray(pattern) ? pattern.length > 3 : pattern > 40;
    void Haptics.impact({ style: strong ? ImpactStyle.Heavy : pattern === 4 ? ImpactStyle.Light : ImpactStyle.Medium });
  });
}

async function initBackButton() {
  const { App } = await import('@capacitor/app');
  // Android's back button: close an open dialog, or pause a game in progress
  // (both answer Escape), then leave a screen like the browser's back would, and
  // close the app from the home screen.
  await App.addListener('backButton', ({ canGoBack }) => {
    if (document.querySelector('[aria-modal="true"], main.play')) {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    } else if (canGoBack) history.back();
    else void App.exitApp();
  });
}

/** The OS share sheet needs a local file URL, not a webview blob URL. */
async function pictureFile(image: Blob) {
  const { Filesystem, Directory } = await import('@capacitor/filesystem');
  const data = await new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1]);
    r.onerror = r.onabort = reject;
    r.readAsDataURL(image);
  });
  const saved = await Filesystem.writeFile({ path: 'word-tower-share.png', data, directory: Directory.Cache });
  return saved.uri;
}

/** File-only handoff for Save Image / Save to Files, without asking for photo-library access. */
export async function nativeSaveImage(image: Blob): Promise<ShareOutcome> {
  try {
    const { Share } = await import('@capacitor/share');
    await Share.share({ files: [await pictureFile(image)], dialogTitle: 'Save image' });
    return 'shared';
  } catch (error) {
    return shareCancelled(error) ? 'cancelled' : 'failed';
  }
}

/** Share text, a link and (if given) a picture through the phone's share sheet. */
export async function nativeShare(opts: { title: string; text: string; url: string; image?: Blob | null }): Promise<boolean> {
  if (!isNative()) return false;
  const { Share } = await import('@capacitor/share');
  let files: string[] | undefined;
  if (opts.image) {
    try {
      files = [await pictureFile(opts.image)];
    } catch {
      files = undefined;
    }
  }
  await Share.share({ title: opts.title, text: opts.text, url: opts.url, files, dialogTitle: opts.title });
  return true;
}

/** Ask the store for its rating card (the OS decides whether it actually shows). */
export async function requestReview(): Promise<boolean> {
  if (!isNative()) return false;
  try {
    const { AppReview } = await import('@capawesome/capacitor-app-review');
    await AppReview.requestReview();
    return true;
  } catch {
    return false;
  }
}

/** Whether there's a store page to send players to for a rating. */
export const canRate = () => isNative() && (Capacitor.getPlatform() === 'android' || APP_STORE_ID !== '');

/** Open the app's store page to leave a rating. */
export async function openStorePage() {
  if (!canRate()) return;
  try {
    const { AppReview } = await import('@capawesome/capacitor-app-review');
    await AppReview.openAppStore(Capacitor.getPlatform() === 'ios' ? { appId: APP_STORE_ID } : {});
  } catch {
    // No store app (an emulator, say): nothing to open.
  }
}

export type NotifPermission = 'granted' | 'denied' | 'prompt' | 'unavailable';

/** Whether reminder notifications may be shown ('prompt': not asked yet). */
export async function notificationPermission(): Promise<NotifPermission> {
  if (!isNative()) return 'unavailable';
  try {
    const { LocalNotifications } = await import('@capacitor/local-notifications');
    const { display } = await LocalNotifications.checkPermissions();
    return display === 'granted' ? 'granted' : display === 'denied' ? 'denied' : 'prompt';
  } catch {
    return 'unavailable';
  }
}

/** Show the system's notification prompt (only ever after the player said yes in the game's own card). */
export async function askNotificationPermission(): Promise<NotifPermission> {
  if (!isNative()) return 'unavailable';
  try {
    const { LocalNotifications } = await import('@capacitor/local-notifications');
    const { display } = await LocalNotifications.requestPermissions();
    return display === 'granted' ? 'granted' : display === 'denied' ? 'denied' : 'prompt';
  } catch {
    return 'unavailable';
  }
}

/** Replace the scheduled reminders with these (never asks for permission itself). */
export async function scheduleReminders(reminders: Reminder[], enabled: boolean) {
  if (!isNative()) return;
  const { LocalNotifications } = await import('@capacitor/local-notifications');
  try {
    const pending = await LocalNotifications.getPending();
    if (pending.notifications.length) await LocalNotifications.cancel({ notifications: pending.notifications.map((n) => ({ id: n.id })) });
    if (!enabled) return;
    const { display } = await LocalNotifications.checkPermissions();
    if (display !== 'granted') return;
    const now = Date.now();
    await LocalNotifications.schedule({
      notifications: reminders
        .filter((r) => r.at > now)
        .map((r) => ({ id: r.id, title: r.title, body: r.body, schedule: { at: new Date(r.at), allowWhileIdle: true } })),
    });
  } catch {
    // Notifications are a nice-to-have; never let them break the game.
  }
}

export type ShareOutcome = 'shared' | 'copied' | 'cancelled' | 'failed';

function shareCancelled(error: unknown): boolean {
  const e = error as { name?: string; message?: string } | null;
  return e?.name === 'AbortError' || /cancel/i.test(e?.message ?? String(error));
}

export async function copyText(text: string): Promise<ShareOutcome> {
  try {
    await navigator.clipboard.writeText(text);
    return 'copied';
  } catch {
    return 'failed';
  }
}

/** Share a link (and a picture, where the device takes files) however the device can: the share sheet, else the clipboard. */
export async function shareLink(opts: {
  title: string;
  text: string;
  url: string;
  image?: Blob | null;
  fileName?: string;
}): Promise<ShareOutcome> {
  try {
    if (isNative()) {
      await nativeShare(opts);
      return 'shared';
    }
    if (navigator.share) {
      if (opts.image && navigator.canShare) {
        try {
          const file = new File([opts.image], opts.fileName ?? 'word-tower.png', { type: 'image/png' });
          const data = { title: opts.title, text: `${opts.text}\n${opts.url}`, files: [file] };
          if (navigator.canShare(data)) {
            await navigator.share(data);
            return 'shared';
          }
        } catch (e) {
          // Some browsers refuse files; fall through to plain text.
          if (shareCancelled(e)) return 'cancelled';
        }
      }
      await navigator.share({ title: opts.title, text: opts.text, url: opts.url });
      return 'shared';
    }
    return copyText(`${opts.text}\n${opts.url}`);
  } catch (e) {
    // The share sheet was closed (web: AbortError; native: a "canceled" error).
    return shareCancelled(e) ? 'cancelled' : 'failed';
  }
}
