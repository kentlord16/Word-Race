// Saves that survive. In the phone apps the game's save lives in the web view's storage, which iOS
// may clear when the phone runs low on space. So every save is also copied to the app's own
// storage (Preferences: UserDefaults on iPhone, SharedPreferences on Android, both covered by the
// phone's backups and Android's Auto Backup), and on iPhone to iCloud, where a reinstall or a new
// iPhone signed in to the same Apple Account finds it.
import { Capacitor, registerPlugin } from '@capacitor/core';
import { SAVE_KEY, decodeCode, exportCode, setAfterSave, validSave } from './store';

interface CloudSavePlugin {
  put(o: { code: string }): Promise<void>;
  get(): Promise<{ code?: string; savedAt?: number }>;
}

const cloud = registerPlugin<CloudSavePlugin>('CloudSave');
const native = () => Capacitor.isNativePlatform();
const ios = () => Capacitor.getPlatform() === 'ios';

let latest = '';
let localTimer = 0;
let cloudTimer = 0;

async function writeLocal() {
  const { Preferences } = await import('@capacitor/preferences');
  await Preferences.set({ key: SAVE_KEY, value: latest });
}

async function writeCloud() {
  await cloud.put({ code: await exportCode() });
}

/** Start copying saves (phone apps only). Copies go out a moment after a change, and at once when the app goes to the background. */
export function startBackups() {
  if (!native()) return;
  setAfterSave((json) => {
    latest = json;
    clearTimeout(localTimer);
    localTimer = window.setTimeout(() => void writeLocal().catch(() => {}), 1500);
    if (ios()) {
      clearTimeout(cloudTimer);
      cloudTimer = window.setTimeout(() => void writeCloud().catch(() => {}), 15_000);
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden || !latest) return;
    clearTimeout(localTimer);
    clearTimeout(cloudTimer);
    void writeLocal().catch(() => {});
    if (ios()) void writeCloud().catch(() => {});
  });
}

/**
 * Before the game starts: if the web view's storage was emptied (iOS clearing space, or Android
 * restoring an app backup), bring the save back from the app's own storage. Returns whether it did.
 */
export async function restoreLocalSave(): Promise<boolean> {
  if (!native()) return false;
  try {
    if (localStorage.getItem(SAVE_KEY)) return false;
    const { Preferences } = await import('@capacitor/preferences');
    const { value } = await Preferences.get({ key: SAVE_KEY });
    if (!validSave(value)) return false;
    localStorage.setItem(SAVE_KEY, value);
    return true;
  } catch {
    return false;
  }
}

/** A save waiting in iCloud (iPhone and iPad), as JSON, with when it was made. */
export async function cloudSave(): Promise<{ json: string; savedAt: number } | null> {
  if (!ios()) return null;
  try {
    const { code, savedAt } = await cloud.get();
    const json = code ? await decodeCode(code) : null;
    return json ? { json, savedAt: savedAt ?? 0 } : null;
  } catch {
    return null;
  }
}

/** Replace this device's progress with the iCloud copy (the caller reloads the game). */
export function adoptCloudSave(json: string) {
  localStorage.setItem(SAVE_KEY, json);
}
