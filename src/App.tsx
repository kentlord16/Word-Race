import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  type Challenge,
  CLIMB_LENGTHS,
  DAILY_FLOORS,
  goalOf,
  DAILY_RACE_MINUTES,
  type Kind,
  type Minutes,
  NO_BOOST,
  type Result,
  type Score,
  bestStreakOf,
  compareScores,
  dailyNumber,
  dailySeed,
  decodeChallenge,
  newSeed,
  scoreOf,
  shieldMissedDays,
  MAX_SHIELDS,
  SHIELD_PRICE,
  streakOf,
} from './game';
import { type Badge, addGame, closestBadges, newlyEarned } from './badges';
import { type XpGain, levelOf, xpForGame } from './levels';
import { ALL_DONE_BONUS, addToMissions, allClaimed, freshMissions, isDone, missionsFor } from './missions';
import {
  BADGE_COINS,
  CLIMB_RECORD_COINS,
  type CoinGain,
  bonusFloorFor,
  levelUpCoins,
  withExtras,
  coinsForGame,
  MYSTERY_PRICE,
  openMystery,
  type StreakSaveOffer,
  streakSaveOffer,
  type StreakPrize,
  streakPrizeFor,
  WELCOME_BACK_COINS,
} from './rewards';
import {
  LEVEL_COUNT,
  LIFE_COINS,
  LIFE_PRICE,
  MAX_LIVES,
  addLife,
  districtOf,
  livesNow,
  levelCoins,
  levelFor,
  settleStreak,
  spendLife,
  stakeStreak,
  starsFor,
  UNLIMITED_PRICE,
  HEAD_START_PRICE,
  sweepFor,
  starChest,
  starChestPrize,
  starTotal,
  unlimitedAfterBuy,
  unlimitedLives,
} from './campaign';
import { City } from './screens/City';
import { addRival } from './rivals';
import { styleOf, TOWER_STYLES } from './towerStyles';
import { GIFT_SEND_COINS, checkGift, decodeGift, encodeGift } from './gifts';
import { MILESTONES, claimable, currentEvent, pointsFor, prizeText, themeFor } from './events';
import { type NotifPermission, askAdConsent, askNotificationPermission, isNative, notificationPermission, requestReview, scheduleReminders, shareBase, shareLink } from './native';
import { planReminders, reminderAskDue } from './reminders';
import {
  type Product,
  CLUB_MONTH,
  buy,
  clubExpiry,
  clubMonthsOwed,
  interstitialDue,
  JAR,
  jarAfter,
  restorePurchases,
  restoredUnlocks,
  reviewDue,
  showInterstitial,
  showRewarded,
  storeAvailable,
  setTrackContext,
  track,
} from './monetize';
import { armsOf } from './experiments';
import { syncGameCenter } from './gameCenter';
import { updateWidget } from './widget';
import { withTransition } from './fx';
import { THEMES } from './themes';
import { WORDS_VERSION } from './words/answers';
import { Play, type Progress } from './Play';
import { setHapticsEnabled, setSoundEnabled, sfx } from './sound';
import { setMusicEnabled } from './music';
import { type Saved, bestKey, load, save } from './store';
import { progressOf, TabBar } from './screens/shared';
import { Home } from './screens/Home';
import { Rewards } from './screens/Rewards';
import { Badges } from './screens/Profile';
import { Shop } from './screens/Shop';
import { Done } from './screens/Results';
import { addToBook, bookPrize, pagesCrossed } from './book';
import { createPortal } from 'react-dom';
import { fullMonths, keepBest, monthProgress, pastCost, pastToClimb } from './past';
import { PastSheet } from './screens/PastTowers';

type Screen =
  | { name: 'home' }
  | { name: 'play'; kind: Kind; seed: string; minutes: Minutes | null; challenge: Challenge | null; daily?: number; past?: number; level?: number; free?: boolean; boosted?: boolean; endless?: boolean }
  | { name: 'city'; open?: number }
  | { name: 'done'; result: Result; challenge: Challenge | null; newBest: boolean; best?: Score; badges: Badge[]; xp: XpGain; xpBefore: number; coins: CoinGain; completed: number[]; event: { before: number; points: number; bonus: number }; jar: { before: number; after: number }; fresh: string[]; bookSize: number; bookPages: number[]; streakPrize?: StreakPrize; fullMonth?: boolean; hot?: { streak: number; lost: number }; chest?: { before: number; after: number; opened: number } }
  | { name: 'badges' }
  | { name: 'rewards' }
  | { name: 'shop' };

/** What a real-money purchase gives. The Tower Club lasts a month at a time; the store renews it. */
function grantProduct(s: Saved, p: Product): Saved {
  if (p.subscription) return grantClub(s, 1, Math.max(Date.now(), s.clubUntil) + CLUB_MONTH);
  // The jar pays what it holds, and never less than the minimum it opens at (a
  // purchase delivered late, after the jar changed, still gets its money's worth).
  if (p.id === 'coin_jar') return { ...s, coins: s.coins + Math.max(s.jar, JAR.min), jar: 0 };
  return {
    ...s,
    coins: s.coins + (p.coins ?? 0),
    shields: Math.min(MAX_SHIELDS, s.shields + (p.shields ?? 0)),
    noAds: s.noAds || !!p.removesAds,
    starterPack: s.starterPack || p.id === 'starter_pack',
  };
}

/** Tower Club months: 500 coins and a shield each, and membership until `until`. */
function grantClub(s: Saved, months: number, until: number): Saved {
  return {
    ...s,
    clubUntil: until,
    coins: s.coins + 500 * months,
    shields: Math.min(MAX_SHIELDS, s.shields + months),
  };
}

/** Restore purchases: give back one-off unlocks and any club months the store has charged for. Returns a line for the player. */
async function restoreInto(setSaved: (f: (s: Saved) => Saved) => void): Promise<string> {
  if (!storeAvailable()) return 'Purchases are restored in the App Store and Google Play versions of Word Tower.';
  const ids = await restorePurchases();
  if (!ids) return "Couldn't reach the store. Try again in a moment.";
  const expiry = await clubExpiry();
  const unlocks = restoredUnlocks(ids);
  setSaved((s) => {
    const next = { ...s, noAds: s.noAds || unlocks.noAds, starterPack: s.starterPack || unlocks.starterPack };
    const months = expiry ? clubMonthsOwed(next.clubUntil, expiry, Date.now()) : 0;
    return months && expiry ? grantClub(next, months, expiry) : next;
  });
  return ids.length ? 'Your purchases are restored.' : 'No past purchases on this account.';
}

/** History as it stood before a day was played (to see the streak that day ended). */
function withoutDay(history: Saved['history'], day: number): Saved['history'] {
  const rest = { ...history };
  delete rest[day];
  return rest;
}

/** Ads between games are off for anyone who bought them away or is in the Tower Club. */
const hasNoAds = (s: Saved) => s.noAds || s.clubUntil > Date.now();

/** Record any badges the player has now earned; returns the saved data and what's new. */
function award(s: Saved, today: number): [Saved, Badge[]] {
  const fresh = newlyEarned(progressOf(s), s.badges);
  if (!fresh.length) return [s, []];
  return [{ ...s, badges: { ...s.badges, ...Object.fromEntries(fresh.map((b) => [b.id, today])) } }, fresh];
}

export function App() {
  // Badges already earned before they existed (or on another version) are recorded quietly.
  const [saved, setSaved] = useState(() => {
    const day = dailyNumber();
    const s = award(load(), day)[0];
    // Shields cover days missed since the last climb, if they can save the streak.
    const [history, shields] = shieldMissedDays(s.history, day, s.shields);
    // Back after three days or more (and not brand new)? A gift to welcome you back.
    const away = s.lastSeen ? day - s.lastSeen : 0;
    const welcomeGift = away >= 3 ? WELCOME_BACK_COINS : s.welcomeGift;
    return { ...s, history, shields, lastSeen: day, welcomeGift, installId: s.installId || newSeed() + newSeed() };
  });
  const [screen, setScreen] = useState<Screen>({ name: 'home' });
  // The ad privacy questions wait for a calm moment: back home after a first game.
  const playedOnce = saved.games >= 1;
  // Game Center (iPhone and iPad) signs in after those, then hears about new bests and badges back home.
  const badgeCount = Object.keys(saved.badges).length;
  useEffect(() => {
    if (screen.name === 'home' && playedOnce) void askAdConsent().then(() => syncGameCenter(progressOf(saved)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen.name, playedOnce, saved.games, badgeCount]);
  // Every screen opens at its top (Tower City then centres your level itself).
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [screen]);

  // Pick up Tower Club renewals the store has charged for since the last visit.
  useEffect(() => {
    setTrackContext(armsOf(saved.installId));
    track('app_open', { games: saved.games, streak: streakOf(saved.history, dailyNumber()), native: isNative() });
    void clubExpiry().then((expiry) => {
      if (!expiry) return;
      setSaved((s) => {
        const months = clubMonthsOwed(s.clubUntil, expiry, Date.now());
        return months ? grantClub(s, months, expiry) : s;
      });
    });
  }, []);
  const [challenge, setChallenge] = useState(() => decodeChallenge(location.hash));
  // The past towers sheet (the calendar of daily towers to catch up on), open over Home, Profile or results.
  const [pastSheet, setPastSheet] = useState<{ day?: number } | null>(null);
  const [gift, setGift] = useState(() => decodeGift(location.hash));

  useEffect(() => {
    save(saved);
    // Keep "last seen" current while the app stays open across days.
    const d = dailyNumber();
    if (saved.lastSeen < d) setSaved((s) => ({ ...s, lastSeen: d }));
    document.documentElement.dataset.theme = saved.theme;
    setSoundEnabled(saved.sound);
    setMusicEnabled(saved.sound && saved.music);
    setHapticsEnabled(saved.haptics);
  }, [saved]);

  // A new day while the app is open: re-render at midnight (and on coming back
  // to the app) so the dailies, missions and spin roll over.
  const [, setDayTick] = useState(0);
  useEffect(() => {
    const now = new Date();
    const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime() - now.getTime();
    const t = setTimeout(() => setDayTick((n) => n + 1), midnight + 1000);
    const onShow = () => !document.hidden && setDayTick((n) => n + 1);
    document.addEventListener('visibilitychange', onShow);
    return () => {
      clearTimeout(t);
      document.removeEventListener('visibilitychange', onShow);
    };
  });

  // Whether reminders may notify (native only); checked again on coming back, in case it changed in Settings.
  const [notif, setNotif] = useState<NotifPermission>('unavailable');
  useEffect(() => {
    void notificationPermission().then(setNotif);
  }, []);

  // Native app: keep reminder notifications in step with progress (a moment after changes settle).
  useEffect(() => {
    if (!isNative()) return;
    const t = setTimeout(() => void scheduleReminders(planReminders(saved, Date.now()), saved.reminders && saved.games > 0), 1500);
    return () => clearTimeout(t);
    // notif: reschedule the moment the phone allows notifications.
  }, [saved, notif]);

  // Coming back to an open app on a new day counts as being seen that day.
  useEffect(() => {
    const onShow = () => {
      if (document.hidden) return;
      const d = dailyNumber();
      setSaved((s) => (s.lastSeen < d ? { ...s, lastSeen: d } : s));
      void notificationPermission().then(setNotif);
    };
    document.addEventListener('visibilitychange', onShow);
    return () => document.removeEventListener('visibilitychange', onShow);
  }, []);

  // A challenge link opened while the app is already on screen.
  useEffect(() => {
    const onHash = () => {
      setChallenge(decodeChallenge(location.hash));
      setGift(decodeGift(location.hash));
    };
    window.addEventListener('hashchange', onHash);
    // A link that opened the app may have set the hash between the first render and now.
    if (location.hash) onHash();
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  // The phone's back button should leave a game, not the site. Entering a game
  // adds one history entry; Back pops it and returns home. Going home from a
  // button pops it too, so history doesn't fill up with stale entries.
  const inGame = useRef(false);
  useEffect(() => {
    if (screen.name !== 'home' && !inGame.current) {
      inGame.current = true;
      history.pushState({ wordRace: 'game' }, '');
    } else if (screen.name === 'home' && inGame.current) {
      inGame.current = false;
      if (history.state?.wordRace === 'game') history.back();
    }
  }, [screen.name]);
  useEffect(() => {
    const onPop = () => {
      if (!inGame.current) return;
      inGame.current = false;
      setScreen({ name: 'home' });
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const update = (patch: Partial<Saved>) => setSaved((s) => ({ ...s, ...patch }));
  const today = dailyNumber();
  // The iPhone widget shows today's tower and the streak: keep its summary current.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => updateWidget(saved, today), [saved.history, saved.shields, saved.dailyTower, today]);
  const missions = saved.missions?.day === today ? saved.missions : freshMissions(today);

  /** Claim a finished mission (or, with -1, the bonus for clearing all three). */
  function claimMission(i: number) {
    setSaved((s) => {
      const m = s.missions?.day === today ? s.missions : freshMissions(today);
      if (i === -1) {
        if (!allClaimed(m) || m.bonusClaimed) return s;
        return { ...s, coins: s.coins + ALL_DONE_BONUS, missions: { ...m, bonusClaimed: true } };
      }
      if (!isDone(m, i) || m.claimed[i]) return s;
      const claimed = m.claimed.map((c, j) => c || j === i);
      return { ...s, coins: s.coins + missionsFor(today)[i].reward, missions: { ...m, claimed } };
    });
    sfx.chest(i === -1 ? 'epic' : 'rare');
    track('mission_claim', { mission: i === -1 ? 'bonus' : missionsFor(today)[i].id });
  }

  const event = currentEvent(saved.event, today);

  /** Claim a reached milestone on this week's event track. */
  function claimEvent(i: number) {
    if (!claimable(currentEvent(saved.event, today)).includes(i)) return;
    setSaved((s) => {
      const e = currentEvent(s.event, today);
      if (!claimable(e).includes(i)) return s;
      const prize = MILESTONES[i].prize;
      const next = { ...s, event: { ...e, claimed: [...e.claimed, i] } };
      if ('coins' in prize) return { ...next, coins: s.coins + prize.coins };
      // Prizes that would overflow a full tank pay their shop price instead.
      if ('lives' in prize) {
        const lives = livesNow(s.city, Date.now()).lives;
        const room = Math.max(0, MAX_LIVES - lives);
        const extra = Math.max(0, prize.lives - room);
        // LIFE_PRICE refills all five lives, so one spare life is worth a fifth of it.
        return { ...next, coins: s.coins + Math.ceil((extra * LIFE_PRICE) / MAX_LIVES), city: { ...s.city, ...addLife(s.city, Date.now(), prize.lives) } };
      }
      return s.shields >= MAX_SHIELDS ? { ...next, coins: s.coins + SHIELD_PRICE } : { ...next, shields: s.shields + 1 };
    });
    sfx.chest(i === MILESTONES.length - 1 ? 'jackpot' : 'epic');
    track('event_claim', { milestone: i, prize: prizeText(MILESTONES[i].prize) });
  }

  /** Collect a friend's gift-a-life link (once a day); a full set of lives takes it as coins. */
  function collectGift() {
    if (!gift) return;
    const check = checkGift(gift, today, saved.giftCollected, saved.installId);
    setGift(null);
    history.replaceState(null, '', location.pathname + location.search);
    if (check !== 'ok') return;
    sfx.chest('rare');
    track('gift_collect', {});
    setSaved((s) => {
      const full = livesNow(s.city, Date.now()).lives >= MAX_LIVES;
      return {
        ...s,
        giftCollected: today,
        ...(full ? { coins: s.coins + LIFE_COINS } : { city: { ...s.city, ...addLife(s.city, Date.now()) } }),
      };
    });
  }

  /** An hour of unlimited lives for coins (another hour on top if they're already running). */
  function buyUnlimited() {
    if (saved.coins < UNLIMITED_PRICE) return;
    track('shop_buy', { item: 'unlimited_lives', coins: UNLIMITED_PRICE });
    sfx.power();
    setSaved((s) =>
      s.coins < UNLIMITED_PRICE ? s : { ...s, coins: s.coins - UNLIMITED_PRICE, city: { ...s.city, unlimitedUntil: unlimitedAfterBuy(s.city.unlimitedUntil, Date.now()) } },
    );
  }

  /** Open the next full star chest on the map; returns what was inside, or null if none is full. */
  function openStarChest() {
    const k = saved.city.chests ?? 0;
    if (!starChest(starTotal(saved.city.stars), k).ready) return null;
    const prize = starChestPrize(k);
    track('star_chest', { chest: k + 1, coins: prize.coins, unlimited_min: prize.unlimitedMin });
    setSaved((s) =>
      (s.city.chests ?? 0) !== k
        ? s
        : {
            ...s,
            coins: s.coins + prize.coins,
            city: {
              ...s.city,
              chests: k + 1,
              ...(prize.unlimitedMin > 0 && { unlimitedUntil: unlimitedAfterBuy(s.city.unlimitedUntil, Date.now(), prize.unlimitedMin * 60_000) }),
            },
          },
    );
    return prize;
  }

  /** Share a gift-a-life link; the first one each day pays a few coins. */
  async function sendGift() {
    const url = `${shareBase()}#${encodeGift({ name: saved.name.trim(), day: today, from: saved.installId })}`;
    const how = await shareLink({ title: 'Word Tower', text: '💌 I sent you a life in Word Tower! Tap to collect it:', url });
    if (how === 'shared' || how === 'copied') {
      track('gift_send', {});
      setSaved((s) => (s.giftSent === today ? s : { ...s, giftSent: today, coins: s.coins + GIFT_SEND_COINS }));
    }
    return how;
  }

  function dropChallenge() {
    setChallenge(null);
    history.replaceState(null, '', location.pathname + location.search);
  }

  function start(kind: Kind, minutes: Minutes | null, from: Challenge | null = null) {
    // One saved anytime tower (and one Sky Climb) at a time: say so before a challenge replaces it.
    const saved_ = from?.endless ? saved.climb : saved.anytimeTower;
    if (kind === 'tower' && from && saved_ && saved_.seed !== from.seed) {
      const floor = scoreOf(saved_).solved + 1;
      if (!window.confirm(`This challenge will replace your saved ${from.endless ? 'Sky Climb' : 'tower'} (floor ${floor}). Start it?`)) return;
    }
    if (challenge) dropChallenge();
    if (from?.endless) {
      setScreen({ name: 'play', kind: 'tower', seed: from.seed, minutes: null, challenge: from, endless: true });
      return track('game_start', { kind: 'climb', challenge: true });
    }
    // Towers have no clock; races always do.
    setScreen({ name: 'play', kind, seed: from?.seed ?? newSeed(), minutes: kind === 'tower' ? null : (minutes ?? saved.minutes), challenge: from });
    track('game_start', { kind, challenge: !!from });
  }

  /** A Sky Climb: picks up the one left part-way, or starts a new one. */
  function startClimb() {
    if (challenge) dropChallenge();
    setScreen({ name: 'play', kind: 'tower', seed: saved.climb?.seed ?? newSeed(), minutes: null, challenge: saved.climb?.challenge ?? null, endless: true });
    track('game_start', { kind: 'climb', resumed: !!saved.climb });
  }

  /** Start a Tower City level: costs a life (refunded if you clear it). */
  function startLevel(n: number, boost = false): boolean {
    // Unlimited lives: the level costs nothing, so clearing it gives nothing back either.
    const free = unlimitedLives(saved.city, Date.now());
    const spent = free ? livesNow(saved.city, Date.now()) : spendLife(saved.city, Date.now());
    if (!spent) {
      // Out of lives: the map opens on this level's sheet, with the ways to get one back.
      setScreen({ name: 'city', open: n });
      return false;
    }
    // A head start bought on the level sheet is paid for as the level starts.
    const boosted = boost && saved.coins >= HEAD_START_PRICE;
    if (boosted) track('shop_buy', { item: 'head_start', coins: HEAD_START_PRICE });
    // The hot streak rides on this level: it comes back plus one if the level is cleared.
    setSaved((s) => ({
      ...s,
      coins: s.coins - (boosted ? HEAD_START_PRICE : 0),
      city: { ...s.city, ...spent, ...stakeStreak(s.city.streak ?? 0) },
    }));
    track('level_start', { level: n, streak: saved.city.streak ?? 0, boosted });
    setScreen({ name: 'play', kind: 'tower', seed: `lvl${n}`, minutes: null, challenge: null, level: n, free, boosted });
    return true;
  }

  function startDaily(kind: Kind) {
    track('game_start', { kind, daily: true });
    setScreen({
      name: 'play',
      kind,
      seed: dailySeed(kind, today),
      minutes: kind === 'race' ? DAILY_RACE_MINUTES : null,
      challenge: null,
      daily: today,
    });
  }

  /**
   * Climb a past day's tower from the calendar. Today's first catch-up is free, the rest cost
   * coins; it's paid on the way in and saved at once, so leaving early keeps the climb.
   */
  function startPast(day: number) {
    setPastSheet(null);
    if (challenge) dropChallenge();
    if (saved.pastTower?.day !== day) {
      const held = saved.pastTower;
      if (held && !window.confirm(`This will replace your saved catch-up climb (Daily #${held.day}, floor ${scoreOf(held).solved + 1}). Start it?`)) return;
      const cost = pastCost(saved.pastFree, today);
      if (saved.coins < cost) return;
      track('past_start', { day, ago: today - day, coins: cost });
      setSaved((s) => ({
        ...s,
        coins: s.coins - cost,
        pastFree: cost ? s.pastFree : today,
        pastTower: { words: WORDS_VERSION, day, boards: [], guesses: [], powers: [], boost: NO_BOOST },
      }));
    } else track('past_start', { day, ago: today - day, resumed: true });
    setScreen({ name: 'play', kind: 'tower', seed: dailySeed('tower', day), minutes: null, challenge: null, past: day });
  }

  function finish(result: Result, from: Challenge | null, { freeLevel = false } = {}) {
    const score = scoreOf(result);
    track(result.level ? (score.solved >= goalOf(result) ? 'level_clear' : 'level_fail') : 'game_end', {
      kind: result.kind,
      daily: !!result.daily,
      level: result.level,
      solved: score.solved,
      stars: result.stars,
      powers: result.powers.length,
    });
    const key = result.endless ? 'climb' : result.minutes && !result.daily ? bestKey(result.kind, result.minutes) : null;
    const best = key ? saved.best[key] : undefined;
    const newBest = !!key && score.solved > 0 && (!best || compareScores(score, best) > 0);
    const dailyTower = !!result.daily && result.kind === 'tower';
    const dailyRace = !!result.daily && result.kind === 'race';
    const raceHistory = dailyRace ? { ...saved.raceHistory, [result.daily!]: score.solved } : saved.raceHistory;
    const otherDailyDone = dailyTower ? saved.dailyRace?.day === today : dailyRace && !!saved.dailyTower?.done && saved.dailyTower.day === today;

    const won = !!from && compareScores(score, from) > 0;
    // A fallen daily tower spends a shield, if one is held and there's a streak to save.
    const shieldUsed = dailyTower && score.solved < DAILY_FLOORS && saved.shields > 0 && streakOf(saved.history, today) > 0;
    const [missionsAfter, completed] = addToMissions(missions, result);
    const ev = currentEvent(saved.event, today);
    const evGain = pointsFor(result, themeFor(ev.week));
    const xp = xpForGame(result, won);
    // Every page of the word book pays.
    const added = addToBook(saved.book, result.boards, today);
    const bookPages = pagesCrossed(Object.keys(saved.book).length, Object.keys(added.book).length);
    const bookPay = bookPages.reduce((n, m) => n + bookPrize(m), 0);
    const gameCoins = coinsForGame(result, won);
    // A Sky Climb pays for every floor above your old best height.
    const recordPay = result.endless && newBest ? CLIMB_RECORD_COINS * (score.solved - (best?.solved ?? 0)) : 0;
    const extraParts = [
      { label: 'Word book', coins: bookPay },
      { label: 'New best height', coins: recordPay },
    ].filter((p) => p.coins > 0);
    const baseCoins = extraParts.length
      ? { total: gameCoins.total + bookPay + recordPay, parts: [...gameCoins.parts, ...extraParts] }
      : gameCoins;
    if (bookPages.length) track('book_page', { words: bookPages[bookPages.length - 1] });
    // A cleared level: stars, a coin reward for new stars, and the life back.
    const levelN = result.level;
    const cleared = !!levelN && score.solved >= goalOf(result);
    const prevStars = levelN ? (saved.city.stars[levelN] ?? 0) : 0;
    const levelPay = cleared ? levelCoins(levelN!, result.stars ?? 1, prevStars) : 0;
    const coins = levelPay
      ? { total: baseCoins.total + levelPay, parts: [...baseCoins.parts, { label: prevStars ? 'New stars' : 'Level clear', coins: levelPay }] }
      : baseCoins;
    const stake = saved.city.stake ?? 0;
    const next: Saved = {
      ...saved,
      ...(levelN && {
        city: {
          ...saved.city,
          ...settleStreak(stake, cleared),
          hotBest: Math.max(saved.city.hotBest ?? 0, cleared ? stake + 1 : 0),
          ...(cleared && { ...(freeLevel ? {} : addLife(saved.city, Date.now())), stars: { ...saved.city.stars, [levelN]: Math.max(prevStars, result.stars ?? 1) } }),
        },
      }),
      xp: saved.xp + xp.total,
      coins: saved.coins + coins.total,
      jar: jarAfter(saved.jar, score.solved),
      book: added.book,
      missions: missionsAfter,
      ...(from && { rivals: addRival(saved.rivals, from, score, today) }),
      event: { ...ev, points: ev.points + evGain.points },
      ...(result.kind === 'tower' && !result.daily && !result.past && !result.level && !result.endless && { anytimeTower: null }),
      ...(result.endless && { climb: null }),
      ...(result.past && {
        past: { ...saved.past, [result.past]: keepBest(saved.past[result.past], { floors: score.solved, top: score.solved >= DAILY_FLOORS }) },
        pastTower: null,
      }),
      games: saved.games + 1,
      solved: saved.solved + score.solved,
      raceHistory,
      stats: addGame(saved.stats, { result, challenge: from, otherDailyDone, raceHistory }),
      ...(newBest && key && { best: { ...saved.best, [key]: score } }),
      ...(dailyRace && { dailyRace: { day: result.daily!, solved: score.solved } }),
      ...(dailyTower && {
        dailyTower: { day: result.daily!, boards: result.boards, guesses: [], powers: result.powers, boost: NO_BOOST, done: true },
        history: {
          ...saved.history,
          [result.daily!]: {
            floors: score.solved,
            top: score.solved >= DAILY_FLOORS,
            powers: result.powers.length,
            ...(shieldUsed && { shielded: true }),
          },
        },
        shields: saved.shields - (shieldUsed ? 1 : 0),
      }),
    };
    const [withBadges, badges] = award(next, today);
    // A catch-up that tops the last open day of a month fills the month.
    const fullMonth = !!result.past && fullMonths(next.history, next.past, today) > fullMonths(saved.history, saved.past, today);
    // Levelling up and new badges pay coins too.
    const fromLevel = levelOf(saved.xp).level;
    const toLevel = levelOf(next.xp).level;
    const reached = Array.from({ length: toLevel - fromLevel }, (_, i) => fromLevel + 1 + i);
    // A daily streak reaching a milestone pays a prize (a shield that won't fit pays its price instead).
    const streakNow = dailyTower && score.solved >= DAILY_FLOORS ? streakOf(next.history, result.daily!) : 0;
    const prize = streakNow ? streakPrizeFor(streakNow) : null;
    const shieldsIn = prize ? Math.min(prize.shields, Math.max(0, MAX_SHIELDS - withBadges.shields)) : 0;
    const prizeCoins = prize ? prize.coins + (prize.shields - shieldsIn) * SHIELD_PRICE : 0;
    const extras = withExtras(coins, reached, badges.length);
    const allCoins = prize ? { total: extras.total + prizeCoins, parts: [...extras.parts, { label: `${prize.days}-day streak`, coins: prizeCoins }] } : extras;
    if (prize) track('streak_prize', { days: prize.days });
    setSaved({ ...withBadges, coins: withBadges.coins + allCoins.total - coins.total, shields: withBadges.shields + shieldsIn });
    if (!(result.kind === 'tower' && score.solved < goalOf(result)) || newBest) sfx.finish();
    setScreen({ name: 'done', result, challenge: from, newBest, best, badges, xp, xpBefore: saved.xp, coins: allCoins, completed, event: { before: ev.points, ...evGain }, jar: { before: saved.jar, after: next.jar }, fresh: added.fresh, bookSize: Object.keys(added.book).length, bookPages, fullMonth, ...(prize && { streakPrize: { days: prize.days, coins: prizeCoins, shields: shieldsIn } }), ...(levelN && {
        hot: { streak: next.city.streak ?? 0, lost: cleared ? 0 : stake },
        chest: { before: starTotal(saved.city.stars), after: starTotal(next.city.stars), opened: saved.city.chests ?? 0 },
      }) });

    // A big win is the moment to ask for a rating — once the celebration has played.
    // (Not when the results are about to ask about reminders: one question at a time.)
    const askingReminders = dailyTower && reminderAskDue({ permission: notif, enabled: saved.reminders, asks: saved.reminderAsks, lastDay: saved.reminderAskDay, today });
    const happy = !askingReminders && ((dailyTower && score.solved >= DAILY_FLOORS) || (cleared && (result.stars ?? 0) >= 3) || won || newBest);
    const now = Date.now();
    const daysPlayed = new Set([...Object.keys(saved.history), ...Object.keys(saved.raceHistory)]).size;
    if (isNative() && reviewDue({ games: next.games, daysPlayed, asks: saved.reviewAsks, lastAt: saved.reviewAskedAt, now, happy })) {
      setSaved((s) => ({ ...s, reviewAsks: s.reviewAsks + 1, reviewAskedAt: now }));
      setTimeout(() => {
        track('review_prompt', { games: next.games });
        void requestReview();
      }, 3000);
    }
  }

  /**
   * Leaving a quick-play result: now and then (never for new players, the
   * dailies, levels or ad-free players) a between-games ad comes first.
   */
  function betweenGames(result: Result, go: () => void) {
    const quickPlay = !result.daily && !result.level;
    const now = Date.now();
    if (!interstitialDue({ games: saved.games, lastAt: saved.lastInterstitial, now, noAds: hasNoAds(saved), quickPlay })) return go();
    setSaved((s) => ({ ...s, lastInterstitial: now }));
    void showInterstitial().then(go);
  }

  /** Cover a fallen daily tower with a shield bought on the spot (coins, or an ad now and then). */
  async function saveStreak(day: number, via: StreakSaveOffer['via'], lost: number): Promise<boolean> {
    if (via === 'ad' && !(await showRewarded('streak'))) return false;
    setSaved((s) => {
      if (s.history[day]?.shielded || (via === 'coins' && s.coins < SHIELD_PRICE) || (via === 'shield' && s.shields < 1)) return s;
      return {
        ...s,
        coins: s.coins - (via === 'coins' ? SHIELD_PRICE : 0),
        shields: s.shields - (via === 'shield' ? 1 : 0),
        ...(via === 'ad' && { streakAdDay: day }),
        history: { ...s.history, [day]: { ...s.history[day], shielded: true } },
      };
    });
    track('streak_saved', { via, streak: lost });
    return true;
  }

  /** The player answered the game's own "remind me?" card; a yes brings up the system prompt. */
  async function answerReminders(yes: boolean) {
    track('reminder_ask', { yes });
    setSaved((s) => ({ ...s, reminderAsks: s.reminderAsks + 1, reminderAskDay: today }));
    if (yes) setNotif(await askNotificationPermission());
  }

  /** Settings: turning reminders on asks the system, if it hasn't been asked yet. */
  function changeSetting(patch: Partial<Saved>) {
    update(patch);
    if (patch.reminders && notif === 'prompt') void askNotificationPermission().then(setNotif);
  }

  /** Count a share; returns any badge it earned. */
  function shared(where: 'results' | 'home' = 'results'): Badge[] {
    track('share', { screen: where });
    const [next, badges] = award({ ...saved, stats: { ...saved.stats, shares: saved.stats.shares + 1 } }, today);
    setSaved({ ...next, coins: next.coins + badges.length * BADGE_COINS });
    return badges;
  }

  // Today's daily tower fell on a streak with no shield held: it can still be saved, today only.
  const todayResult = saved.history[today];
  const todayLost = todayResult && !todayResult.top ? streakOf(withoutDay(saved.history, today), today) : 0;
  const todaySave =
    todayResult && !todayResult.top && !todayResult.shielded
      ? streakSaveOffer({ lost: todayLost, shields: saved.shields, coins: saved.coins, price: SHIELD_PRICE, today, lastAdDay: saved.streakAdDay })
      : null;

  const pastLayer =
    pastSheet &&
    createPortal(<PastSheet saved={saved} today={today} day={pastSheet.day} onStart={startPast} onClose={() => setPastSheet(null)} />, document.body);

  if (screen.name === 'play') {
    const climb = screen.kind === 'tower';
    const dailyTower = climb && !!screen.daily;
    const endless = climb && !!screen.endless;
    const pastDay = climb ? screen.past : undefined;
    const anytime = climb && !screen.daily && !screen.level && !endless && !pastDay;
    const lv = screen.level ? levelFor(screen.level) : null;
    const resume = dailyTower
      ? saved.dailyTower?.day === screen.daily
        ? saved.dailyTower
        : null
      : anytime && saved.anytimeTower?.seed === screen.seed
        ? saved.anytimeTower
        : endless && saved.climb?.seed === screen.seed
          ? saved.climb
          : pastDay && saved.pastTower?.day === pastDay
            ? saved.pastTower
            : null;
    // If the word lists changed since this climb was saved, its guesses were made
    // against a different word: keep the solved floors, start the current one fresh.
    const fresh = resume && resume.words !== WORDS_VERSION ? { ...resume, guesses: [], boost: NO_BOOST } : resume;
    return (
      <Play
        key={screen.seed}
        kind={screen.kind}
        seed={screen.seed}
        minutes={screen.minutes}
        goal={lv ? lv.lengths.length : climb && !endless ? DAILY_FLOORS : undefined}
        lengths={lv ? lv.lengths : endless ? CLIMB_LENGTHS : undefined}
        endless={
          endless ? (screen.challenge ? { best: screen.challenge.solved, rival: screen.challenge.name || 'Friend' } : { best: saved.best.climb?.solved ?? 0 }) : undefined
        }
        guessCap={lv?.guessCap}
        noPowers={lv?.twist === 'pure'}
        levelLabel={lv ? `Level ${lv.n}` : pastDay ? `Daily #${pastDay}` : undefined}
        skyFrom={lv ? districtOf(lv.n).dusk : undefined}
        headStart={lv ? sweepFor(saved.city.stake ?? 0, !!screen.boosted) : 0}
        hotStreak={lv ? (saved.city.stake ?? 0) : 0}
        boosted={lv ? !!screen.boosted : false}
        onContinue={climb && !dailyTower && !pastDay && !screen.challenge ? () => showRewarded('continue') : undefined}
        bonusFloor={dailyTower ? bonusFloorFor(screen.daily!) : pastDay ? bonusFloorFor(pastDay) : undefined}
        oneShot={climb}
        resume={fresh ?? undefined}
        daily={dailyTower}
        shieldReady={dailyTower && saved.shields > 0 && streakOf(saved.history, today) > 0}
        onSave={
          dailyTower
            ? (p: Progress) => update({ dailyTower: { words: WORDS_VERSION, day: screen.daily!, ...p, done: false } })
            : anytime
              ? (p: Progress) => update({ anytimeTower: { words: WORDS_VERSION, seed: screen.seed, challenge: screen.challenge, ...p } })
              : endless
                ? (p: Progress) => update({ climb: { words: WORDS_VERSION, seed: screen.seed, challenge: screen.challenge, ...p } })
                : pastDay
                  ? (p: Progress) => update({ pastTower: { words: WORDS_VERSION, day: pastDay, ...p } })
                  : undefined
        }
        onDone={(result) => {
          if (endless) return finish({ ...result, endless: true }, screen.challenge);
          if (!lv) return finish({ ...result, daily: screen.daily, past: pastDay }, screen.challenge);
          const r = { ...result, level: lv.n, floors: lv.lengths };
          const done = scoreOf(r).solved >= lv.lengths.length;
          finish({ ...r, stars: done ? starsFor(r.boards, r.powers.length) : 0 }, null, { freeLevel: screen.free });
        }}
        onQuit={() => {
          // Leaving a level loses its life and its hot streak.
          if (lv) setSaved((s) => ({ ...s, city: { ...s.city, ...settleStreak(0, false) } }));
          setScreen(lv ? { name: 'city' } : { name: 'home' });
        }}
        sound={saved.sound}
        onToggleSound={() => update({ sound: !saved.sound })}
        coins={saved.coins}
        onSpend={(amount) => {
          if (saved.coins < amount) return false;
          setSaved((s) => ({ ...s, coins: s.coins - amount }));
          return true;
        }}
        target={
          screen.challenge && !endless
            ? { label: screen.challenge.name || 'Friend', score: screen.challenge.solved, rival: true }
            : screen.kind === 'race' && screen.minutes && !screen.daily && saved.best[bestKey('race', screen.minutes)]
              ? { label: 'Best', score: saved.best[bestKey('race', screen.minutes)].solved, rival: false }
              : undefined
        }
        hard={saved.hardMode || lv?.twist === 'hard'}
        coach={!saved.seenTutorial}
        onCoachDone={() => {
          track('tutorial_done', {});
          update({ seenTutorial: true });
        }}
        showPowerTip={!saved.seenPowerTip}
        onPowerTipSeen={() => update({ seenPowerTip: true })}
      />
    );
  }

  if (screen.name === 'done') {
    const { result } = screen;
    // After a daily, "again" offers the timed version of the same game.
    const nextBadge = closestBadges(progressOf(saved), saved.badges)[0];
    const againMinutes = result.minutes && !result.daily ? result.minutes : saved.minutes;
    const lostStreak = result.daily && result.kind === 'tower' ? streakOf(withoutDay(saved.history, result.daily), result.daily) : 0;
    const saveOffer = result.daily === today && result.kind === 'tower' ? todaySave : null;
    return (
      <>
        {pastLayer}
        <Done
          {...screen}
          pastMonth={result.past ? monthProgress(result.past, saved.history, saved.past) : undefined}
          name={saved.name}
          onName={(name) => update({ name })}
          onShared={shared}
          reminderAsk={
            result.daily && result.kind === 'tower' && reminderAskDue({ permission: notif, enabled: saved.reminders, asks: saved.reminderAsks, lastDay: saved.reminderAskDay, today })
              ? answerReminders
              : undefined
          }
          missions={missions}
          onClaim={claimMission}
          today={today}
          eventState={event}
          towerStyle={styleOf(saved.towerStyle)}
          onClaimEvent={claimEvent}
          nextBadge={nextBadge}
          nextBadgeValue={nextBadge?.value(progressOf(saved)) ?? 0}
          streak={streakOf(saved.history, today)}
          lostStreak={lostStreak}
          streakSave={saveOffer}
          onSaveStreak={() => (saveOffer ? saveStreak(result.daily!, saveOffer.via, lostStreak) : Promise.resolve(false))}
          bestStreak={bestStreakOf(saved.history)}
          shielded={!!result.daily && result.kind === 'tower' && !!saved.history[result.daily]?.shielded}
          // A retry spends a life right away; Next level goes to the map first, so its sheet shows the cost.
          againLives={result.level && scoreOf(result).solved < goalOf(result) ? (unlimitedLives(saved.city, Date.now()) ? '∞' : 1) : undefined}
          againLabel={
            result.level
              ? scoreOf(result).solved >= goalOf(result)
                ? 'Next level'
                : 'Try again'
              : result.endless
                ? 'Climb again'
                : result.past && pastToClimb(today, saved.history, saved.past).length
                  ? 'Past towers'
                : result.kind === 'tower'
                ? result.daily
                  ? 'Anytime tower'
                  : 'New tower'
                : result.daily
                  ? `${againMinutes}-min race`
                  : 'Play again'
          }
          onAgain={() =>
            betweenGames(result, () =>
              result.level
                ? scoreOf(result).solved >= goalOf(result)
                  ? // Cleared: back to the map, where the next level unlocks and its sheet opens.
                    setScreen({ name: 'city', open: Math.min(LEVEL_COUNT, result.level + 1) })
                  : void startLevel(result.level)
                : result.endless
                  ? startClimb()
                  : result.past && pastToClimb(today, saved.history, saved.past).length
                    ? setPastSheet({})
                    : start(result.kind, againMinutes),
            )
          }
          onHome={() => betweenGames(result, () => setScreen(result.level ? { name: 'city' } : { name: 'home' }))}
          onDouble={async () => {
            if (!(await showRewarded('double-coins'))) return false;
            setSaved((s) => ({ ...s, coins: s.coins + screen.coins.total }));
            return true;
          }}
        />
      </>
    );
  }

  // The tabs share a bottom bar; a dot marks rewards waiting to be collected, or a full star chest on the map.
  const rewardsWaiting =
    saved.lastSpin !== today ||
    claimable(event).length > 0 || missions.claimed.some((c, i) => !c && isDone(missions, i)) || (allClaimed(missions) && !missions.bonusClaimed);
  const tabs = (
    <TabBar current={screen.name} dots={{ rewards: rewardsWaiting, city: starChest(starTotal(saved.city.stars), saved.city.chests ?? 0).ready > 0 }} onGo={(name) => name !== screen.name && withTransition(() => setScreen({ name } as Screen))} />
  );
  const onSpin = (coins: number, xp: number, bonus = false) =>
    setSaved((s) => {
      // The free spin once a day; a bonus spin (ad or club) once more.
      if (bonus ? s.bonusSpinDay === today : s.lastSpin === today) return s;
      track('spin', { coins, xp, bonus });
      // XP from the wheel can level you up, which pays like any other level-up.
      const from = levelOf(s.xp).level;
      const to = levelOf(s.xp + xp).level;
      let levelCoins = 0;
      for (let l = from + 1; l <= to; l++) levelCoins += levelUpCoins(l);
      return {
        ...s,
        coins: s.coins + coins + levelCoins,
        xp: s.xp + xp,
        ...(bonus
          ? { bonusSpinDay: today }
          : { spinStreak: s.lastSpin === today - 1 ? s.spinStreak + 1 : 1, lastSpin: today }),
      };
    });

  if (screen.name === 'city') {
    return (
      <City
        saved={saved}
        openLevel={screen.open}
        onPlay={startLevel}
        onShown={(n) => setSaved((s) => ({ ...s, city: { ...s.city, shown: Math.max(n, s.city.shown ?? 0) } }))}
        onGift={sendGift}
        onAdLife={async () => {
          if (!(await showRewarded('life'))) return;
          sfx.power();
          setSaved((s) => ({ ...s, city: { ...s.city, ...addLife(s.city, Date.now()) } }));
        }}
        onBuyLives={() => {
          if (saved.coins < LIFE_PRICE) return;
          sfx.power();
          setSaved((s) => ({ ...s, coins: s.coins - LIFE_PRICE, city: { ...s.city, ...addLife(s.city, Date.now(), MAX_LIVES) } }));
        }}
        onBuyUnlimited={buyUnlimited}
        onClimb={startClimb}
        onStarChest={openStarChest}
        tabs={tabs}
      />
    );
  }

  if (screen.name === 'rewards') {
    return (
      <Rewards
        saved={saved}
        today={today}
        missions={missions}
        onClaim={claimMission}
        event={event}
        onClaimEvent={claimEvent}
        onSpin={onSpin}
        club={saved.clubUntil > Date.now()}
        onEarnBonusSpin={() => (saved.clubUntil > Date.now() ? Promise.resolve(true) : showRewarded('bonus-spin'))}
        tabs={tabs}
      />
    );
  }

  if (screen.name === 'shop') {
    return (
      <Shop
        saved={saved}
        onBuyUnlimited={buyUnlimited}
        onBuy={(t) => {
          if (saved.coins < t.price || saved.owned.includes(t.id)) return;
          track('shop_buy', { item: `theme:${t.id}`, coins: t.price });
          sfx.chest('epic');
          setSaved((s) => ({ ...s, coins: s.coins - t.price, owned: [...s.owned, t.id], theme: t.id }));
        }}
        onEquip={(t) => update({ theme: t.id })}
        onBuyStyle={(t) => {
          if (saved.coins < t.price || saved.owned.includes(t.id)) return;
          track('shop_buy', { item: t.id, coins: t.price });
          sfx.chest('epic');
          setSaved((s) => ({ ...s, coins: s.coins - t.price, owned: [...s.owned, t.id], towerStyle: t.id }));
        }}
        onEquipStyle={(t) => update({ towerStyle: t.id })}
        onRestore={() => restoreInto(setSaved)}
        onPurchase={async (p) => {
          if (p.id === 'coin_jar' && saved.jar < JAR.min) return false;
          if (!(await buy(p.id))) return false;
          sfx.chest('jackpot');
          setSaved((s) => grantProduct(s, p));
          return true;
        }}
        onMystery={() => {
          if (saved.coins < MYSTERY_PRICE) return null;
          track('shop_buy', { item: 'mystery', coins: MYSTERY_PRICE });
          const prize = openMystery(Math.random, {
            shieldsFull: saved.shields >= MAX_SHIELDS,
            unownedThemes: THEMES.filter((t) => t.price > 0 && !saved.owned.includes(t.id)).map((t) => t.id),
            unownedStyles: TOWER_STYLES.filter((t) => t.price > 0 && !saved.owned.includes(t.id)).map((t) => t.id),
          });
          setSaved((s) => ({
            ...s,
            coins: s.coins - MYSTERY_PRICE + (prize.kind === 'coins' ? prize.amount : 0),
            shields: s.shields + (prize.kind === 'shield' ? 1 : 0),
            ...(prize.kind === 'theme' && { owned: [...s.owned, prize.id], theme: prize.id }),
            ...(prize.kind === 'style' && { owned: [...s.owned, prize.id], towerStyle: prize.id }),
          }));
          return prize;
        }}
        onShield={() => {
          if (saved.coins < SHIELD_PRICE || saved.shields >= MAX_SHIELDS) return;
          track('shop_buy', { item: 'shield', coins: SHIELD_PRICE });
          sfx.power();
          setSaved((s) => ({ ...s, coins: s.coins - SHIELD_PRICE, shields: s.shields + 1 }));
        }}
        tabs={tabs}
      />
    );
  }

  if (screen.name === 'badges') {
    return (
      <>
        {pastLayer}
        <Badges
          saved={saved}
          tabs={tabs}
          onSetting={changeSetting}
          notif={notif}
          onRestore={() => restoreInto(setSaved)}
          onPast={(day) => setPastSheet({ day })}
        />
      </>
    );
  }

  return (
    <>
      {pastLayer}
      <Home
        saved={saved}
        onBadges={() => setScreen({ name: 'badges' })}
        onCity={() => setScreen({ name: 'city' })}
        onRewards={() => setScreen({ name: 'rewards' })}
        onShop={() => setScreen({ name: 'shop' })}
        onWelcome={() => {
          sfx.chest('epic');
          setSaved((s) => ({ ...s, coins: s.coins + s.welcomeGift, welcomeGift: 0 }));
        }}
        onShared={() => shared('home').length}
        streakSave={todaySave && { offer: todaySave, lost: todayLost, onSave: () => saveStreak(today, todaySave.via, todayLost) }}
        onClimb={startClimb}
        onResumeAnytime={() => {
          const a = saved.anytimeTower;
          if (a) setScreen({ name: 'play', kind: 'tower', seed: a.seed, minutes: null, challenge: a.challenge });
        }}
        tabs={tabs}
        today={today}
        update={update}
        challenge={challenge}
        gift={gift && { ...gift, check: checkGift(gift, today, saved.giftCollected, saved.installId) }}
        onGift={collectGift}
        onDecline={dropChallenge}
        onStart={start}
        onDaily={startDaily}
        onPast={() => setPastSheet({})}
      />
    </>
  );
}
