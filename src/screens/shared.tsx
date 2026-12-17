import { type CSSProperties, useEffect, useMemo, useState } from 'react';
import { type Kind, bestStreakOf, dailyNumber } from '../game';
import { fullMonths, pastTops } from '../past';
import { type Progress as BadgeProgress } from '../badges';
import { ALL_DONE_BONUS, type MissionState, allClaimed, defOf, isDone, missionsFor } from '../missions';
import { type Saved } from '../store';
import { Icon, Check, PlayMark } from '../Icon';
import { flyCoins } from '../fx';
import { type StreakSaveOffer } from '../rewards';
import { sfx } from '../sound';
import { useMeaning } from '../meanings';
import { type ArtName } from '../art';
import { HOT_TIERS, LEVELS_PER_DISTRICT, headStart, hotTier, toNextTier } from '../campaign';
import { type EventState, type Prize, EVENT_TOP, MILESTONES, claimable, daysLeft, prizeText, themeFor, trackPos } from '../events';

export const progressOf = (s: Saved): BadgeProgress => ({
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
  past: { tops: pastTops(s.past), months: fullMonths(s.history, s.past, dailyNumber()) },
});

export const KIND_INFO: Record<Kind, { title: string; icon: string; art: ArtName; blurb: string }> = {
  tower: { title: 'Tower', icon: '🏗️', art: 'tower', blurb: 'An anytime climb: 7 floors, 3 to 9 letters, no clock. Fresh words every time.' },
  race: { title: 'Race', icon: '⚡', art: 'bolt', blurb: 'Five-letter words, as many as you can crack.' },
};

export const dateOf = (day: number) => new Date(2026, 10, 15 + day);

/** Time until local midnight, when the next daily goes up. Updates every minute. */
const AVATAR_COLOURS = [
  ['#ff7ab6', '#d93d82'],
  ['#ffc84d', '#e09400'],
  ['#2be0ae', '#12a57b'],
  ['#7fd4ff', '#3a9bd0'],
  ['#b99cff', '#7a4dff'],
  ['#ff9a6b', '#e0602f'],
];

/** A friend's initial on a candy disc; the same name always gets the same colour. */
/** The Tower City hot streak at a glance: three flames, lit tier by tier. */
export function HotFlames({ streak, ignite = false }: { streak: number; ignite?: boolean }) {
  const tier = hotTier(streak);
  return (
    <span className={`hot-flames t${tier}`} aria-hidden="true">
      {HOT_TIERS.map((t, i) => (
        <Icon key={t.wins} name="flame" className={i < tier ? `on${ignite && i === tier - 1 ? ' ignite' : ''}` : ''} />
      ))}
    </span>
  );
}

/** What a hot streak gives the next level, and what it takes to reach the next tier. */
export function hotStreakText(streak: number): { title: string; detail: string; next: string } {
  if (streak <= 0) return { title: 'Hot streak', detail: 'Clear levels in a row to sweep letters off the keyboard', next: '' };
  const more = toNextTier(streak);
  const next = HOT_TIERS[hotTier(streak)];
  return {
    title: `Hot streak ${streak}`,
    detail: `${headStart(streak)} letters swept on every floor`,
    next: more && next ? `${more} more in a row for ${next.sweep}` : 'Top heat!',
  };
}

export function Avatar({ name, className = '' }: { name: string; className?: string }) {
  let h = 0;
  for (const ch of name.toLowerCase()) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const [a, b] = AVATAR_COLOURS[h % AVATAR_COLOURS.length];
  return (
    <span className={`rival-avatar ${className}`} aria-hidden="true" style={{ background: `linear-gradient(180deg, ${a}, ${b})` }}>
      {[...name][0]?.toUpperCase()}
    </span>
  );
}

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

export const TABS: { name: 'home' | 'city' | 'rewards' | 'badges' | 'shop'; art: ArtName; label: string }[] = [
  { name: 'home', art: 'tower', label: 'Play' },
  { name: 'city', art: 'city', label: 'City' },
  { name: 'rewards', art: 'gift', label: 'Rewards' },
  { name: 'badges', art: 'medal', label: 'Profile' },
  { name: 'shop', art: 'bag', label: 'Shop' },
];

/** The bottom bar; a dot marks a tab with something waiting (rewards to collect, a star chest to open). */
export function TabBar({ current, dots, onGo }: { current: string; dots: Partial<Record<string, boolean>>; onGo: (name: string) => void }) {
  return (
    <nav className="tabbar" aria-label="Sections">
      {TABS.map((t) => (
        <button key={t.name} className={current === t.name ? 'on' : ''} aria-current={current === t.name ? 'page' : undefined} onClick={() => onGo(t.name)}>
          <span aria-hidden="true">
            <Icon name={t.art} />
            {dots[t.name] && <i className="tab-dot" />}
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
          const got = Math.min(state.progress[i] ?? 0, m.goal);
          return (
            <li key={m.id} className={`${finished ? 'complete' : ''}${claimed ? ' claimed' : ''}${highlight.includes(i) ? ' fresh' : ''}`}>
              <span className="mission-icon" aria-hidden="true">
                <Icon name={def.art} />
              </span>
              <span className="mission-body">
                <strong>{def.text(m.goal)}</strong>
                <span className="badge-progress" aria-label={`${got} of ${m.goal}`}>
                  <i style={{ transform: `scaleX(${got / m.goal})` }} />
                  <em>
                    {got}/{m.goal}
                  </em>
                </span>
              </span>
              {claimed ? (
                <span className="mission-claimed" role="img" aria-label="Claimed">
                  <Check />
                </span>
              ) : finished ? (
                <button
                  className="claim"
                  onClick={(e) => {
                    flyCoins(e.currentTarget);
                    onClaim(i);
                  }}
                >
                  +{m.reward} <Icon name="coin" />
                </button>
              ) : (
                <span className="mission-reward">
                  <Icon name="coin" />
                  {m.reward}
                </span>
              )}
            </li>
          );
        })}
      </ul>
      {everything && !state.bonusClaimed ? (
        <button
          className="btn primary bonus-claim"
          onClick={(e) => {
            flyCoins(e.currentTarget, 12);
            onClaim(-1);
          }}
        >
          <Icon name="gift" /> All done! Claim +{ALL_DONE_BONUS} <Icon name="coin" />
        </button>
      ) : (
        <p className="missions-bonus">
          {state.bonusClaimed ? (
            <>
              <Icon name="sparkle" /> All missions cleared · new ones tomorrow
            </>
          ) : (
            <>
              Clear all three for a <Icon name="gift" /> +{ALL_DONE_BONUS} bonus
            </>
          )}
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

const prizeShort = (p: Prize) => ('coins' in p ? `${p.coins}` : 'lives' in p ? `×${p.lives}` : 'Shield');
const prizeArt = (p: Prize): ArtName => ('coins' in p ? 'coin' : 'lives' in p ? 'heart' : 'shield');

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
  const pct = (n: number) => `${trackPos(n) * 100}%`;
  const next = MILESTONES.find((m) => m.at > state.points);
  return (
    <section className={`event-track${gain ? ' compact' : ''}`} data-event={theme.id} aria-labelledby="event-title">
      <header>
        <h2 id="event-title" className="section-title">
          <Icon name={theme.art} /> {theme.name}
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
            <button
              key={i}
              className="event-node ready"
              style={{ left: pct(m.at) }}
              onClick={(e) => {
                if ('coins' in m.prize) flyCoins(e.currentTarget);
                onClaim(i);
              }}
              aria-label={`Claim ${prizeText(m.prize)}`}
            >
              <Icon name={prizeArt(m.prize)} />
            </button>
          ) : (
            <span key={i} className={`event-node${done ? ' done' : ''}`} style={{ left: pct(m.at) }} title={`${m.at} pts · ${prizeText(m.prize)}`}>
              {done ? <Check /> : <Icon name={prizeArt(m.prize)} />}
            </span>
          );
        })}
      </div>
      <p className="event-foot">
        <b>{state.points}</b> pts
        {ready.length > 0 ? (
          <> · tap a glowing prize to collect it</>
        ) : next ? (
          <>
            {' '}· next prize at {next.at}: <Icon name={prizeArt(next.prize)} /> {prizeShort(next.prize)}
          </>
        ) : (
          <>
            {' '}· track complete! <Icon name="trophy" />
          </>
        )}
      </p>
    </section>
  );
}

/** Save a fallen streak: a shield bought since, a shield's worth of coins, or an ad. */
export function StreakSaveCard({ offer, lost, note, onSave }: { offer: StreakSaveOffer; lost: number; note: string; onSave: () => Promise<boolean> }) {
  const [busy, setBusy] = useState(false);
  return (
    <div className="streak-save">
      <span className="streak-save-icon" aria-hidden="true">
        <Icon name="shield" />
      </span>
      <div>
        <strong>Save your {lost}‑day streak?</strong>
        <small>{note}</small>
      </div>
      <button
        className="claim"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          if (await onSave()) sfx.badge();
          setBusy(false);
        }}
        aria-label={offer.via === 'shield' ? 'Use a shield to save it' : offer.via === 'coins' ? `Save it for ${offer.cost} coins` : 'Save it by watching an ad'}
      >
        {offer.via === 'shield' ? (
          <>
            Use <Icon name="shield" />
          </>
        ) : offer.via === 'coins' ? (
          <>
            {offer.cost} <Icon name="coin" />
          </>
        ) : (
          <>
            <PlayMark /> Watch ad
          </>
        )}
      </button>
    </div>
  );
}

/** A word's meaning in one short line ("noun · A tall building"), once it has loaded. */
export function MeaningLine({ word }: { word: string }) {
  const m = useMeaning(word);
  if (!m) return null;
  return (
    <span className="meaning">
      <i>{m.pos}</i> {m.text}
    </span>
  );
}
