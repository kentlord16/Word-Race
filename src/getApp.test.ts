import { describe, expect, it } from 'vitest';
import { appCardDue, storeLinkFor } from './getApp';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148';
const IPAD = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15';
const ANDROID = 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36';

describe('get the app', () => {
  it('links each phone to its own store, once the game is listed there', () => {
    expect(storeLinkFor(IPHONE, true, '123', 'app.wordtower')).toEqual({ store: 'ios', url: 'https://apps.apple.com/app/id123' });
    expect(storeLinkFor(IPAD, true, '123', '')?.store).toBe('ios');
    expect(storeLinkFor(ANDROID, true, '123', 'app.wordtower')?.url).toBe('https://play.google.com/store/apps/details?id=app.wordtower');
    expect(storeLinkFor(IPHONE, true, '', 'app.wordtower')).toBeNull();
    expect(storeLinkFor(IPAD, false, '123', 'x')).toBeNull(); // a real Mac
  });

  it('waits for a first game, and rests after "Not now"', () => {
    expect(appCardDue(0, null, 50)).toBe(false);
    expect(appCardDue(1, null, 50)).toBe(true);
    expect(appCardDue(5, 45, 50)).toBe(false);
    expect(appCardDue(5, 36, 50)).toBe(true);
  });
});
