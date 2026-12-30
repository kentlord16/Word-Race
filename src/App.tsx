import { saveFriend } from './friends';
import { recordRescue } from './rescueReview';
import type { DailyPair } from './sharing';
import { removeRescue } from './rescue';
import { claimRally, rallyReady } from './rally';
import { opponentFor, type Standing } from './competition';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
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
  dailyNumber,
  dailySeed,
  decodeChallenge,
  newSeed,
  scoreOf,
  MAX_SHIELDS,
  SHIELD_PRICE,
  streakOf,
} from './game';
import { type Badge, closestBadges } from './badges';
import { type XpGain, levelOf } from './levels';
import { ALL_DONE_BONUS, allClaimed, freshMissions, isDone, missionsFor } from './missions';
import {
  BADGE_COINS,
  type CoinGain,
  bonusFloorFor,
  levelUpCoins,
  type StreakSaveOffer,
  streakSaveOffer,
  type StreakPrize,
} from './rewards';
import {
  LEVEL_COUNT,
  LIFE_COINS,
  LIFE_PRICE,
  MAX_LIVES,
  addLife,
  districtOf,
  livesNow,
  levelFor,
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
import { ownsStyle, styleOf, TOWER_STYLES } from './towerStyles';
import { GIFT_SEND_COINS, checkGift, decodeGift, encodeGift } from './gifts';
import { MILESTONES, claimable, currentEvent, prizeText } from './events';
import { type NotifPermission, askNotificationPermission, isNative, notificationPermission, requestReview, scheduleReminders, shareBase, shareLink } from './native';
import { planReminders, reminderAskDue } from './reminders';
import {
  priceOf,
  buy,
  clubExpiry,
  clubMonthsOwed,
  restorePurchases,
  reviewDue,
  storeAvailable,
  track,
} from './monetize';
import { grant } from './editions';
import { BREAK_WINDOW, cityWin, playDay } from './cityBreaks';
import { connectStore, currentSponsor, type Sponsor } from './nativeStore';
import { CityBreak } from './screens/CityBreak';
import { syncGameCenter } from './gameCenter';
import { updateWidget } from './widget';
import { withTransition } from './fx';
import { buyStyleSet } from './styleSets';
import { WORDS_VERSION } from './words/answers';
import { Play, type Progress } from './Play';
import { setHapticsEnabled, setSoundEnabled, sfx } from './sound';
import { setMusicEnabled } from './music';
import { type Saved, bestKey, load, save } from './store';
import { award, settleGame } from './settlement';
import { dailyGoal, nextGoal } from './journey';
import { arrive, nextTower, replayLabel, resumeFloor } from './session';
import { progressOf, TabBar } from './screens/shared';
import { Duel } from './screens/Duel';
import { Home } from './screens/Home';
import { Rewards } from './screens/Rewards';
import { Badges } from './screens/Profile';
import { Shop } from './screens/Shop';
import { Done } from './screens/Results';
import { createPortal } from 'react-dom';
import { monthProgress, pastCost, pastToClimb } from './past';
import { PastSheet } from './screens/PastTowers';

type CityPlacement = Sponsor & { started: number; day: number };

type Screen =
  | { name: 'duel' }
  | { name: 'home' }
  | { name: 'play'; personalGoal?: number; kind: Kind; seed: string; minutes: Minutes | null; challenge: Challenge | null; daily?: number; past?: number; level?: number; free?: boolean; boosted?: boolean; endless?: boolean }
  | { name: 'city'; open?: number }
  | { name: 'done'; opponent?: ReturnType<typeof opponentFor>; personalGoal?: number; result: Result; challenge: Challenge | null; newBest: boolean; best?: Score; badges: Badge[]; xp: XpGain; xpBefore: number; coins: CoinGain; completed: number[]; event: { before: number; points: number; bonus: number }; sponsor?: CityPlacement; fresh: string[]; bookSize: number; bookPages: number[]; streakPrize?: StreakPrize; fullMonth?: boolean; hot?: { streak: number; lost: number }; chest?: { before: number; after: number; opened: number } }
  | { name: 'badges' }
  | { name: 'rewards' }
  | { name: 'shop'; styles?: boolean };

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
  if (!storeAvailable()) return 'The store is unavailable. Your saved items are still yours.';
  const ids = await restorePurchases();
  if (!ids) return "Couldn't reach the store. Try again in a moment.";
  const expiry = await clubExpiry();
  setSaved((s) => {
    const next = grant(s, ids);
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

export function App() {
  // Badges already earned before they existed (or on another version) are recorded quietly.
  const [saved, setSaved] = useState(() => {
    const day = dailyNumber();
    const s = award(grant(load(), []), day)[0];
    return arrive({ ...s, installId: s.installId || newSeed() + newSeed() }, day);
  });
  const currentSave = useRef(saved);
  currentSave.current = saved;
  const [screen, setScreen] = useState<Screen>({ name: 'home' });
  const playedOnce = saved.games >= 1;
  const badgeCount = Object.keys(saved.badges).length;
  useEffect(() => {
    if (screen.name === 'home' && playedOnce) void syncGameCenter(progressOf(saved));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen.name, playedOnce, saved.games, badgeCount]);
  // Every screen opens at its top (Tower City then centres your level itself).
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [screen]);

  // Pick up Tower Club renewals the store has charged for since the last visit.
  useEffect(() => {
    const sync = async () => {
      if (!isNative() || document.hidden) return;
      const ids = await connectStore();
      if (!storeAvailable()) return;
      const expiry = await clubExpiry();
      setSaved(s => {
        const next = grant(s, ids ?? []);
        const months = expiry ? clubMonthsOwed(next.clubUntil, expiry, Date.now()) : 0;
        return months && expiry ? grantClub(next, months, expiry) : { ...next };
      });
    };
    void sync();
    document.addEventListener('visibilitychange', sync);
    window.addEventListener('online', sync);
    track('app_open', { games: saved.games, streak: streakOf(saved.history, dailyNumber()), native: isNative() });
    return () => {
      document.removeEventListener('visibilitychange', sync);
      window.removeEventListener('online', sync);
    };
  }, []);
  const [ranking, setRanking] = useState<{ day: number; standing: Standing }>();
  const onRank = (day: number, standing: Standing) => setRanking({ day, standing });
  const [challenge, setChallenge] = useState(() => decodeChallenge(location.hash));
  // The past towers sheet (the calendar of daily towers to catch up on), open over Home, Profile or results.
  const [pastSheet, setPastSheet] = useState<{ day?: number } | null>(null);
  const [gift, setGift] = useState(() => decodeGift(location.hash));

  useEffect(() => {
    save(saved);
  }, [saved]);

  // Drafts save on each keystroke. Reconfigure audio only when settings change.
  useEffect(() => {
    document.documentElement.dataset.theme = saved.theme;
    setSoundEnabled(saved.sound);
    setMusicEnabled(saved.sound && saved.music);
    setHapticsEnabled(saved.haptics);
  }, [saved.theme, saved.sound, saved.music, saved.haptics]);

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

  useEffect(() => {
    const onShow = () => {
      if (!document.hidden) void notificationPermission().then(setNotif);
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
  // A daily already on screen belongs to its starting day. Let it finish before spending a
  // shield on that date. A warm resume should otherwise behave just like a cold launch.
  const liveDaily = screen.name === 'play' && screen.kind === 'tower' ? screen.daily : undefined;
  useLayoutEffect(() => {
    if (!liveDaily || liveDaily >= today) setSaved((s) => arrive(s, today));
  }, [today, liveDaily]);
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
    if (from?.daily && from.daily >= today) {
      if (from.daily === today) startDaily(kind, from);
      return;
    }
    // One saved anytime tower (and one Sky Climb) at a time: say so before a challenge replaces it.
    const saved_ = from?.endless ? saved.climb : saved.anytimeTower;
    if (kind === 'tower' && from && saved_ && saved_.seed !== from.seed) {
      const floor = scoreOf(saved_).solved + 1;
      if (!window.confirm(`This challenge will replace your saved ${from.endless ? 'Sky Climb' : 'tower'} (floor ${floor}). Start it?`)) return;
    }
    if (challenge) dropChallenge();
    if (saved.kind !== kind) update({ kind });
    if (from?.endless) {
      setScreen({ name: 'play', kind: 'tower', seed: from.seed, minutes: null, challenge: from, endless: true });
      return track('game_start', { kind: 'climb', challenge: true });
    }
    // Towers have no clock; races always do.
    setScreen({ name: 'play', kind, seed: from?.seed ?? newSeed(), minutes: kind === 'tower' ? null : (minutes ?? saved.minutes), challenge: from });
    track('game_start', { kind, challenge: !!from });
  }

  function playAnytime(target?: number) {
    const next = nextTower(saved.anytimeTower, newSeed);
    setScreen({ name: 'play', kind: 'tower', minutes: null, seed: next.seed, challenge: next.challenge,
      personalGoal: saved.anytimeTower ? saved.anytimeTower.personalGoal : target });
    track('game_start', { kind: 'tower', resumed: next.resumed, challenge: !!next.challenge });
  }

  function startFromHome(kind: Kind, minutes: Minutes | null, from: Challenge | null = null) {
    const held = saved.anytimeTower;
    if (kind === 'tower' && !from && held &&
      !window.confirm(`Start over? This replaces your saved ${held.challenge ? 'challenge' : 'tower'} on floor ${resumeFloor(held)}.`)) return;
    start(kind, minutes, from);
  }

  /** A Sky Climb: picks up the one left part-way, or starts a new one. */
  function startClimb() {
    if (challenge) dropChallenge();
    setScreen({ name: 'play', kind: 'tower', seed: saved.climb?.seed ?? newSeed(), minutes: null, challenge: saved.climb?.challenge ?? null, endless: true });
    track('game_start', { kind: 'climb', resumed: !!saved.climb });
  }

  /** Start a Tower City level: costs a life (refunded if you clear it). */
  function startLevel(n: number, boost = false): boolean {
    const held = saved.cityHeld;
    if (held?.level === n) {
      track('level_start', { level: n, streak: saved.city.stake ?? 0, boosted: held.boosted, resumed: true });
      setScreen({ name: 'play', kind: 'tower', seed: `lvl${n}`, minutes: null, challenge: null, level: n, free: held.free, boosted: held.boosted });
      return true;
    }
    // Unlimited lives: the level costs nothing, so clearing it gives nothing back either.
    const free = unlimitedLives(saved.city, Date.now());
    const spent = free ? livesNow(saved.city, Date.now()) : spendLife(saved.city, Date.now());
    if (!spent) {
      // Out of lives: the map opens on this level's sheet, with the ways to get one back.
      setScreen({ name: 'city', open: n });
      return false;
    }
    if (held && !window.confirm(`Starting level ${n} ends your saved climb on level ${held.level}. You’ll lose progress on that level and any hot streak. Start level ${n}?`)) return false;
    // A head start bought on the level sheet is paid for as the level starts.
    const boosted = boost && saved.coins >= HEAD_START_PRICE;
    if (boosted) track('shop_buy', { item: 'head_start', coins: HEAD_START_PRICE });
    // The hot streak rides on this level: it comes back plus one if the level is cleared.
    setSaved((s) => ({
      ...s,
      cityHeld: null,
      coins: s.coins - (boosted ? HEAD_START_PRICE : 0),
      city: { ...s.city, ...spent, ...stakeStreak(s.city.streak ?? 0) },
    }));
    track('level_start', { level: n, streak: saved.city.streak ?? 0, boosted, resumed: false });
    setScreen({ name: 'play', kind: 'tower', seed: `lvl${n}`, minutes: null, challenge: null, level: n, free, boosted });
    return true;
  }

  function startDaily(kind: Kind, from?: Challenge) {
    const tower = saved.dailyTower?.day === today ? saved.dailyTower : null;
    const heldRace = saved.dailyRaceHeld?.day === today ? saved.dailyRaceHeld : null;
    if (kind === 'race' ? saved.dailyRace?.day === today : tower?.done) return;
    if (challenge) dropChallenge();
    if (saved.kind !== kind) update({ kind });
    if (from) saveFriend(from, kind, today, saved.name);
    track('game_start', { kind, daily: true, resumed: !!(kind === 'tower' ? tower : heldRace) });
    setScreen({
      name: 'play',
      kind,
      seed: dailySeed(kind, today),
      personalGoal: kind === 'tower' ? dailyGoal(saved.history[today - 1]) : undefined,
      minutes: kind === 'race' ? DAILY_RACE_MINUTES : null,
      challenge: from ?? (kind === 'tower' ? tower : heldRace)?.challenge ?? null,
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
    const settledAt = Date.now();
    const { updated: next, summary, cleared, won, dailyTower } = settleGame(saved, result, from, today, settledAt, freeLevel);
    let sponsor: CityPlacement | undefined;
    if (cleared && result.kind === 'tower' && result.level && !from && !result.daily && !result.past && !result.endless) {
      const ready = document.visibilityState === 'visible' && priceOf('remove_ads') ? currentSponsor() : undefined;
      const day = dailyNumber();
      const decision = cityWin(saved.cityPace, day, settledAt, saved.lastInterstitial,
        hasNoAds(saved) || freeLevel || unlimitedLives(saved.city, settledAt),
        !!ready && ready.until >= settledAt + BREAK_WINDOW);
      next.cityPace = decision.pace;
      if (decision.due && ready) {
        // Persist all earned progress and a conservative reservation before
        // showing any commercial content. A failed write skips this break.
        next.lastInterstitial = settledAt + BREAK_WINDOW;
        if (save(next)) sponsor = { ...ready, started: settledAt, day };
      }
    }
    const { bookPages, streakPrize, newBest } = summary;
    if (bookPages.length) track('book_page', { words: bookPages[bookPages.length - 1] });
    if (streakPrize) track('streak_prize', { days: streakPrize.days });
    setSaved(next);
    if (!(result.kind === 'tower' && score.solved < goalOf(result)) || newBest) sfx.finish();
    setScreen({ name: 'done', ...summary, sponsor, opponent: result.minutes ? opponentFor(saved, result.seed, result.minutes, from) : undefined, personalGoal: screen.name === 'play' ? screen.personalGoal : undefined });

    // A big win is the moment to ask for a rating — once the celebration has played.
    // (Not when the results are about to ask about reminders: one question at a time.)
    const askingReminders = dailyTower && reminderAskDue({ permission: notif, enabled: saved.reminders, asks: saved.reminderAsks, lastDay: saved.reminderAskDay, today });
    const happy = !sponsor && !askingReminders && ((dailyTower && score.solved >= DAILY_FLOORS) || (cleared && (result.stars ?? 0) >= 3) || won || newBest);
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

  /** A shield or earned coins can protect the streak after a fall. */
  async function saveStreak(day: number, via: StreakSaveOffer['via'], lost: number): Promise<boolean> {
    setSaved((s) => {
      if (s.history[day]?.shielded || (via === 'coins' && s.coins < SHIELD_PRICE) || (via === 'shield' && s.shields < 1)) return s;
      return {
        ...s,
        coins: s.coins - (via === 'coins' ? SHIELD_PRICE : 0),
        shields: s.shields - (via === 'shield' ? 1 : 0),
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
    const latest = currentSave.current;
    const [next, badges] = award({ ...latest, stats: { ...latest.stats, shares: latest.stats.shares + 1 } }, today);
    setSaved({ ...next, coins: next.coins + badges.length * BADGE_COINS });
    return badges;
  }

  // Today's daily tower fell on a streak with no shield held: it can still be saved, today only.
  const todayResult = saved.history[today];
  const todayLost = todayResult && !todayResult.top ? streakOf(withoutDay(saved.history, today), today) : 0;
  const todaySave =
    todayResult && !todayResult.top && !todayResult.shielded
      ? streakSaveOffer({ lost: todayLost, shields: saved.shields, coins: saved.coins, price: SHIELD_PRICE })
      : null;

  const { dailyTower, dailyRace, towerStyle, history: towerHistory } = saved;
  const dailyPair = useMemo<DailyPair | undefined>(() => {
    if (!dailyTower?.done || dailyTower.day !== today || dailyRace?.day !== today || dailyRace.result?.daily !== today) return;
    const standing = ranking?.day === today ? ranking.standing : undefined;
    return {
      tower: { kind: 'tower', seed: dailySeed('tower', today), minutes: null, daily: today,
        boards: dailyTower.boards, powers: dailyTower.powers },
      race: dailyRace.result,
      opponent: dailyRace.opponent?.source === 'friend' ? dailyRace.opponent : standing?.opponent ?? dailyRace.opponent,
      field: standing?.field,
      towerStyle: styleOf(towerStyle),
      streak: streakOf(towerHistory, today),
    };
  }, [dailyTower, dailyRace, today, ranking, towerStyle, towerHistory]);

  const pastLayer =
    pastSheet &&
    createPortal(<PastSheet saved={saved} today={today} day={pastSheet.day} onStart={startPast} onClose={() => setPastSheet(null)} />, document.body);

  if (screen.name === 'duel') {
    return <Duel onHome={() => setScreen({ name: 'home' })} sound={saved.sound} onToggleSound={() => update({ sound: !saved.sound })} />;
  }

  if (screen.name === 'play') {
    const climb = screen.kind === 'tower';
    const dailyTower = climb && !!screen.daily;
    const dailyRace = !climb && !!screen.daily;
    const endless = climb && !!screen.endless;
    const pastDay = climb ? screen.past : undefined;
    const anytime = climb && !screen.daily && !screen.level && !endless && !pastDay;
    const lv = screen.level ? levelFor(screen.level) : null;
    const resume = lv && saved.cityHeld?.level === lv.n
      ? saved.cityHeld
      : dailyRace && saved.dailyRaceHeld?.day === screen.daily
      ? saved.dailyRaceHeld
      : dailyTower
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
    const fresh = resume && resume.words !== WORDS_VERSION ? { ...resume, guesses: [], draft: '', boost: NO_BOOST } : resume;
    return (
      <Play
        gemDay={today}
        rally={saved.rally}
        towerStyle={saved.towerStyle}
        opponent={screen.minutes ? opponentFor(saved, screen.seed, screen.minutes, screen.challenge) : undefined}
        key={screen.seed}
        personalGoal={screen.personalGoal}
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
        allowContinue={climb && !dailyTower && !pastDay && !screen.challenge}
        onAttempt={saved.cityPace.first === null ? () => {
          const day = dailyNumber();
          setSaved(s => ({ ...s, cityPace: playDay(s.cityPace, day) }));
        } : undefined}
        bonusFloor={dailyTower ? bonusFloorFor(screen.daily!) : pastDay ? bonusFloorFor(pastDay) : undefined}
        oneShot={climb}
        resume={fresh ?? undefined}
        daily={!!screen.daily}
        shieldReady={dailyTower && saved.shields > 0 && streakOf(saved.history, today) > 0}
        onSave={
          lv
            ? (p: Progress) => update({ cityHeld: { level: lv.n, words: WORDS_VERSION, free: !!screen.free, boosted: !!screen.boosted, ...p } })
            : dailyRace
            ? (p: Progress) => update({ dailyRaceHeld: { words: WORDS_VERSION, day: screen.daily!, challenge: screen.challenge ?? undefined, ...p } })
            : dailyTower
            ? (p: Progress) => update({ dailyTower: { words: WORDS_VERSION, day: screen.daily!, challenge: screen.challenge ?? undefined, ...p, done: false } })
            : anytime
              ? (p: Progress) => update({ anytimeTower: { words: WORDS_VERSION, seed: screen.seed, challenge: screen.challenge, personalGoal: screen.personalGoal, ...p } })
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
    const ad = screen.sponsor;
    const cityBreak = ad && result.level ? (
      <CityBreak sponsor={ad} started={ad.started}
        eligible={() => !hasNoAds(currentSave.current) && !!priceOf('remove_ads') &&
          dailyNumber() === ad.day && !unlimitedLives(currentSave.current.city, Date.now()) &&
          currentSponsor()?.brand === ad.brand}
        onClose={(shown) => {
          if (shown) {
            const at = Date.now();
            setSaved(s => ({ ...s, lastInterstitial: at, cityPace: { ...s.cityPace, seen: true } }));
            track('ad_interstitial', { level: result.level });
          }
          setScreen(s => s === screen ? { ...screen, sponsor: undefined } : s);
        }} />
    ) : null;
    const aim = nextGoal(result, !!saved.anytimeTower || !!screen.challenge);
    // After collecting a stamp, the other mode is one tap away. Never
    // spend a City life or replace a held game to finish the pair.
    const rally = saved.rally?.day === today ? saved.rally : null;
    const pair = rally?.tower && !rally.race
      ? saved.dailyRace?.day === today
        ? { label: 'Try a 3-minute sprint', play: () => start('race', 3) }
        : { label: saved.dailyRaceHeld?.day === today ? 'Resume daily race' : 'Play daily race · 3 min', play: () => startDaily('race') }
      : rally?.race && !rally.tower
        ? saved.dailyTower?.day === today && saved.dailyTower.done
          ? { label: saved.anytimeTower ? 'Resume my tower' : 'Play an anytime tower', play: () => playAnytime() }
          : { label: saved.dailyTower?.day === today ? 'Resume daily tower' : 'Play daily tower', play: () => startDaily('tower') }
        : undefined;
    const morePast = !!result.past && pastToClimb(today, saved.history, saved.past).length > 0;
    const finalLevel = result.level === LEVEL_COUNT && scoreOf(result).solved >= goalOf(result);
    const nextBadge = closestBadges(progressOf(saved), saved.badges)[0];
    const againMinutes = result.minutes && !result.daily ? result.minutes : saved.minutes;
    const lostStreak = result.daily && result.kind === 'tower' ? streakOf(withoutDay(saved.history, result.daily), result.daily) : 0;
    const saveOffer = result.daily === today && result.kind === 'tower' ? todaySave : null;
    return (
      <>
        {pastLayer}
        <Done
          {...screen}
          cityBreak={cityBreak}
          dailyPair={result.daily === today ? dailyPair : undefined}
          rescue={saved.rescue}
          onRescued={word => setSaved(s => ({ ...s, rescue: removeRescue(s.rescue, word), rescueReviews: recordRescue(s.rescueReviews, word, dailyNumber()) }))}
          standing={result.daily === ranking?.day ? ranking?.standing : undefined}
          onRank={onRank}
          pair={pair}
          onMatch={c => start('race', 3, c)}
          rally={saved.rally}
          onClaimRally={() => setSaved(s => claimRally(s, today))}
          games={saved.games}
          aim={aim}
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
          againLabel={aim ? `Clear floor ${aim}` : replayLabel(result, saved.anytimeTower, morePast, againMinutes)}
          onAgain={() =>
              finalLevel ? startClimb() : result.level
                ? scoreOf(result).solved >= goalOf(result)
                  ? // Cleared: back to the map, where the next level unlocks and its sheet opens.
                    setScreen({ name: 'city', open: Math.min(LEVEL_COUNT, result.level + 1) })
                  : void startLevel(result.level)
                : result.endless
                  ? startClimb()
                  : morePast
                    ? setPastSheet({})
                    : result.kind === 'tower' ? playAnytime(aim) : start(result.kind, againMinutes)
          }
          onHome={() => setScreen(result.level ? { name: 'city' } : { name: 'home' })}
        />
      </>
    );
  }

  // The tabs share a bottom bar; a dot marks rewards waiting to be collected, or a full star chest on the map.
  const rewardsWaiting = rallyReady(saved.rally, today) ||
    saved.lastSpin !== today ||
    claimable(event).length > 0 || missions.claimed.some((c, i) => !c && isDone(missions, i)) || (allClaimed(missions) && !missions.bonusClaimed);
  const tabs = (
    <TabBar current={screen.name} dots={{ rewards: rewardsWaiting, city: starChest(starTotal(saved.city.stars), saved.city.chests ?? 0).ready > 0 }} onGo={(name) => name !== screen.name && withTransition(() => setScreen({ name } as Screen))} />
  );
  const onSpin = (coins: number, xp: number, bonus = false) =>
    setSaved((s) => {
      // The free spin once a day; a legacy Club spin once more.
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
        held={saved.cityHeld?.level}
        onPlay={startLevel}
        onShown={(n) => setSaved((s) => ({ ...s, city: { ...s.city, shown: Math.max(n, s.city.shown ?? 0) } }))}
        onGift={sendGift}
        removePrice={saved.cityPace.seen && !hasNoAds(saved) && currentSponsor() ? priceOf('remove_ads') : undefined}
        onRemoveAds={() => setScreen({ name: 'shop', styles: true })}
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
        onEquipRally={id => { if (saved.owned.includes(id)) update({ towerStyle: id }); }}
        onClaimRally={() => setSaved(s => claimRally(s, today))}
        saved={saved}
        today={today}
        missions={missions}
        onClaim={claimMission}
        event={event}
        onClaimEvent={claimEvent}
        onSpin={onSpin}
        club={saved.clubUntil > Date.now()}
        onEarnBonusSpin={() => Promise.resolve(saved.clubUntil > Date.now())}
        tabs={tabs}
      />
    );
  }

  if (screen.name === 'shop') {
    return (
      <Shop
        showStyles={screen.styles}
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
          if (!TOWER_STYLES.includes(t)) return;
          if (saved.coins < t.price || saved.owned.includes(t.id)) return;
          track('shop_buy', { item: t.id, coins: t.price });
          sfx.chest('epic');
          setSaved((s) => ({ ...s, coins: s.coins - t.price, owned: [...s.owned, t.id], towerStyle: t.id }));
        }}
        onEquipStyle={(t) => { if (ownsStyle(saved.owned, t)) update({ towerStyle: t.id }); }}
        onRestore={() => restoreInto(setSaved)}
        onPurchase={async (p) => {
          if (saved.owned.includes(p.style) || (p.id === 'remove_ads' && (hasNoAds(saved) || !currentSponsor()))) return false;
          if (!(await buy(p.id))) {
            // A store can finish a payment after its sheet has closed.
            const ids = await connectStore();
            if (ids) setSaved(s => grant(s, ids));
            return !!ids?.includes(p.id);
          }
          sfx.chest('jackpot');
          setSaved((s) => grant(s, [p.id]));
          return true;
        }}
        onBuySet={(offer) => {
          if (buyStyleSet(saved, offer) === saved) return;
          track('shop_buy', { item: 'set:' + offer.id, coins: offer.price });
          sfx.chest('epic');
          setSaved(s => buyStyleSet(s, offer));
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
        dailyPair={dailyPair}
        onDuel={() => setScreen({ name: 'duel' })}
        onImport={(from) => { setChallenge(from); window.scrollTo(0, 0); }}
        standing={today === ranking?.day ? ranking.standing : undefined}
        onRank={onRank}
        saved={saved}
        onBadges={() => setScreen({ name: 'badges' })}
        onCity={() => saved.cityHeld ? startLevel(saved.cityHeld.level) : setScreen({ name: 'city' })}
        onFirstLevel={() => startLevel(1)}
        onRewards={() => setScreen({ name: 'rewards' })}
        onShop={() => setScreen({ name: 'shop' })}
        onWelcome={() => {
          sfx.chest('epic');
          setSaved((s) => ({ ...s, coins: s.coins + s.welcomeGift, welcomeGift: 0 }));
        }}
        onShared={() => shared('home').length}
        streakSave={todaySave && { offer: todaySave, lost: todayLost, onSave: () => saveStreak(today, todaySave.via, todayLost) }}
        onClimb={startClimb}
        onResumeAnytime={() => playAnytime()}
        tabs={tabs}
        today={today}
        update={update}
        challenge={challenge}
        gift={gift && { ...gift, check: checkGift(gift, today, saved.giftCollected, saved.installId) }}
        onGift={collectGift}
        onDecline={dropChallenge}
        onStart={startFromHome}
        onDaily={startDaily}
        onPast={() => setPastSheet({})}
      />
    </>
  );
}
