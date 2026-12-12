import { describe, expect, it } from 'vitest';
import { GIFT_DAYS, checkGift, decodeGift, encodeGift } from './gifts';
import { decodeChallenge } from './game';

describe('gift links', () => {
  it('round-trips and ignores other links', () => {
    const hash = `#${encodeGift({ name: 'Sam', day: 40 })}`;
    expect(decodeGift(hash)).toEqual({ name: 'Sam', day: 40 });
    expect(decodeChallenge(hash)).toBeNull();
    expect(decodeGift('#c=abc&m=3&s=4&g=10')).toBeNull();
    expect(decodeGift('#gift=x')).toBeNull();
  });

  it('can be collected once a day, for a few days', () => {
    const g = { name: '', day: 40 };
    expect(checkGift(g, 40, 0)).toBe('ok');
    expect(checkGift(g, 40 + GIFT_DAYS - 1, 0)).toBe('ok');
    expect(checkGift(g, 40 + GIFT_DAYS, 0)).toBe('expired');
    expect(checkGift(g, 39, 0)).toBe('expired');
    expect(checkGift(g, 41, 41)).toBe('collected');
  });
});
