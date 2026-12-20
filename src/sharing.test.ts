import { afterEach, describe, expect, it, vi } from 'vitest';
import { Capacitor } from '@capacitor/core';
import { decodeChallenge, type Result } from './game';
import { matchingDailies, shareResult, type DailyPair } from './sharing';
import { copyText, nativeSaveImage, shareLink } from './native';

const phone = vi.hoisted(() => ({ share: vi.fn(), writeFile: vi.fn() }));
vi.mock('@capacitor/share', () => ({ Share: phone }));
vi.mock('@capacitor/filesystem', () => ({ Filesystem: phone, Directory: { Cache: 'CACHE' } }));

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('sharing a result', () => {
  const result = {
    title: 'Word Tower',
    text: '7 floors',
    url: 'https://wordtower.app/#c=tower3',
    image: new Blob(['picture'], { type: 'image/png' }),
    fileName: 'daily-3.png',
  };

  it('includes the playable link in the caption when the browser takes a file', async () => {
    const share = vi.fn();
    vi.stubGlobal('navigator', { share, canShare: () => true });
    expect(await shareLink(result)).toBe('shared');
    expect(share).toHaveBeenCalledWith({
      title: result.title,
      text: `${result.text}\n${result.url}`,
      files: [expect.objectContaining({ name: 'daily-3.png', type: 'image/png' })],
    });
  });

  it.each([new DOMException('Closed', 'AbortError'), new Error('Share canceled'), 'cancelled'])(
    'does not prompt again or touch the clipboard after cancellation (%s)',
    async (error) => {
      const share = vi.fn().mockRejectedValue(error);
      const writeText = vi.fn();
      vi.stubGlobal('navigator', { share, canShare: () => true, clipboard: { writeText } });
      expect(await shareLink(result)).toBe('cancelled');
      expect(share).toHaveBeenCalledTimes(1);
      expect(writeText).not.toHaveBeenCalled();
    },
  );

  it('still offers the score with a playable link when file sharing fails', async () => {
    const share = vi.fn().mockRejectedValueOnce(new TypeError('File type unsupported'));
    vi.stubGlobal('navigator', { share, canShare: () => true });
    expect(await shareLink(result)).toBe('shared');
    expect(share).toHaveBeenLastCalledWith({ title: result.title, text: result.text, url: result.url });
  });

  it('handles a missing file API and failed text sharing', async () => {
    const share = vi.fn().mockRejectedValue(null);
    vi.stubGlobal('navigator', { share });
    expect(await shareLink(result)).toBe('failed');
    expect(share).toHaveBeenCalledTimes(1);
  });

  it('reports a copy only if writing to the clipboard succeeded', async () => {
    const writeText = vi.fn().mockRejectedValueOnce(new Error('denied'));
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    expect(await copyText('a')).toBe('failed');
    expect(await shareLink(result)).toBe('copied');
    expect(writeText).toHaveBeenLastCalledWith(`${result.text}\n${result.url}`);
    vi.stubGlobal('navigator', {});
    expect(await copyText('b')).toBe('failed');
  });

  it('offers a file-only export on the phone, respects cancellation and falls back to text when storage fails', async () => {
    vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true);
    vi.stubGlobal('FileReader', class {
      result = 'data:image/png;base64,cG5n';
      onload = () => {};
      readAsDataURL() { this.onload(); }
    });
    phone.writeFile.mockResolvedValueOnce({ uri: 'file:///share.png' }).mockRejectedValueOnce(new Error('No space'));
    phone.share.mockRejectedValueOnce(new Error('Share canceled')).mockResolvedValueOnce({});
    expect(await nativeSaveImage(result.image)).toBe('cancelled');
    expect(phone.writeFile).toHaveBeenCalledWith(expect.objectContaining({ data: 'cG5n', directory: 'CACHE' }));
    expect(phone.share).toHaveBeenCalledWith({ files: ['file:///share.png'], dialogTitle: 'Save image' });
    expect(await shareLink(result)).toBe('shared');
    expect(phone.share).toHaveBeenLastCalledWith(expect.objectContaining({ text: result.text, url: result.url, files: undefined }));
  });
});

describe('spoiler-free share posts and challenges', () => {
  const base = 'https://wordtower.app/Word-Race/';
  const tower: Result = {
    kind: 'tower', minutes: null, seed: 'tower7', daily: 7, powers: [],
    boards: [
      { word: 'yak', guesses: 2, solved: true },
      { word: 'fern', guesses: 3, solved: true },
      { word: 'bison', guesses: 6, solved: false },
    ],
  };
  const race: Result = {
    kind: 'race', minutes: 3, seed: 'day7', daily: 7, powers: [], unfinished: 'coral',
    boards: [
      { word: 'otter', guesses: 3, solved: true, ms: 8000, at: 8000 },
      { word: 'zebra', guesses: 2, solved: false, ms: 2000, at: 11000 },
      { word: 'mango', guesses: 2, solved: true, ms: 5000, at: 17000 },
    ],
  };

  it('can send a fallen Daily Tower with its exact score, without sharing answers', () => {
    const post = shareResult(tower, base, { name: ' Sam ', streak: 3 });
    expect(post.text).toContain('2/7 floors');
    expect(post.text).toContain('3-day streak');
    expect(post.url.startsWith(base + '#')).toBe(true);
    expect(decodeChallenge(new URL(post.url).hash)).toEqual({
      kind: 'tower', seed: 'tower7', minutes: null, name: 'Sam', solved: 2, guesses: 5, daily: 7,
    });
    expect(JSON.stringify(post)).not.toMatch(/yak|fern|bison/i);
  });

  it('shares the pace, position and real solve times but no answers or opponent identity', () => {
    const post = shareResult(race, base, {
      name: '', opponent: { source: 'friend', label: 'Sam', solved: 4 }, field: { rank: 2, total: 6 },
    });
    expect(post.text).toContain('Daily Race #7');
    expect(post.text).toContain('0.7 words/min');
    expect(post.text).toContain('#2 of 6');
    expect(post.fileName).toBe('word-race-daily-7.png');
    expect(decodeChallenge(new URL(post.url).hash)).toEqual({
      kind: 'race', seed: 'day7', minutes: 3, name: '', solved: 2, guesses: 5, daily: 7, splits: [8000, 17000],
    });
    expect(JSON.stringify(post)).not.toMatch(/otter|zebra|mango|coral|\bSam\b/i);
  });

  it('offers a playable link from a race without split records, preserving the clock', () => {
    const post = shareResult({ ...race, daily: undefined, seed: 'abc123', minutes: 5, boards: tower.boards }, base, { name: '' });
    expect(decodeChallenge(new URL(post.url).hash)).toEqual({
      kind: 'race', seed: 'abc123', minutes: 5, name: '', solved: 2, guesses: 5,
    });
  });

  it('makes clear when a race ended early', () => {
    const post = shareResult({ ...race, endedEarly: true, elapsedMs: 45000 }, base, { name: '' });
    expect(post.text).toContain('Stopped at 0:45');
    expect(post.invite).toContain('before stopping early');
  });

  it('pairs same-day runs in either direction with no spoilers, player identity or single-mode challenge', () => {
    const dailyPair: DailyPair = {
      tower, race, streak: 4, field: { rank: 2, total: 6 },
      opponent: { source: 'friend', label: 'Sam', solved: 1, splits: [6500] },
    };
    const post = shareResult(tower, base, { name: '', dailyPair });
    expect(shareResult(race, base, { name: '', dailyPair })).toEqual(post);
    expect(post.text).toContain('Word Tower · Daily #7');
    expect(post.text).toContain('Tower · 2/7 floors · 4-day streak');
    expect(post.text).toContain('Race · 2 words vs. 1 for a friend');
    expect(post.text).toContain('0.7 words/min');
    expect(post.text).toContain('#2 of 6 posted scores');
    expect(post).toMatchObject({ challengeable: false, invite: '', url: base, fileName: 'word-tower-daily-7-recap.png' });
    expect(JSON.stringify(post)).not.toMatch(/yak|fern|bison|otter|zebra|mango|coral|\bSam\b/i);
  });

  it('keeps single-mode sharing for unavailable, stale or non-daily pairs', () => {
    expect(matchingDailies(tower)).toBe(false);
    expect(matchingDailies({ ...race, daily: undefined }, { tower, race })).toBe(false);
    for (const dailyPair of [
      { tower, race: { ...race, daily: 8, seed: 'day8' } },
      { tower, race: { ...race, seed: 'day8' } },
      { tower, race: { ...race, minutes: 5 as const } },
      { tower: { ...tower, past: 7 }, race },
      { tower: { ...tower, level: 2 }, race },
    ]) {
      expect(shareResult(tower, base, { name: '', dailyPair })).toEqual(shareResult(tower, base, { name: '' }));
    }
  });

  it('does not claim a rank or speed for an early stop without a clock', () => {
    const dailyPair = { tower, race: { ...race, endedEarly: true } };
    const post = shareResult(tower, base, { name: '', dailyPair, field: { rank: 1, total: 2 } });
    expect(post.summary).toContain('Ended early');
    expect(post.summary).not.toMatch(/words\/min|posted scores/);
  });

  it('reproduces Sky Climb and keeps custom City levels share-only', () => {
    const result = { ...tower, daily: undefined };
    const sky = shareResult({ ...result, endless: true, seed: 'abc123' }, base, { name: '' });
    expect(decodeChallenge(new URL(sky.url).hash)?.endless).toBe(true);
    const city = shareResult({ ...result, level: 1, floors: [3, 4, 5] }, base, { name: '' });
    expect(city.challengeable).toBe(false);
    expect(city.url).toBe(base);
    expect(city.text).toContain('Level 1');
  });
});
