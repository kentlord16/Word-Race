import { type CSSProperties, type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import {
  type Board,
  type Challenge,
  DAILY_FLOORS,
  DAILY_LENGTHS,
  DAILY_RACE_MINUTES,
  type DayResult,
  KINDS,
  type Kind,
  MODES,
  type Minutes,
  NO_BOOST,
  POWER_UPS,
  type Result,
  type Score,
  TOWER_LENGTHS,
  bestStreakOf,
  compareScores,
  dailyNumber,
  dailySeed,
  decodeChallenge,
  encodeChallenge,
  newSeed,
  scoreOf,
  shareText,
  shieldMissedDays,
  MAX_SHIELDS,
  SHIELD_PRICE,
  streakOf,
  unit,
} from './game';
import {
  BADGES,
  type Badge,
  GROUPS,
  type Progress as BadgeProgress,
  addGame,
  closestBadges,
  isEarned,
  newlyEarned,
  nextStreakTarget,
} from './badges';
import { type XpGain, levelOf, xpForGame } from './levels';
import { ALL_DONE_BONUS, type MissionState, addToMissions, allClaimed, defOf, freshMissions, isDone, missionsFor } from './missions';
import { shareCard } from './shareCard';
import { THEMES, type Theme } from './themes';
import { BADGE_COINS, type CoinGain, POWER_PRICE, WHEEL, bonusFloorFor, levelUpCoins, withExtras, coinsForGame, spinBonusFor, spinWheel } from './rewards';
import { Play, type Progress } from './Play';
import { setSoundEnabled, sfx } from './sound';
import { type DailyTower, type Saved, bestKey, load, save } from './store';

type Screen =
  | { name: 'home' }
  | { name: 'play'; kind: Kind; seed: string; minutes: Minutes | null; challenge: Challenge | null; daily?: number }
  | { name: 'done'; result: Result; challenge: Challenge | null; newBest: boolean; best?: Score; badges: Badge[]; xp: XpGain; xpBefore: number; coins: CoinGain; completed: number[] }
  | { name: 'badges' }
  | { name: 'rewards' }
  | { name: 'shop' };

const progressOf = (s: Saved): BadgeProgress => ({
  stats: s.stats,
  solved: s.solved,
  best: s.best,
  bestStreak: bestStreakOf(s.history),
});

/** Record any badges the player has now earned; returns the saved data and what's new. */
function award(s: Saved, today: number): [Saved, Badge[]] {
  const fresh = newlyEarned(progressOf(s), s.badges);
  if (!fresh.length) return [s, []];
  return [{ ...s, badges: { ...s.badges, ...Object.fromEntries(fresh.map((b) => [b.id, today])) } }, fresh];
}

const KIND_INFO: Record<Kind, { title: string; icon: string; blurb: string }> = {
  tower: { title: 'Tower', icon: '🏗️', blurb: 'An anytime climb: 7 floors, 3 to 9 letters, no clock. Fresh words every time.' },
  race: { title: 'Race', icon: '⚡', blurb: 'Five-letter words, as many as you can crack.' },
};

export function App() {
  // Badges already earned before they existed (or on another version) are recorded quietly.
  const [saved, setSaved] = useState(() => {
    const day = dailyNumber();
    const s = award(load(), day)[0];
    // Shields cover days missed since the last climb, if they can save the streak.
    const [history, shields] = shieldMissedDays(s.history, day, s.shields);
    return { ...s, history, shields };
  });
  const [screen, setScreen] = useState<Screen>({ name: 'home' });
  const [challenge, setChallenge] = useState(() => decodeChallenge(location.hash));

  useEffect(() => {
    save(saved);
    document.documentElement.dataset.theme = saved.theme;
    setSoundEnabled(saved.sound);
  }, [saved]);

  // A challenge link opened while the app is already on screen.
  useEffect(() => {
    const onHash = () => setChallenge(decodeChallenge(location.hash));
    window.addEventListener('hashchange', onHash);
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
  }

  function dropChallenge() {
    setChallenge(null);
    history.replaceState(null, '', location.pathname + location.search);
  }

  function start(kind: Kind, minutes: Minutes | null, from: Challenge | null = null) {
    if (challenge) dropChallenge();
    // Towers have no clock; races always do.
    setScreen({ name: 'play', kind, seed: from?.seed ?? newSeed(), minutes: kind === 'tower' ? null : (minutes ?? saved.minutes), challenge: from });
  }

  function startDaily(kind: Kind) {
    setScreen({
      name: 'play',
      kind,
      seed: dailySeed(kind, today),
      minutes: kind === 'race' ? DAILY_RACE_MINUTES : null,
      challenge: null,
      daily: today,
    });
  }

  function finish(result: Result, from: Challenge | null) {
    const score = scoreOf(result);
    const key = result.minutes && !result.daily ? bestKey(result.kind, result.minutes) : null;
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
    const xp = xpForGame(result, won);
    const coins = coinsForGame(result, won);
    const next: Saved = {
      ...saved,
      xp: saved.xp + xp.total,
      coins: saved.coins + coins.total,
      missions: missionsAfter,
      ...(result.kind === 'tower' && !result.daily && { anytimeTower: null }),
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
    // Levelling up and new badges pay coins too.
    const fromLevel = levelOf(saved.xp).level;
    const toLevel = levelOf(next.xp).level;
    const reached = Array.from({ length: toLevel - fromLevel }, (_, i) => fromLevel + 1 + i);
    const allCoins = withExtras(coins, reached, badges.length);
    setSaved({ ...withBadges, coins: withBadges.coins + allCoins.total - coins.total });
    if (!(dailyTower && score.solved < DAILY_FLOORS)) sfx.finish();
    setScreen({ name: 'done', result, challenge: from, newBest, best, badges, xp, xpBefore: saved.xp, coins: allCoins, completed });
  }

  /** Count a share; returns any badge it earned. */
  function shared(): Badge[] {
    const [next, badges] = award({ ...saved, stats: { ...saved.stats, shares: saved.stats.shares + 1 } }, today);
    setSaved({ ...next, coins: next.coins + badges.length * BADGE_COINS });
    return badges;
  }

  if (screen.name === 'play') {
    const climb = screen.kind === 'tower';
    const dailyTower = climb && !!screen.daily;
    const anytime = climb && !screen.daily;
    const resume = dailyTower
      ? saved.dailyTower?.day === screen.daily
        ? saved.dailyTower
        : null
      : anytime && saved.anytimeTower?.seed === screen.seed
        ? saved.anytimeTower
        : null;
    return (
      <Play
        key={screen.seed}
        kind={screen.kind}
        seed={screen.seed}
        minutes={screen.minutes}
        goal={climb ? DAILY_FLOORS : undefined}
        bonusFloor={dailyTower ? bonusFloorFor(screen.daily!) : undefined}
        oneShot={climb}
        resume={resume ?? undefined}
        daily={dailyTower}
        onSave={
          dailyTower
            ? (p: Progress) => update({ dailyTower: { day: screen.daily!, ...p, done: false } })
            : anytime
              ? (p: Progress) => update({ anytimeTower: { seed: screen.seed, challenge: screen.challenge, ...p } })
              : undefined
        }
        onDone={(result) => finish({ ...result, daily: screen.daily }, screen.challenge)}
        onQuit={() => setScreen({ name: 'home' })}
        sound={saved.sound}
        onToggleSound={() => update({ sound: !saved.sound })}
        coins={saved.coins}
        onSpend={(amount) => {
          if (saved.coins < amount) return false;
          setSaved((s) => ({ ...s, coins: s.coins - amount }));
          return true;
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
    return (
      <Done
        {...screen}
        name={saved.name}
        onName={(name) => update({ name })}
        onShared={shared}
        missions={missions}
        onClaim={claimMission}
        nextBadge={nextBadge}
        nextBadgeValue={nextBadge?.value(progressOf(saved)) ?? 0}
        streak={streakOf(saved.history, today)}
        bestStreak={bestStreakOf(saved.history)}
        shielded={!!result.daily && result.kind === 'tower' && !!saved.history[result.daily]?.shielded}
        againLabel={
          result.kind === 'tower' ? (result.daily ? 'Play an anytime tower' : 'New tower') : result.daily ? `Play a ${againMinutes}-min race` : 'Play again'
        }
        onAgain={() => start(result.kind, againMinutes)}
        onHome={() => setScreen({ name: 'home' })}
      />
    );
  }

  // The four tabs share a bottom bar; a dot marks rewards waiting to be collected.
  const rewardsWaiting =
    saved.lastSpin !== today || missions.claimed.some((c, i) => !c && isDone(missions, i)) || (allClaimed(missions) && !missions.bonusClaimed);
  const tabs = (
    <TabBar current={screen.name} dot={rewardsWaiting} onGo={(name) => setScreen({ name } as Screen)} />
  );
  const onSpin = (coins: number, xp: number) =>
    setSaved((s) => {
      if (s.lastSpin === today) return s;
      // XP from the wheel can level you up, which pays like any other level-up.
      const from = levelOf(s.xp).level;
      const to = levelOf(s.xp + xp).level;
      let levelCoins = 0;
      for (let l = from + 1; l <= to; l++) levelCoins += levelUpCoins(l);
      return {
        ...s,
        coins: s.coins + coins + levelCoins,
        xp: s.xp + xp,
        spinStreak: s.lastSpin === today - 1 ? s.spinStreak + 1 : 1,
        lastSpin: today,
      };
    });

  if (screen.name === 'rewards') {
    return <Rewards saved={saved} today={today} missions={missions} onClaim={claimMission} onSpin={onSpin} tabs={tabs} />;
  }

  if (screen.name === 'shop') {
    return (
      <Shop
        saved={saved}
        onBuy={(t) => {
          if (saved.coins < t.price || saved.owned.includes(t.id)) return;
          sfx.chest('epic');
          setSaved((s) => ({ ...s, coins: s.coins - t.price, owned: [...s.owned, t.id], theme: t.id }));
        }}
        onEquip={(t) => update({ theme: t.id })}
        onShield={() => {
          if (saved.coins < SHIELD_PRICE || saved.shields >= MAX_SHIELDS) return;
          sfx.power();
          setSaved((s) => ({ ...s, coins: s.coins - SHIELD_PRICE, shields: s.shields + 1 }));
        }}
        tabs={tabs}
      />
    );
  }

  if (screen.name === 'badges') {
    return <Badges saved={saved} tabs={tabs} />;
  }

  return (
    <Home
      saved={saved}
      onBadges={() => setScreen({ name: 'badges' })}
      onShop={() => setScreen({ name: 'shop' })}
      onResumeAnytime={() => {
        const a = saved.anytimeTower;
        if (a) setScreen({ name: 'play', kind: 'tower', seed: a.seed, minutes: null, challenge: a.challenge });
      }}
      tabs={tabs}
      today={today}
      update={update}
      challenge={challenge}
      onDecline={dropChallenge}
      onStart={start}
      onDaily={startDaily}
    />
  );
}

function Logo() {
  return (
    <h1 className="logo" aria-label="Word Race">
      <span className="logo-tiles" aria-hidden="true">
        {[...'WORD'].map((letter, i) => (
          <b key={letter} style={{ '--i': i } as CSSProperties}>
            {letter}
          </b>
        ))}
      </span>
      <span className="logo-race" aria-hidden="true">
        RACE
      </span>
    </h1>
  );
}

interface HomeProps {
  saved: Saved;
  today: number;
  update: (patch: Partial<Saved>) => void;
  challenge: Challenge | null;
  onDecline: () => void;
  onStart: (kind: Kind, minutes: Minutes | null, from?: Challenge | null) => void;
  onDaily: (kind: Kind) => void;
  onBadges: () => void;
  onShop: () => void;
  onResumeAnytime: () => void;
  tabs: ReactNode;
}

function Home(props: HomeProps) {
  const { saved, today, update, challenge, onDecline, onStart, onDaily, onBadges } = props;
  const [showHow, setShowHow] = useState(saved.games === 0);
  const { kind, minutes } = saved;
  const race = saved.dailyRace?.day === today ? saved.dailyRace : null;
  const tower = saved.dailyTower?.day === today ? saved.dailyTower : null;

  // Enter starts from the keyboard: the challenge, else today's tower, else a quick game.
  const startRef = useRef<() => void>(() => {});
  startRef.current = () =>
    challenge
      ? onStart(challenge.kind, challenge.minutes, challenge)
      : !tower?.done
        ? onDaily('tower')
        : onStart(kind, minutes);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const busy = e.target instanceof HTMLInputElement || e.target instanceof HTMLButtonElement;
      if (e.key === 'Enter' && !busy) startRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <main className="screen home">
      <FloatingLetters />
      <button
        className="icon-btn sound"
        onClick={() => update({ sound: !saved.sound })}
        aria-label={saved.sound ? 'Turn sound off' : 'Turn sound on'}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z" />
          {saved.sound ? <path d="M15.5 9a4 4 0 010 6M18 6.5a8 8 0 010 11" /> : <path d="M16 9.5l5 5M21 9.5l-5 5" />}
        </svg>
      </button>

      <div className="home-top">
        <button className="coin-pill" onClick={props.onShop} aria-label={`${saved.coins} coins. Open the shop`}>
          🪙 <b>{saved.coins.toLocaleString()}</b>
          <span className="coin-plus" aria-hidden="true">
            🛍️
          </span>
        </button>

        <button className="level-pill" onClick={onBadges} aria-label={`Level ${levelOf(saved.xp).level}. Open your profile`}>
          <i aria-hidden="true">{levelOf(saved.xp).level}</i>
          {levelOf(saved.xp).title}
        </button>
      </div>

      <Logo />


      {challenge && (
        <section className="card challenge">
          <p className="eyebrow">{KIND_INFO[challenge.kind].icon} You've been challenged</p>
          <p className="card-big">
            {challenge.name || 'A friend'} {challenge.kind === 'tower' ? 'built' : 'solved'}{' '}
            <b>{unit(challenge.kind, challenge.solved)}</b>
            {challenge.minutes ? ` in ${challenge.minutes} minutes` : ' of 7'}
          </p>
          <p className="muted">{challenge.minutes ? 'Same words. Same clock. Your move.' : 'Same words. No clock. Your move.'}</p>
          <button className="btn primary" onClick={() => onStart(challenge.kind, challenge.minutes, challenge)}>
            Accept the challenge
          </button>
          <button className="btn link" onClick={onDecline}>
            Not now
          </button>
        </section>
      )}

      <DailyTowerCard today={today} tower={tower} history={saved.history} onPlay={() => onDaily('tower')} first={saved.games === 0} shields={saved.shields} />

      <button className="daily race" onClick={() => onDaily('race')} disabled={!!race}>
        <span className="daily-icon" aria-hidden="true">
          ⚡
        </span>
        <span className="daily-text">
          <strong>{race ? `Daily race: ${unit('race', race.solved)}` : 'Daily race'}</strong>
          <small>{race ? 'New race tomorrow' : `Same words for everyone · ${DAILY_RACE_MINUTES} min`}</small>
        </span>
        {race ? (
          <span className="daily-check" aria-label="Done for today">
            ✓
          </span>
        ) : (
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M9 6l6 6-6 6" />
          </svg>
        )}
      </button>


      {!challenge && (
        <section className="play-panel" aria-labelledby="quick-play">
          <h2 id="quick-play" className="section-title">
            Quick play
          </h2>
          <div className="kinds" role="tablist" aria-label="Game">
            {KINDS.map((k) => (
              <button
                key={k}
                role="tab"
                aria-selected={kind === k}
                className={`kind${kind === k ? ' on' : ''}`}
                onClick={() => update({ kind: k })}
              >
                <span aria-hidden="true">{KIND_INFO[k].icon}</span> {KIND_INFO[k].title}
              </button>
            ))}
          </div>
          <p className="blurb">{KIND_INFO[kind].blurb}</p>
          {kind === 'race' && (
          <div className="modes" role="radiogroup" aria-label="Length">
            {MODES.map((m) => {
              const best = saved.best[bestKey(kind, m)];
              return (
                <button
                  key={m}
                  role="radio"
                  aria-checked={minutes === m}
                  className={`mode${minutes === m ? ' on' : ''}`}
                  onClick={() => update({ minutes: m })}
                >
                  <strong>{m} min</strong>
                  <small>{best ? `Best ${best.solved}` : m === 3 ? 'Sprint' : 'Marathon'}</small>
                </button>
              );
            })}
          </div>
          )}
          {kind === 'tower' && saved.anytimeTower ? (
            <>
              <button className="btn secondary big" onClick={props.onResumeAnytime}>
                Continue tower · floor {scoreOf(saved.anytimeTower).solved + 1}
                {saved.anytimeTower.challenge ? ` vs ${saved.anytimeTower.challenge.name || 'a friend'}` : ''}
              </button>
              <button className="btn link" onClick={() => onStart(kind, minutes)}>
                Start a new tower instead
              </button>
            </>
          ) : (
            <button className="btn secondary big" onClick={() => onStart(kind, minutes)}>
              {kind === 'tower' ? 'Start an anytime tower' : `Start ${minutes}-min race`}
            </button>
          )}
        </section>
      )}

      <p className="stats">
        <button className="how-toggle" onClick={() => setShowHow(!showHow)} aria-expanded={showHow}>
          {showHow ? 'Hide how to play' : 'How to play'}
        </button>
      </p>

      {showHow && <HowToPlay />}
      {props.tabs}
    </main>
  );
}

/** Today's free spin, waiting on the home screen. */
interface SpinCardProps {
  streak: number;
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
  onClaim: (coins: number, xp: number) => void;
}

function SpinCard({ streak, open, onOpen, onClose, onClaim }: SpinCardProps) {
  return (
    <>
      <button className="spin-card" onClick={onOpen}>
        <span className="spin-icon" aria-hidden="true">
          🎡
        </span>
        <span className="daily-text">
          <strong>Free daily spin</strong>
          <small>{streak > 1 ? `Day ${streak} in a row · prizes ×${spinBonusFor(streak)}` : 'Win coins and XP'}</small>
        </span>
        <span className="spin-go">SPIN</span>
      </button>
      {open && <Wheel streak={streak} onDone={onClaim} onClose={onClose} />}
    </>
  );
}

const SLICE = 360 / WHEEL.length;

function Wheel({ streak, onDone, onClose }: { streak: number; onDone: (coins: number, xp: number) => void; onClose: () => void }) {
  const [turn, setTurn] = useState(0);
  const [prize, setPrize] = useState<number | null>(null);
  const [spinning, setSpinning] = useState(false);
  const bonus = spinBonusFor(streak);

  function spin() {
    if (spinning || prize !== null) return;
    const i = spinWheel(Math.random);
    // Several full turns, then stop with slice i under the pointer at the top.
    const jitter = (Math.random() - 0.5) * SLICE * 0.6;
    setTurn(360 * 6 - i * SLICE - SLICE / 2 + jitter);
    setSpinning(true);
    // Clicks that slow down with the wheel.
    let delay = 40;
    let elapsed = 0;
    const tick = () => {
      sfx.spin();
      elapsed += delay;
      delay *= 1.09;
      if (elapsed < 4000) setTimeout(tick, delay);
    };
    tick();
    setTimeout(() => {
      setSpinning(false);
      setPrize(i);
      const s = WHEEL[i];
      // Bank the prize the moment the wheel stops, so closing or reloading can't re-roll it.
      onDone(Math.round(s.coins * bonus), Math.round(s.xp * bonus));
      if (s.coins >= 100 || s.xp >= 100) sfx.chest(s.coins >= 250 ? 'jackpot' : 'epic');
      else sfx.chest('rare');
    }, 4300);
  }

  const won = prize === null ? null : WHEEL[prize];
  const coins = won ? Math.round(won.coins * bonus) : 0;
  const xp = won ? Math.round(won.xp * bonus) : 0;

  const claim = onClose;

  return (
    <div className="pause-sheet" role="dialog" aria-modal="true" aria-labelledby="wheel-title">
      <div className="pause-card wheel-card">
        <h2 id="wheel-title">Daily spin</h2>
        {bonus > 1 && <p className="muted">Day {streak} in a row: prizes ×{bonus}</p>}
        <div className="wheel-wrap">
          <span className="wheel-pointer" aria-hidden="true" />
          <svg
            className="wheel"
            viewBox="-100 -100 200 200"
            style={{ transform: `rotate(${turn}deg)` }}
            aria-label={won ? `Landed on ${won.label}` : 'Prize wheel'}
          >
            {WHEEL.map((s, i) => {
              const a0 = ((i * SLICE - 90) * Math.PI) / 180;
              const a1 = (((i + 1) * SLICE - 90) * Math.PI) / 180;
              const mid = ((i + 0.5) * SLICE - 90) * (Math.PI / 180);
              return (
                <g key={i}>
                  <path
                    d={`M0 0 L${96 * Math.cos(a0)} ${96 * Math.sin(a0)} A96 96 0 0 1 ${96 * Math.cos(a1)} ${96 * Math.sin(a1)} Z`}
                    fill={s.color}
                    stroke="#fff"
                    strokeWidth="2"
                  />
                  <text
                    x={62 * Math.cos(mid)}
                    y={62 * Math.sin(mid)}
                    transform={`rotate(${(i + 0.5) * SLICE} ${62 * Math.cos(mid)} ${62 * Math.sin(mid)})`}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    className="wheel-label"
                  >
                    {s.coins ? `🪙${s.label}` : s.label}
                  </text>
                </g>
              );
            })}
            <circle r="16" fill="#fff" />
            <circle r="10" fill="#ffd84d" />
          </svg>
        </div>
        {won ? (
          <>
            <p className="wheel-prize">{coins ? `+${coins} 🪙` : `+${xp} XP`}</p>
            <button className="btn primary big" onClick={claim} autoFocus>
              Collect
            </button>
          </>
        ) : (
          <>
            <button className="btn primary big" onClick={spin} disabled={spinning} autoFocus>
              {spinning ? 'Spinning…' : 'Spin!'}
            </button>
            <button className="btn link" onClick={onClose} disabled={spinning}>
              Later
            </button>
          </>
        )}
      </div>
    </div>
  );
}

const FLOATERS = [...'WORDRACETOWER'].map((letter, i) => ({
  letter,
  left: `${(i * 37) % 92}%`,
  duration: `${22 + ((i * 7) % 16)}s`,
  delay: `${-((i * 11) % 30)}s`,
  r: `${((i % 2) * 2 - 1) * (20 + ((i * 13) % 40))}deg`,
}));

/** Letter tiles drifting up behind the home screen. */
function FloatingLetters() {
  return (
    <div className="home-bg" aria-hidden="true">
      {FLOATERS.map((f, i) => (
        <i key={i} style={{ left: f.left, animationDuration: f.duration, animationDelay: f.delay, '--r': f.r } as CSSProperties}>
          {f.letter}
        </i>
      ))}
    </div>
  );
}

const TABS: { name: 'home' | 'rewards' | 'badges' | 'shop'; icon: string; label: string }[] = [
  { name: 'home', icon: '🎮', label: 'Play' },
  { name: 'rewards', icon: '🎁', label: 'Rewards' },
  { name: 'badges', icon: '🏅', label: 'Profile' },
  { name: 'shop', icon: '🛍️', label: 'Shop' },
];

function TabBar({ current, dot, onGo }: { current: string; dot: boolean; onGo: (name: string) => void }) {
  return (
    <nav className="tabbar" aria-label="Sections">
      {TABS.map((t) => (
        <button key={t.name} className={current === t.name ? 'on' : ''} aria-current={current === t.name ? 'page' : undefined} onClick={() => onGo(t.name)}>
          <span aria-hidden="true">
            {t.icon}
            {t.name === 'rewards' && dot && <i className="tab-dot" />}
          </span>
          {t.label}
        </button>
      ))}
    </nav>
  );
}

interface RewardsProps {
  saved: Saved;
  today: number;
  missions: MissionState;
  onClaim: (i: number) => void;
  onSpin: (coins: number, xp: number) => void;
  tabs: ReactNode;
}

/** The daily spin and missions: everything there is to collect today. */
function Rewards({ saved, today, missions, onClaim, onSpin, tabs }: RewardsProps) {
  // Kept here, not in the card: the card changes once today's spin is banked,
  // and the wheel has to stay up until the prize has been seen.
  const [wheelOpen, setWheelOpen] = useState(false);
  const spun = saved.lastSpin === today;
  return (
    <main className="screen badges-screen rewards-screen">
      <header className="badges-head">
        <h1>Rewards</h1>
        <span className="badges-count">🪙 {saved.coins.toLocaleString()}</span>
      </header>
      {!spun || wheelOpen ? (
        <SpinCard
          streak={spun ? saved.spinStreak : saved.lastSpin === today - 1 ? saved.spinStreak + 1 : 1}
          open={wheelOpen}
          onOpen={() => setWheelOpen(true)}
          onClose={() => setWheelOpen(false)}
          onClaim={onSpin}
        />
      ) : (
        <p className="spin-done">
          🎡 Spun today{saved.spinStreak > 1 ? ` · day ${saved.spinStreak} in a row` : ''} · next spin in <NextTowerIn />
        </p>
      )}
      <Missions state={missions} onClaim={onClaim} />
      {tabs}
    </main>
  );
}

function HowToPlay() {
  return (
    <section className="card how">
      <ul>
        <li>
          <i className="tile hit">A</i> Right letter, right spot
        </li>
        <li>
          <i className="tile near">B</i> Right letter, wrong spot
        </li>
        <li>
          <i className="tile miss">C</i> Not in the word
        </li>
      </ul>
      <p className="muted">
        Six guesses a word (seven for 9-letter words). <b>Daily tower</b>: climb 7 floors, from 3 letters to 9, with no clock. Miss a word and the
        tower falls. Reach the top every day to build a streak.
      </p>
      <p className="muted">
        <b>Anytime tower</b>: the same climb with fresh words, as often as you like, then challenge a friend to the same words.
        <b>Race</b>: as many five-letter words as you can in 3 or 5 minutes. Stuck? Skip.
      </p>
      <ul className="how-powers">
        {POWER_UPS.map((p) => (
          <li key={p.id}>
            <span aria-hidden="true">{p.icon}</span> <b>{p.name}</b> — {p.help.toLowerCase()}
          </li>
        ))}
      </ul>
      <p className="muted">One of each power-up per game. Used one? Buy it back once for 🪙{POWER_PRICE}.</p>
      <p className="muted">
        <b>Coins & combos</b>: every word pays coins. Solve back to back for a 🔥 combo (×1.5 up to ×4 on coins), and
        watch for 🎁 lucky chests — a first-guess solve always drops one. Spin the 🎡 wheel once a day; spin on consecutive
        days for bigger prizes.
      </p>
      <p className="muted">
        <b>Daily missions</b>: three goals a day. Claim each for coins, and clear all three for a bonus.
      </p>
    </section>
  );
}

const dateOf = (day: number) => new Date(2026, 10, 15 + day);

interface DailyTowerCardProps {
  today: number;
  tower: DailyTower | null;
  history: Record<number, DayResult>;
  onPlay: () => void;
  /** Brand-new player: point at the button. */
  first?: boolean;
  shields: number;
}

/** Today's climb, the streak, and the last week at a glance. */
function DailyTowerCard({ today, tower, history, onPlay, first, shields }: DailyTowerCardProps) {
  const floors = tower ? scoreOf(tower).solved : 0;
  const top = tower?.done && floors >= DAILY_FLOORS;
  const fell = tower?.done && !top;
  const streak = streakOf(history, today);
  const powersLeft = POWER_UPS.filter((p) => !tower?.powers.includes(p.id));
  const status = top
    ? '🏆 You reached the top!'
    : fell
      ? `Fell on floor ${floors + 1} of ${DAILY_FLOORS}`
      : tower && (floors > 0 || tower.guesses.length > 0)
        ? `Floor ${floors + 1} of ${DAILY_FLOORS} · ${DAILY_LENGTHS[floors]} letters`
        : `${DAILY_FLOORS} floors · 3–${DAILY_LENGTHS[DAILY_FLOORS - 1]} letters · ⭐ floor ${bonusFloorFor(today) + 1}`;

  return (
    <section className={`daily-tower${tower?.done ? ' done' : ''}`} aria-labelledby="daily-tower-title">
      <header>
        <div>
          <p className="eyebrow">Daily #{today}</p>
          <h2 id="daily-tower-title">Daily tower</h2>
        </div>
        {(streak > 0 || shields > 0) && (
          <span className="streak-chip" aria-label={`${streak}-day streak, ${shields} shields held`}>
            🔥 {streak}
            {shields > 0 && <small> 🛡️{shields > 1 ? `×${shields}` : ''}</small>}
          </span>
        )}
      </header>

      <div className="climb" aria-hidden="true">
        {DAILY_LENGTHS.map((n, i) => (
          <i
            key={n}
            className={`${i < floors ? 'built' : fell && i === floors ? 'fell' : !tower?.done && i === floors ? 'now' : ''}${
              i === bonusFloorFor(today) ? ' star' : ''
            }`}
            style={{ '--w': n } as CSSProperties}
          />
        ))}
      </div>
      <p className="daily-status">{status}</p>

      {!tower?.done ? (
        <>
          <div className="start-wrap">
            {first && (
              <span className="start-here" aria-hidden="true">
                👇 Start here
              </span>
            )}
            <button className="btn primary big" onClick={onPlay}>
              {tower && (floors > 0 || tower.guesses.length > 0) ? 'Keep climbing' : 'Start climbing'}
            </button>
          </div>
          <p className="powers-left" aria-label={`${powersLeft.length} power-ups left`}>
            {POWER_UPS.map((p) => (
              <span key={p.id} className={powersLeft.includes(p) ? '' : 'used'} aria-hidden="true">
                {p.icon}
              </span>
            ))}
            <small>{powersLeft.length === 3 ? '3 power-ups for the climb' : `${powersLeft.length} power-ups left`}</small>
          </p>
        </>
      ) : (
        <p className="come-back">
          Next tower in <NextTowerIn />
        </p>
      )}

      {streak > 0 && !tower?.done ? (
        <p className="at-risk">
          🔥 {streak}-day streak on the line · <NextTowerIn /> left
        </p>
      ) : (
        <StreakTarget today={today} history={history} />
      )}
      <Week today={today} history={history} />
    </section>
  );
}

/** The next streak milestone, and the date you'd reach it. */
function StreakTarget({ today, history }: { today: number; history: Record<number, DayResult> }) {
  const streak = streakOf(history, today);
  const doneToday = !!history[today]?.top;
  if (history[today] && !doneToday) return null;
  const { target, day } = nextStreakTarget(streak, today, doneToday);
  const date = dateOf(day).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
  return (
    <p className="streak-target">
      🎯 <b>{target}-day streak</b> on {date}
      {streak > 0 && <small> · {target - streak} to go</small>}
    </p>
  );
}

function ProfileSummary({ saved }: { saved: Saved }) {
  const lv = levelOf(saved.xp);
  const today = dailyNumber();
  const fastest = saved.stats.fastest;
  const facts: [string, string][] = [
    ['Coins', `🪙 ${saved.coins.toLocaleString()}`],
    ['Games', String(saved.games)],
    ['Words cracked', String(saved.solved)],
    ['Daily streak', `🔥 ${streakOf(saved.history, today)}`],
    ['Best streak', String(bestStreakOf(saved.history))],
    ['Towers topped', String(saved.stats.topOuts)],
    ['Challenge wins', String(saved.stats.wins)],
    ['Fastest solve', fastest ? `${(fastest / 1000).toFixed(1)}s` : '—'],
    ['Longest word', saved.stats.longest ? `${saved.stats.longest} letters` : '—'],
  ];
  return (
    <section className="profile-summary" aria-label="Your level and stats">
      <div className="level-card">
        <span className="level-ring big" aria-hidden="true">
          {lv.level}
        </span>
        <div>
          <p className="eyebrow">Level {lv.level}</p>
          <h2>{lv.title}</h2>
          <span className="xp-bar">
            <i style={{ transform: `scaleX(${lv.into / lv.need})` }} />
          </span>
          <small>
            {lv.into} / {lv.need} XP
          </small>
        </div>
      </div>
      <dl className="facts">
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/** Spend coins on tile themes. */
interface ShopProps {
  saved: Saved;
  onBuy: (t: Theme) => void;
  onEquip: (t: Theme) => void;
  onShield: () => void;
  tabs: ReactNode;
}

function Shop({ saved, onBuy, onEquip, onShield, tabs }: ShopProps) {
  return (
    <main className="screen badges-screen shop-screen">
      <header className="badges-head">
        <h1>Shop</h1>
        <span className="badges-count">🪙 {saved.coins.toLocaleString()}</span>
      </header>
      <section className="shield-card">
        <span className="shield-icon" aria-hidden="true">
          🛡️
        </span>
        <div>
          <strong>Streak shield</strong>
          <small>Saves your daily streak if the tower falls or you miss a day. Used automatically.</small>
          <span className="shield-held" aria-label={`${saved.shields} of ${MAX_SHIELDS} held`}>
            {Array.from({ length: MAX_SHIELDS }, (_, i) => (
              <i key={i} className={i < saved.shields ? 'held' : ''} />
            ))}
            {saved.shields}/{MAX_SHIELDS} held
          </span>
        </div>
        <button className="btn primary theme-btn" onClick={onShield} disabled={saved.shields >= MAX_SHIELDS || saved.coins < SHIELD_PRICE}>
          {saved.shields >= MAX_SHIELDS ? 'Full' : `🪙${SHIELD_PRICE}`}
        </button>
      </section>
      <h2 className="section-title">Tile themes</h2>
      <p className="muted shop-note">Recolour your board and keyboard. Earn coins from words, combos, chests, missions and the daily spin.</p>
      <ul className="theme-grid">
        {THEMES.map((t) => {
          const owned = saved.owned.includes(t.id);
          const equipped = saved.theme === t.id;
          const short = t.price - saved.coins;
          return (
            <li key={t.id} className={`theme-card${equipped ? ' equipped' : ''}`} data-theme={t.id}>
              <span className="theme-tiles" aria-hidden="true">
                <i className="tile hit">W</i>
                <i className="tile near">O</i>
                <i className="tile miss">W</i>
              </span>
              <strong>{t.name}</strong>
              <small>{t.blurb}</small>
              {equipped ? (
                <span className="theme-state">✓ In use</span>
              ) : owned ? (
                <button className="btn secondary theme-btn" onClick={() => onEquip(t)}>
                  Use
                </button>
              ) : (
                <button className="btn primary theme-btn" onClick={() => onBuy(t)} disabled={short > 0}>
                  {short > 0 ? `🪙${t.price} · need ${short}` : `Buy · 🪙${t.price}`}
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {tabs}
    </main>
  );
}

/** Every badge, grouped, with progress toward the ones still locked. */
function Badges({ saved, tabs }: { saved: Saved; tabs: ReactNode }) {
  const progress = progressOf(saved);
  const earned = BADGES.filter((b) => saved.badges[b.id] || isEarned(b, progress)).length;
  return (
    <main className="screen badges-screen">
      <header className="badges-head">
        <h1>Profile</h1>
        <span className="badges-count">
          🏅 {earned}/{BADGES.length}
        </span>
      </header>
      <ProfileSummary saved={saved} />
      <h2 className="section-title">Badges</h2>
      <div className="badges-meter" aria-hidden="true">
        <i style={{ transform: `scaleX(${earned / BADGES.length})` }} />
      </div>
      {GROUPS.map((group) => (
        <section key={group} className="badge-group" aria-labelledby={`g-${group}`}>
          <h2 id={`g-${group}`} className="section-title">
            {group}
          </h2>
          <ul className="badge-grid">
            {BADGES.filter((b) => b.group === group).map((b) => {
              const day = saved.badges[b.id];
              const value = Math.min(b.value(progress), b.target);
              return (
                <li key={b.id} className={`badge${day ? ' earned' : ''}`}>
                  <span className="badge-icon" aria-hidden="true">
                    {b.icon}
                  </span>
                  <strong>{b.name}</strong>
                  <small>{b.desc}</small>
                  {day ? (
                    <span className="badge-date">
                      ✓ {dateOf(day).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                    </span>
                  ) : b.target > 1 ? (
                    <span className="badge-progress" aria-label={`${value} of ${b.target}`}>
                      <i style={{ transform: `scaleX(${value / b.target})` }} />
                      <em>
                        {value}/{b.target}
                        {b.unit ? ` ${b.unit}` : ''}
                      </em>
                    </span>
                  ) : (
                    <span className="badge-date locked">Locked</span>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      {tabs}
    </main>
  );
}

/** Time until local midnight, when the next daily goes up. Updates every minute. */
function NextTowerIn() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(t);
  }, []);
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const mins = Math.max(1, Math.ceil((midnight.getTime() - now.getTime()) / 60_000));
  return <b>{mins >= 60 ? `${Math.floor(mins / 60)}h ${mins % 60}m` : `${mins}m`}</b>;
}

function Week({ today, history }: { today: number; history: Record<number, DayResult> }) {
  const days = Array.from({ length: 7 }, (_, i) => today - 6 + i).filter((d) => d >= 1);
  return (
    <ol className="week" aria-label="Last 7 days">
      {days.map((d) => {
        const r = history[d];
        const label = dateOf(d).toLocaleDateString(undefined, { weekday: 'narrow' });
        return (
          <li
            key={d}
            className={`${r?.top ? 'top' : r?.shielded ? 'shielded' : r ? 'fell' : ''}${d === today ? ' today' : ''}`}
            aria-label={`${dateOf(d).toLocaleDateString(undefined, { weekday: 'long' })}: ${r ? (r.top ? 'reached the top' : `${r.floors} floors`) : 'not played'}`}
          >
            <span>{label}</span>
            <b>{r?.top ? '✓' : r?.shielded ? '🛡️' : r ? r.floors : '·'}</b>
          </li>
        );
      })}
    </ol>
  );
}

interface DoneProps {
  result: Result;
  challenge: Challenge | null;
  newBest: boolean;
  best?: Score;
  badges: Badge[];
  xp: XpGain;
  xpBefore: number;
  coins: CoinGain;
  completed: number[];
  missions: MissionState;
  onClaim: (i: number) => void;
  nextBadge?: Badge;
  nextBadgeValue: number;
  name: string;
  onName: (name: string) => void;
  onShared: () => Badge[];
  streak: number;
  bestStreak: number;
  /** A shield saved the streak when this daily tower fell. */
  shielded: boolean;
  againLabel: string;
  onAgain: () => void;
  onHome: () => void;
}

function Done(props: DoneProps) {
  const { result, challenge, newBest, best, name, onName, streak, bestStreak, againLabel, onAgain, onHome } = props;
  const [badges, setBadges] = useState(props.badges);
  useEffect(() => {
    if (!props.badges.length) return;
    const t = setTimeout(() => sfx.badge(), 900);
    return () => clearTimeout(t);
  }, [props.badges.length]);
  const score = scoreOf(result);
  const shown = useCountUp(score.solved);
  const [shared, setShared] = useState<'copied' | 'failed' | null>(null);
  const tower = result.kind === 'tower';
  const dailyTower = tower && !!result.daily;
  // Every tower is a climb to the top now: daily or anytime.
  const top = tower && score.solved >= DAILY_FLOORS;
  // Daily games are the same for everyone already, so they share the game itself; everything else shares a challenge.
  const challengeable = !result.daily;

  const versus = challenge ? compareScores(score, challenge) : 0;
  const rival = challenge?.name || 'your friend';
  const headline = challenge
    ? versus > 0
      ? `You beat ${rival}!`
      : versus < 0
        ? `${rival} takes it`
        : 'Dead heat!'
    : tower
      ? top
        ? result.powers.length === 0
          ? '🏆 Flawless climb!'
          : '🏆 You reached the top!'
        : result.gaveUp
          ? `You stopped at floor ${score.solved + 1}`
          : 'The tower fell'
      : score.solved === 0
        ? 'Tough one'
        : newBest
          ? 'New best!'
          : result.endedEarly
            ? 'Ended early'
            : "Time's up!";

  // Enter plays again — but not in the first moments, when a player still
  // typing as the clock hit zero would skip straight past their score.
  const againRef = useRef(onAgain);
  againRef.current = onAgain;
  useEffect(() => {
    const readyAt = Date.now() + 1500;
    const onKey = (e: KeyboardEvent) => {
      const busy = e.target instanceof HTMLButtonElement || e.target instanceof HTMLInputElement;
      if (e.key === 'Enter' && Date.now() > readyAt && !busy) againRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  async function share() {
    const base = `${location.origin}${location.pathname}`;
    const url = challengeable
      ? `${base}#${encodeChallenge({ kind: result.kind, seed: result.seed, minutes: result.minutes, name: name.trim(), ...score })}`
      : base;
    const text = shareText(result, dailyTower ? streak : 0);
    const earned = props.onShared();
    if (earned.length) {
      setBadges([...badges, ...earned]);
      sfx.badge();
    }
    try {
      if (navigator.share) {
        // Attach a picture of the result where the device can share files.
        const blob = await shareCard(result, { streak: dailyTower ? streak : 0, name: name.trim() }).catch(() => null);
        const file = blob && new File([blob], tower ? 'word-tower.png' : 'word-race.png', { type: 'image/png' });
        const data = { title: tower ? 'Word Tower' : 'Word Race', text: `${text}\n${url}` };
        if (file && navigator.canShare?.({ ...data, files: [file] })) return await navigator.share({ ...data, files: [file] });
        return await navigator.share({ title: data.title, text, url });
      }
      await navigator.clipboard.writeText(`${text}\n${url}`);
      setShared('copied');
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setShared('failed');
    }
  }

  const shareLabel =
    shared === 'copied'
      ? 'Copied — paste it anywhere'
      : challenge
        ? 'Send your score back'
        : challengeable
          ? 'Challenge a friend'
          : 'Share my tower';

  return (
    <main className={`screen done ${result.kind}${tower && !top ? ' fell' : ''}`}>
      <button className="icon-btn home-btn" onClick={onHome} aria-label="Home">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 11l8-7 8 7M6 9.5V20h12V9.5" />
        </svg>
      </button>
      {score.solved > 0 && versus >= 0 && (!tower || top || versus > 0) && <Confetti big={top} />}
      <p className="eyebrow">{headline}</p>
      <div className="big-score">
        {shown}
        {tower && <small>/{DAILY_FLOORS}</small>}
      </div>
      <p className="score-line">
        {tower ? (score.solved === 1 ? 'floor' : 'floors') : score.solved === 1 ? 'word' : 'words'}{' '}
        {dailyTower ? 'climbed today' : tower ? 'climbed' : result.endedEarly ? 'before you called it' : `in ${result.minutes} minutes`}
      </p>
      {result.daily && (
        <p className="daily-tag">
          Daily {tower ? 'tower' : 'race'} #{result.daily}
        </p>
      )}

      {dailyTower && (
        <p className={`streak-line${top || props.shielded ? ' hot' : ''}`}>
          {top
            ? streak > 1
              ? `🔥 ${streak}-day streak${streak >= bestStreak ? ' — your best yet!' : ` · best ${bestStreak}`}`
              : '🔥 Streak started — come back tomorrow!'
            : props.shielded
              ? `🛡️ Shield used — your ${streak}-day streak is safe!`
              : 'Streak reset. A new tower goes up tomorrow.'}
        </p>
      )}

      {challenge && (
        <div className="versus">
          <div className={versus >= 0 ? 'lead' : ''}>
            <small>You</small>
            <b>{score.solved}</b>
          </div>
          <span>vs</span>
          <div className={versus <= 0 ? 'lead' : ''}>
            <small>{rival}</small>
            <b>{challenge.solved}</b>
          </div>
        </div>
      )}
      {challenge && versus !== 0 && score.solved === challenge.solved && (
        <p className="muted">Level on {tower ? 'floors' : 'words'}, decided on fewest guesses.</p>
      )}

      {score.solved > 0 && (
        <p className="muted">
          {(score.guesses / score.solved).toFixed(1)} guesses per word ·{' '}
          {result.powers.length ? `${result.powers.length} power-up${result.powers.length === 1 ? '' : 's'}` : 'no power-ups'}
          {newBest && challenge ? ' · new personal best' : ''}
          {!newBest && best ? ` · your best is ${best.solved}` : ''}
        </p>
      )}

      {tower && <TowerView boards={result.boards} goal={DAILY_FLOORS} />}

      <XpRow gain={props.xp} before={props.xpBefore} />
      <CoinRow gain={props.coins} />
      {props.completed.length > 0 && <Missions state={props.missions} onClaim={props.onClaim} highlight={props.completed} />}
      {badges.length > 0 && <NewBadges badges={badges} />}
      {badges.length === 0 && props.nextBadge && <AlmostThere badge={props.nextBadge} value={props.nextBadgeValue} />}

      <GotAway boards={result.boards} unfinished={result.unfinished} />

      {challengeable && (
        <label className="name-field">
            <span>Your name</span>
            <input
              value={name}
              onChange={(e) => onName(e.target.value.slice(0, 16))}
              placeholder="So friends know who to beat"
              maxLength={16}
              autoComplete="nickname"
              enterKeyHint="done"
            />
        </label>
      )}
      {shared === 'failed' && <p className="muted">Couldn't share from this browser.</p>}

      {!tower && score.solved > 0 && <Recap boards={result.boards.filter((b) => b.solved)} />}

      {/* Always in reach: the next game, and the brag. */}
      <div className="actions sticky">
        <NextMission state={props.missions} />
        <button className="btn secondary" onClick={onAgain}>
          {againLabel}
        </button>
        <button className="btn primary" onClick={share}>
          {shareLabel}
        </button>
      </div>

    </main>
  );
}

/** Today's three missions, each with a progress bar and a Claim button once done. */
function Missions({ state, onClaim, highlight = [] }: { state: MissionState; onClaim: (i: number) => void; highlight?: number[] }) {
  const list = missionsFor(state.day);
  const done = list.filter((_, i) => isDone(state, i)).length;
  const everything = allClaimed(state);
  return (
    <section className="missions" aria-labelledby="missions-title">
      <header>
        <h2 id="missions-title" className="section-title">
          Daily missions
        </h2>
        <span className="missions-count">
          {done}/{list.length}
        </span>
      </header>
      <ul>
        {list.map((m, i) => {
          const def = defOf(m.id);
          const finished = isDone(state, i);
          const claimed = state.claimed[i];
          return (
            <li key={m.id} className={`${finished ? 'complete' : ''}${claimed ? ' claimed' : ''}${highlight.includes(i) ? ' fresh' : ''}`}>
              <span className="mission-icon" aria-hidden="true">
                {def.icon}
              </span>
              <span className="mission-body">
                <strong>{def.text(m.goal)}</strong>
                <span className="badge-progress" aria-label={`${state.progress[i]} of ${m.goal}`}>
                  <i style={{ transform: `scaleX(${state.progress[i] / m.goal})` }} />
                  <em>
                    {state.progress[i]}/{m.goal}
                  </em>
                </span>
              </span>
              {claimed ? (
                <span className="mission-claimed" aria-label="Claimed">
                  ✓
                </span>
              ) : finished ? (
                <button className="claim" onClick={() => onClaim(i)}>
                  +{m.reward} 🪙
                </button>
              ) : (
                <span className="mission-reward">🪙{m.reward}</span>
              )}
            </li>
          );
        })}
      </ul>
      {everything && !state.bonusClaimed ? (
        <button className="btn primary bonus-claim" onClick={() => onClaim(-1)}>
          🎁 All done! Claim +{ALL_DONE_BONUS} 🪙
        </button>
      ) : (
        <p className="missions-bonus">
          {state.bonusClaimed ? '🎉 All missions cleared — new ones tomorrow' : `Clear all three for a 🎁 +${ALL_DONE_BONUS} bonus`}
        </p>
      )}
    </section>
  );
}

/** The unfinished mission closest to done: a nudge to play one more. */
function NextMission({ state }: { state: MissionState }) {
  const list = missionsFor(state.day);
  const open = list
    .map((m, i) => ({ m, i, ratio: state.progress[i] / m.goal }))
    .filter(({ i }) => !isDone(state, i))
    .sort((a, b) => b.ratio - a.ratio)[0];
  if (!open) return null;
  const def = defOf(open.m.id);
  return (
    <p className="next-mission">
      {def.icon} {def.text(open.m.goal)} · {state.progress[open.i]}/{open.m.goal} → <b>🪙{open.m.reward}</b>
    </p>
  );
}

/** Coins earned this game, rolling up like a slot machine. */
function CoinRow({ gain }: { gain: CoinGain }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (shown >= gain.total) return;
    const step = Math.max(1, Math.ceil(gain.total / 24));
    const t = setTimeout(
      () => {
        setShown(Math.min(gain.total, shown + step));
        sfx.coin();
      },
      shown === 0 ? 900 : 45,
    );
    return () => clearTimeout(t);
  }, [shown, gain.total]);
  if (gain.total === 0) return null;
  return (
    <section className="coin-row" aria-label={`${gain.total} coins earned`}>
      <span className="coin-stack" aria-hidden="true">
        🪙
      </span>
      <strong>+{shown}</strong>
      <small>{gain.parts.map((p) => `${p.label} +${p.coins}`).join(' · ')}</small>
    </section>
  );
}

/** XP earned this game, filling the level bar; celebrates a level-up. */
function XpRow({ gain, before }: { gain: XpGain; before: number }) {
  const from = levelOf(before);
  const to = levelOf(before + gain.total);
  const leveled = to.level > from.level;
  // Start the bar where it was (or empty after a level-up), then fill to the new spot.
  const [fill, setFill] = useState(leveled ? 0 : from.into / from.need);
  useEffect(() => {
    const t = setTimeout(() => setFill(to.into / to.need), 500);
    const s = leveled ? setTimeout(() => sfx.levelUp(), 700) : undefined;
    return () => {
      clearTimeout(t);
      clearTimeout(s);
    };
  }, [to.into, to.need, leveled]);
  if (gain.total === 0) return null;
  return (
    <section className={`xp-row${leveled ? ' leveled' : ''}`} aria-label={`${gain.total} XP earned. Level ${to.level}, ${to.title}`}>
      <div className="xp-head">
        <strong>+{gain.total} XP</strong>
        <span>
          {leveled ? '⬆️ Level up! ' : ''}Level {to.level} · {to.title}
        </span>
      </div>
      <span className="xp-bar">
        <i style={{ transform: `scaleX(${fill})` }} />
      </span>
      {gain.parts.length > 1 && (
        <small>{gain.parts.map((p) => `${p.label} +${p.xp}`).join(' · ')}</small>
      )}
    </section>
  );
}

/** The locked badge you're closest to: a reason to play one more. */
function AlmostThere({ badge, value }: { badge: Badge; value: number }) {
  return (
    <section className="almost" aria-label={`Next badge: ${badge.name}`}>
      <span className="almost-icon" aria-hidden="true">
        {badge.icon}
      </span>
      <div>
        <strong>Next badge: {badge.name}</strong>
        <small>{badge.desc}</small>
        <span className="badge-progress">
          <i style={{ transform: `scaleX(${value / badge.target})` }} />
          <em>
            {value}/{badge.target}
            {badge.unit ? ` ${badge.unit}` : ''}
          </em>
        </span>
      </div>
    </section>
  );
}

function NewBadges({ badges }: { badges: Badge[] }) {
  return (
    <section className="new-badges" aria-label="New badges">
      <h3>{badges.length === 1 ? 'New badge!' : `${badges.length} new badges!`}</h3>
      <ul>
        {badges.map((b, i) => (
          <li key={b.id} style={{ '--n': i } as CSSProperties}>
            <span aria-hidden="true">{b.icon}</span>
            <strong>{b.name}</strong>
            <small>{b.desc}</small>
          </li>
        ))}
      </ul>
    </section>
  );
}

const TOWER_COLORS = ['mint', 'sun', 'orange', 'pink', 'violet', 'sky', 'mint', 'sun'];

/**
 * The tower you built: one floor per solved word, newest on top. A daily tower
 * also shows the floor it fell on and the floors still to climb.
 */
function TowerView({ boards, goal }: { boards: Board[]; goal?: number }) {
  const floors = boards.filter((b) => b.solved);
  const fellOn = goal ? boards.find((b) => !b.solved) : undefined;
  type Slot = { word?: string; kind: 'built' | 'fell' | 'empty'; n: number; len: number };
  const slots: Slot[] = floors.map((b, n) => ({ word: b.word, kind: 'built', n, len: b.word.length }));
  if (goal) {
    if (fellOn) slots.push({ word: fellOn.word, kind: 'fell', n: slots.length, len: fellOn.word.length });
    while (slots.length < goal) slots.push({ kind: 'empty', n: slots.length, len: TOWER_LENGTHS[slots.length] });
  }
  const shown = goal ? slots : slots.slice(-7);
  // The highest built floor wears the roof; a tower climbed to the top flies a flag.
  const roofAt = shown.map((x) => x.kind).lastIndexOf('built');
  const topped = !!goal && floors.length >= goal;
  return (
    <section className="tower-view" aria-label={`Your tower: ${floors.map((b) => b.word).join(', ')}`}>
      {shown
        .map((slot, i) => (
          <div
            key={slot.n}
            className={`floor ${slot.kind === 'built' ? TOWER_COLORS[slot.n % TOWER_COLORS.length] : slot.kind}${
              i === roofAt && (!goal || topped) ? ` roof${topped ? ' flag' : ''}` : ''
            }`}
            style={{ '--n': i, '--len': slot.len } as CSSProperties}
          >
            {slot.word ? [...slot.word].map((letter, j) => <i key={j}>{letter}</i>) : <i>{slot.len} letters</i>}
          </div>
        ))
        .reverse()}
      {!goal && floors.length > shown.length && <p className="more">+ {unit('tower', floors.length - shown.length)} below</p>}
      <span className="ground" aria-hidden="true" />
    </section>
  );
}

/** Every word that beat you, so you always find out what it was. */
function GotAway({ boards, unfinished }: { boards: Board[]; unfinished?: string }) {
  const missed = boards.filter((b) => !b.solved);
  const count = missed.length + (unfinished ? 1 : 0);
  if (count === 0) return null;
  return (
    <section className="got-away">
      <h3>{count === 1 ? 'The one that got away' : 'The ones that got away'}</h3>
      <div className="recap">
        {missed.map((b, i) => (
          <span key={i}>{b.word}</span>
        ))}
        {unfinished && (
          <span className="timed-out" title="Time ran out on this one">
            ⏱ {unfinished}
          </span>
        )}
      </div>
    </section>
  );
}

function Recap({ boards }: { boards: Board[] }) {
  return (
    <section className="recap" aria-label="Your words">
      {boards.map((b, i) => (
        <span key={i} className={b.solved ? 'got' : ''}>
          {b.word}
          {b.solved && <small>{b.guesses}</small>}
        </span>
      ))}
    </section>
  );
}

function useCountUp(target: number) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (n >= target) return;
    const t = setTimeout(() => setN(n + 1), Math.max(40, 700 / target));
    return () => clearTimeout(t);
  }, [n, target]);
  return n;
}

const CONFETTI = ['#2be0ae', '#ffab2e', '#ff5fa2', '#ffd84d', '#ffffff', '#7fd4ff'];

function Confetti({ big = false }: { big?: boolean }) {
  const pieces = useMemo(
    () =>
      Array.from({ length: big ? 110 : 44 }, (_, i) => ({
        left: `${Math.random() * 100}%`,
        background: CONFETTI[i % CONFETTI.length],
        animationDelay: `${Math.random() * (big ? 1.4 : 0.6)}s`,
        animationDuration: `${2.2 + Math.random() * 1.6}s`,
        '--spin': `${Math.random() * 720 - 360}deg`,
        '--drift': `${Math.random() * 120 - 60}px`,
      })),
    [big],
  );
  return (
    <div className="confetti" aria-hidden="true">
      {pieces.map((style, i) => (
        <i key={i} style={style as CSSProperties} />
      ))}
    </div>
  );
}
