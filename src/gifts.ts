// Gift links: send a friend a life. No accounts, so the rules are simple and
// kept on each phone: one gift sent a day (paying the sender a few coins) and
// one collected a day. A link is good for a few days after it was made.
export interface Gift {
  /** Sender's name, if they set one. */
  name: string;
  /** Day number the link was made. */
  day: number;
}

export const GIFT_DAYS = 3;
export const GIFT_SEND_COINS = 10;

export function encodeGift(g: Gift): string {
  const params = new URLSearchParams({ gift: String(g.day) });
  if (g.name) params.set('n', g.name.slice(0, 24));
  return params.toString();
}

export function decodeGift(hash: string): Gift | null {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  const raw = params.get('gift');
  if (!raw || !/^\d{1,6}$/.test(raw)) return null;
  return { day: Number(raw), name: (params.get('n') ?? '').slice(0, 24) };
}

export type GiftCheck = 'ok' | 'expired' | 'collected';

/** Whether a gift can be collected today. */
export function checkGift(g: Gift, today: number, lastCollected: number): GiftCheck {
  if (g.day > today || today - g.day >= GIFT_DAYS) return 'expired';
  if (lastCollected === today) return 'collected';
  return 'ok';
}
