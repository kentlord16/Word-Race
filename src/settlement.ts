import { addMisses } from './rescue';
import { gemProgress } from './gems';
import { settleRally } from './rally';
import { raceSplits } from './racePace';
import { opponentFor, eligibleSprint } from './competition';
import { type Challenge, type Result, DAILY_FLOORS, MAX_SHIELDS, NO_BOOST, SHIELD_PRICE, bestStreakOf, compareScores, dailyNumber, goalOf, scoreOf, streakOf } from './game';
import { type Saved, bestKey } from './store';
import { type Badge, type Progress as BadgeProgress, addGame, newlyEarned } from './badges';
import { levelOf, xpForGame } from './levels';
import { addToMissions, freshMissions } from './missions';
import { CLIMB_RECORD_COINS, withExtras, coinsForGame, streakPrizeFor } from './rewards';
import { LEVELS_PER_DISTRICT, addLife, levelCoins, settleStreak, starTotal } from './campaign';
import { addRival } from './rivals';
import { currentEvent, pointsFor, themeFor } from './events';
import { jarAfter } from './monetize';
import { addToBook, bookPrize, pagesCrossed } from './book';
import { fullMonths, keepBest, pastTops } from './past';

export const progressOf = (s: Saved, day = dailyNumber()): BadgeProgress => ({
  stats: s.stats,
  solved: s.solved,
  best: s.best,
  bestStreak: bestStreakOf(s.history),
  city: {
    stars: Object.values(s.city.stars).reduce((a, b) => a + b, 0),
    cleared: Object.keys(s.city.stars).length,
    bosses: Object.keys(s.city.stars).filter((n) => +n % LEVELS_PER_DISTRICT === 0).length,
    hotBest: s.city.hotBest ?? 0,
  },
  past: { tops: pastTops(s.past), months: fullMonths(s.history, s.past, day) },
});

/** Record any badges the player has now earned; returns the saved data and what's new. */
export function award(s: Saved, today: number): [Saved, Badge[]] {
  const fresh = newlyEarned(progressOf(s, today), s.badges);
  if (!fresh.length) return [s, []];
  return [{ ...s, badges: { ...s.badges, ...Object.fromEntries(fresh.map((b) => [b.id, today])) } }, fresh];
}

/** Calculate one finished game without mutating the save, calling the clock, or playing effects. */
export function settleGame(saved: Saved, result: Result, from: Challenge | null, today: number, now: number, freeLevel = false) {
  const score = scoreOf(result);
  const missions = saved.missions?.day === today ? saved.missions : freshMissions(today);
  const key = result.endless ? 'climb' : result.minutes && !result.daily ? bestKey(result.kind, result.minutes) : null;
  const best = key ? saved.best[key] : undefined;
  const newBest = !!key && score.solved > 0 && (!best || compareScores(score, best) > 0);
  const dailyTower = !!result.daily && result.kind === 'tower';
  const dailyRace = !!result.daily && result.kind === 'race';
  const raceHistory = dailyRace ? { ...saved.raceHistory, [result.daily!]: score.solved } : saved.raceHistory;
  const otherDailyDone = dailyTower ? saved.dailyRace?.day === result.daily : dailyRace && !!saved.dailyTower?.done && saved.dailyTower.day === result.daily;

  const won = !!from && compareScores(score, from) > 0;
  // A fallen daily tower spends a shield, if one is held and there's a streak to save.
  const shieldUsed = dailyTower && score.solved < DAILY_FLOORS && saved.shields > 0 && streakOf(saved.history, result.daily!) > 0;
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
  const rally = settleRally(saved, result, today);
  const gems = gemProgress(saved.rally, today, result.endedEarly || result.gaveUp ? [] : result.boards);
  const extraParts = [
    { label: 'Daily gems', coins: gems.pay },
    { label: 'Word book', coins: bookPay },
    { label: 'New best height', coins: recordPay },
  ].filter((p) => p.coins > 0);
  const baseCoins = extraParts.length
    ? { total: gameCoins.total + bookPay + recordPay + gems.pay, parts: [...gameCoins.parts, ...extraParts] }
    : gameCoins;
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
      cityHeld: null,
      city: {
        ...saved.city,
        ...settleStreak(stake, cleared),
        hotBest: Math.max(saved.city.hotBest ?? 0, cleared ? stake + 1 : 0),
        ...(cleared && { ...(freeLevel ? {} : addLife(saved.city, now)), stars: { ...saved.city.stars, [levelN]: Math.max(prevStars, result.stars ?? 1) } }),
      },
    }),
    xp: saved.xp + xp.total,
    coins: saved.coins + coins.total,
    jar: jarAfter(saved.jar, score.solved),
    book: added.book,
    missions: missionsAfter,
    rescue: addMisses(saved.rescue, result),
    ...rally,
    rally: { ...rally.rally, gems: gems.words },
    ...(from && !from.random && { rivals: addRival(saved.rivals, from, score, today) }),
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
    ...(newBest && result.minutes && { raceSplits: { ...saved.raceSplits, [result.minutes]: raceSplits(result) } }),
    ...(eligibleSprint(result) && { lastSprint: result, lastSprintOpponent: opponentFor(saved, result.seed, 3, from) }),
    ...(dailyRace && { dailyRaceHeld: null, dailyRace: { day: result.daily!, solved: score.solved, result,
      opponent: opponentFor(saved, result.seed, result.minutes!, from) } }),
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
  const updated: Saved = {
    ...withBadges,
    coins: withBadges.coins + allCoins.total - coins.total,
    shields: withBadges.shields + shieldsIn,
  };
  const summary = {
    result, challenge: from, newBest, best, badges, xp, xpBefore: saved.xp, coins: allCoins, completed,
    event: { before: ev.points, ...evGain }, jar: { before: saved.jar, after: next.jar },
    fresh: added.fresh, bookSize: Object.keys(added.book).length, bookPages, fullMonth,
    ...(prize && { streakPrize: { days: prize.days, coins: prizeCoins, shields: shieldsIn } }),
    ...(levelN && {
      hot: { streak: next.city.streak ?? 0, lost: cleared ? 0 : stake },
      chest: { before: starTotal(saved.city.stars), after: starTotal(next.city.stars), opened: saved.city.chests ?? 0 },
    }),
  };
  return { updated, summary, cleared, won, dailyTower };
}
