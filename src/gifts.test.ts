import { describe, expect, it } from 'vitest';
import { GIFT_DAYS, checkGift, decodeGift, encodeGift } from './gifts';
import { decodeChallenge } from './game';

describe('gift links', () => {
  it('round-trips and ignores other links', () => {
    const hash = `#${encodeGift({ name: 'Sam', day: 40 })}`;
    expect(decodeGift(hash)).toEqual({ name: 'Sam', day: 40 });
    expect(decodeGift(`#${encodeGift({ name: '', day: 40, from: 'abc' })}`)).toEqual({ name: '', day: 40, from: 'abc' });
    expect(decodeChallenge(hash)).toBeNull();
    expect(decodeGift('#c=abc&m=3&s=4&g=10')).toBeNull();
    expect(decodeGift('#gift=x')).toBeNull();
  });

  it('can be collected once a day, for a few days', () => {
    const g = { name: '', day: 40 };
    expect(checkGift(g, 40, 0, 'me')).toBe('ok');
    expect(checkGift(g, 40 + GIFT_DAYS - 1, 0, 'me')).toBe('ok');
    expect(checkGift(g, 40 + GIFT_DAYS, 0, 'me')).toBe('expired');
    expect(checkGift(g, 39, 0, 'me')).toBe('expired');
    expect(checkGift(g, 41, 41, 'me')).toBe('collected');
    expect(checkGift({ ...g, from: 'me' }, 40, 0, 'me')).toBe('own');
  });
});
