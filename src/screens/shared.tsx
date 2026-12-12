import { type CSSProperties, useEffect, useMemo, useState } from 'react';
import { type Kind, bestStreakOf } from '../game';
import { type Progress as BadgeProgress } from '../badges';
import { ALL_DONE_BONUS, type MissionState, allClaimed, defOf, isDone, missionsFor } from '../missions';
import { type Saved } from '../store';
import { type EventState, type Prize, EVENT_TOP, MILESTONES, claimable, daysLeft, prizeText, themeFor } from '../events';

export const progressOf = (s: Saved): BadgeProgress => ({
  stats: s.stats,
  solved: s.solved,
  best: s.best,
  bestStreak: bestStreakOf(s.history),
});

export const KIND_INFO: Record<Kind, { title: string; icon: string; blurb: string }> = {
  tower: { title: 'Tower', icon: '🏗️', blurb: 'An anytime climb: 7 floors, 3 to 9 letters, no clock. Fresh words every time.' },
  race: { title: 'Race', icon: '⚡', blurb: 'Five-letter words, as many as you can crack.' },
};

export const dateOf = (day: number) => new Date(2026, 10, 15 + day);

/** Time until local midnight, when the next daily goes up. Updates every minute. */
export function NextTowerIn() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(t);
  }, []);
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const mins = Math.max(1, Math.ceil((midnight.getTime() - now.getTime()) / 60_000));
  return <b>{mins >= 60 ? `${Math.floor(mins / 60)}h ${mins % 60}m` : `${mins}m`}</b>;
}

export const TABS: { name: 'home' | 'city' | 'rewards' | 'badges' | 'shop'; icon: string; label: string }[] = [
  { name: 'home', icon: '🎮', label: 'Play' },
  { name: 'city', icon: '🏙️', label: 'City' },
  { name: 'rewards', icon: '🎁', label: 'Rewards' },
  { name: 'badges', icon: '🏅', label: 'Profile' },
  { name: 'shop', icon: '🛍️', label: 'Shop' },
];

export function TabBar({ current, dot, onGo }: { current: string; dot: boolean; onGo: (name: string) => void }) {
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

/** Today's three missions, each with a progress bar and a Claim button once done. */
export function Missions({ state, onClaim, highlight = [] }: { state: MissionState; onClaim: (i: number) => void; highlight?: number[] }) {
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

export function useCountUp(target: number) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (n >= target) return;
    const t = setTimeout(() => setN(n + 1), Math.max(40, 700 / target));
    return () => clearTimeout(t);
  }, [n, target]);
  return n;
}

export const CONFETTI = ['#2be0ae', '#ffab2e', '#ff5fa2', '#ffd84d', '#ffffff', '#7fd4ff'];

export function Confetti({ big = false }: { big?: boolean }) {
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

const prizeIcon = (p: Prize) => ('coins' in p ? '🪙' : 'lives' in p ? '❤️' : '🛡️');

/**
 * This week's event track: points along a bar, prizes at the milestones.
 * With `gain`, the bar fills from the points before this game (for results).
 */
export function EventTrack({ state, day, onClaim, gain }: { state: EventState; day: number; onClaim: (i: number) => void; gain?: { before: number; points: number; bonus: number } }) {
  const theme = themeFor(state.week);
  const left = daysLeft(day);
  const ready = claimable(state);
  const [shown, setShown] = useState(gain ? gain.before : state.points);
  useEffect(() => {
    const t = setTimeout(() => setShown(state.points), 450);
    return () => clearTimeout(t);
  }, [state.points]);
  const pct = (n: number) => `${Math.min(100, (n / EVENT_TOP) * 100)}%`;
  const next = MILESTONES.find((m) => m.at > state.points);
  return (
    <section className={`event-track${gain ? ' compact' : ''}`} aria-labelledby="event-title">
      <header>
        <h2 id="event-title" className="section-title">
          <span aria-hidden="true">{theme.icon}</span> {theme.name}
        </h2>
        <span className="missions-count">{left === 1 ? 'Last day!' : `${left} days left`}</span>
      </header>
      {gain ? (
        <p className="event-gain">
          <b>+{gain.points} pts</b>
          {gain.bonus > 0 && <span> · incl. +{gain.bonus} {theme.name.split(' ')[0]} bonus</span>}
        </p>
      ) : (
        <p className="event-rule">
          Solved letters score points. <b>{theme.rule}.</b>
        </p>
      )}
      <div className="event-bar" role="group" aria-label={`${state.points} of ${EVENT_TOP} points`}>
        <i style={{ width: pct(shown) }} />
        {MILESTONES.map((m, i) => {
          const done = state.claimed.includes(i);
          const can = ready.includes(i);
          return can ? (
            <button key={i} className="event-node ready" style={{ left: pct(m.at) }} onClick={() => onClaim(i)} aria-label={`Claim ${prizeText(m.prize)}`}>
              {prizeIcon(m.prize)}
            </button>
          ) : (
            <span key={i} className={`event-node${done ? ' done' : ''}`} style={{ left: pct(m.at) }} title={`${m.at} pts · ${prizeText(m.prize)}`}>
              {done ? '✓' : prizeIcon(m.prize)}
            </span>
          );
        })}
      </div>
      <p className="event-foot">
        <b>{state.points}</b> pts
        {ready.length > 0 ? (
          <> · 🎁 tap a glowing prize to collect it</>
        ) : next ? (
          <>
            {' '}· next prize at {next.at}: {prizeText(next.prize)}
          </>
        ) : (
          <> · track complete! 🏆</>
        )}
      </p>
    </section>
  );
}
