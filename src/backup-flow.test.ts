import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { adoptCloudSave, restoreLocalSave, startBackups } from './backup';
import * as store from './store';
import { decodeCode, exportCode, importCode, load, save, SAVE_KEY } from './store';

const phone = vi.hoisted(() => ({ put: vi.fn(), set: vi.fn(), get: vi.fn() }));
vi.mock('@capacitor/core', () => ({
  Capacitor: { isNativePlatform: () => true, getPlatform: () => 'ios' },
  registerPlugin: () => ({ put: phone.put }),
}));
vi.mock('@capacitor/preferences', () => ({ Preferences: phone }));

function background() {
  document.dispatchEvent(new Event('visibilitychange'));
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  const items = new Map<string, string>();
  vi.stubGlobal('localStorage', { getItem: (key: string) => items.get(key) ?? null, setItem: (k: string, v: string) => items.set(k, v) });
  vi.stubGlobal('window', globalThis);
  vi.stubGlobal('document', Object.assign(new EventTarget(), { hidden: true }));
  startBackups();
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('keeps a fresh install local even when backgrounded before the cloud card loads', async () => {
  save(load());
  await vi.advanceTimersByTimeAsync(16000);
  background();
  await vi.dynamicImportSettled();
  expect(phone.set).toHaveBeenCalled();
  expect(phone.put).not.toHaveBeenCalled();
});

it('flushes the restored copy instead of pending defaults on reload', async () => {
  save(load());
  const progress = JSON.stringify({ games: 42, coins: 400 });
  adoptCloudSave(progress);
  background();
  await vi.dynamicImportSettled();
  expect(phone.set).toHaveBeenLastCalledWith({ key: SAVE_KEY, value: progress });
  await vi.waitFor(() => expect(phone.put).toHaveBeenCalledOnce());
  expect(await decodeCode(phone.put.mock.calls[0][0].code)).toBe(progress);
});

it('discards a backup if the player restores progress during compression', async () => {
  let finish!: (code: string) => void;
  const pending = new Promise<string>((resolve) => { finish = resolve; });
  const compress = vi.spyOn(store, 'exportCode').mockReturnValueOnce(pending);
  save({ ...load(), games: 2 });
  background();
  expect(compress).toHaveBeenCalledOnce();
  adoptCloudSave(JSON.stringify({ games: 20 }));
  finish('superseded');
  await pending;
  await vi.dynamicImportSettled();
  expect(phone.put).not.toHaveBeenCalled();
});

it('uploads imported progress instead of a previously queued save', async () => {
  save({ ...load(), games: 20 });
  const transfer = await exportCode();
  save({ ...load(), games: 2 });
  const incoming = importCode(transfer);
  expect(await incoming).toBe(true);
  background();
  await vi.waitFor(() => expect(phone.put).toHaveBeenCalledOnce());
  expect(JSON.parse((await decodeCode(phone.put.mock.calls[0][0].code))!).games).toBe(20);
});

it('recovers a broken web save from phone storage without replacing a readable one', async () => {
  const progress = JSON.stringify({ games: 5 });
  localStorage.setItem(SAVE_KEY, '{');
  phone.get.mockResolvedValueOnce({ value: progress });
  expect(await restoreLocalSave()).toBe(true);
  expect(localStorage.getItem(SAVE_KEY)).toBe(progress);
  expect(await restoreLocalSave()).toBe(false);
  expect(phone.get).toHaveBeenCalledOnce();
});
