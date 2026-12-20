import { type CSSProperties, type KeyboardEvent as KeyEvent, useEffect, useRef, useState } from 'react';
import { highlight, showGoals } from '../journey';
import { preloadMeanings } from '../meanings';
import {
  type Board,
  type Challenge,
  floorsOf,
  goalOf,
  tierOf,
  type Result,
  type Score,
  TOWER_LENGTHS,
  compareScores,
  encodeChallenge,
  scoreOf,
  shareText,
  unit,
} from '../game';
import { type Badge } from '../badges';
import { type XpGain, levelOf } from '../levels';
import { type MissionState, defOf, isDone, missionsFor } from '../missions';
import { shareCard } from '../shareCard';
import { type TowerStyle } from '../towerStyles';
import { shareBase, shareLink } from '../native';
import { JAR } from '../monetize';
import { bookPrize, lastBookPage, nextBookPage } from '../book';
import { dayDate } from '../past';
import { type CoinGain, type StreakPrize, type StreakSaveOffer, nextStreakPrize } from '../rewards';
import { sfx } from '../sound';
import { Avatar, EventTrack, HotFlames, Missions, NextTowerIn, StreakSaveCard, hotStreakText, useCountUp, Confetti, MeaningLine } from './shared';
import { type EventState } from '../events';
import { LEVELS_PER_DISTRICT, LEVEL_COUNT, STAR_CHEST, districtOf, hotTier, starChest } from '../campaign';
import { Icon, PlayMark } from '../Icon';

export interface DoneProps {
  games: number;
  aim?: number;
  personalGoal?: number;
  result: Result;
  /** The coin jar before and after this game. */
  jar?: { before: number; after: number };
  /** Words this game added to the word book, and how many it holds now. */
  fresh?: string[];
  bookSize?: number;
  /** A daily streak milestone this climb reached, and what it paid. */
  streakPrize?: StreakPrize;
  /** Word book prize pages this game reached. */
  bookPages?: number[];
  /** A past tower: how full its calendar month is now, and whether this climb filled it. */
  pastMonth?: { month: number; year: number; days: number; topped: number };
  fullMonth?: boolean;
  challenge: Challenge | null;
  newBest: boolean;
  best?: Score;
  badges: Badge[];
  xp: XpGain;
  xpBefore: number;
  coins: CoinGain;
  completed: number[];
  /** Colours to build the tower in. */
  towerStyle?: TowerStyle;
  event: { before: number; points: number; bonus: number };
  eventState: EventState;
  onClaimEvent: (i: number) => void;
  today: number;
  missions: MissionState;
  onClaim: (i: number) => void;
  nextBadge?: Badge;
  nextBadgeValue: number;
  name: string;
  onName: (name: string) => void;
  /** The daily streak this fallen tower ended (0 if there wasn't one). */
  lostStreak: number;
  /** How the lost streak can be saved right now, if it can. */
  streakSave?: StreakSaveOffer | null;
  onSaveStreak?: () => Promise<boolean>;
  /** Offer reminders (the game's own card, before the system prompt); called with the answer. */
  reminderAsk?: (yes: boolean) => void;
  onShared: () => Badge[];
  /** Watch an ad to double this game's coins; resolves true when granted. */
  onDouble?: () => Promise<boolean>;
  streak: number;
  bestStreak: number;
  /** A shield saved the streak when this daily tower fell. */
  shielded: boolean;
  againLabel: string;
  /** Lives the again button spends (a Tower City retry): one, or none while unlimited lives run. */
  againLives?: 1 | '∞';
  /** Tower City hot streak after this level, and the streak this level lost (0 if none). */
  hot?: { streak: number; lost: number };
  /** Map stars before and after this level, and star chests opened: new stars fill the chest. */
  chest?: { before: number; after: number; opened: number };
  onAgain: () => void;
  onHome: () => void;
}

export function Done(props: DoneProps) {
  const { result, challenge, newBest, best, name, onName, streak, bestStreak, againLabel, againLives, onAgain, onHome } = props;
  const [badges, setBadges] = useState(props.badges);
  useEffect(() => {
    if (!props.badges.length) return;
    const t = setTimeout(() => sfx.badge(), 900);
    return () => clearTimeout(t);
  }, [props.badges.length]);
  const score = scoreOf(result);
  const shown = useCountUp(score.solved);
  const [shared, setShared] = useState<'copied' | 'failed' | null>(null);
  const [saving, setSaving] = useState<'saved' | null>(null);
  const tower = result.kind === 'tower';
  const dailyTower = tower && !!result.daily;
  // Every tower is a climb to the top now: daily or anytime.
  const goal = goalOf(result);
  const top = tower && score.solved >= goal;
  // Fell on the very top floor: the closest call there is.
  const soClose = tower && !top && !result.gaveUp && goal - score.solved === 1;
  // Daily games are the same for everyone already, so they share the game itself; everything else shares a challenge.
  // Levels are the same for everyone too (and a challenge link can't carry their floor lengths).
  const challengeable = !result.daily && !result.level;
  const endless = !!result.endless;

  const versus = challenge ? compareScores(score, challenge) : 0;
  const rival = challenge?.name || 'your friend';
  const moment = highlight(result, props.personalGoal);
  const newDay = !!result.daily && result.daily < props.today;
  const headline = challenge
    ? versus > 0
      ? `You beat ${rival}!`
      : versus < 0
        ? `${rival} takes it`
        : 'Dead heat!'
    : result.level
      ? top
        ? result.level === LEVEL_COUNT ? 'Tower City complete!' : `Level ${result.level} cleared!`
        : soClose
          ? `Level\u00a0${result.level} — so\u00a0close!`
          : `Level\u00a0${result.level} — the\u00a0tower\u00a0fell`
      : endless
        ? newBest
          ? 'New best height!'
          : result.gaveUp
            ? 'Climb ended'
            : `Sky Climb · tier ${tierOf(score.solved + 1)}`
      : tower
      ? top
        ? result.powers.length === 0
          ? 'Flawless climb!'
          : 'You reached the top!'
        : result.gaveUp
          ? `You stopped at floor ${score.solved + 1}`
          : soClose
            ? 'So close! Fell on the top floor'
            : 'The tower fell'
      : score.solved === 0
        ? 'Tough one'
        : newBest
          ? 'New best!'
          : result.endedEarly
            ? 'Ended early'
            : "Time's up!";

  // Ring a chime as each star pops in on a cleared level.
  useEffect(() => {
    if (!result.level || !top) return;
    const ts = Array.from({ length: result.stars ?? 0 }, (_, i) => setTimeout(() => sfx.star(i + 1), 650 + (i + 1) * 280));
    return () => ts.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Enter plays again — but not in the first moments, when a player still
  // typing as the clock hit zero would skip straight past their score.
  const againRef = useRef(onAgain);
  againRef.current = onAgain;
  useEffect(() => {
    const readyAt = Date.now() + 1500;
    const onKey = (e: KeyboardEvent) => {
      const busy = e.target instanceof Element && !!e.target.closest('button, input, summary, [role=button], [role=dialog]');
      if (e.key === 'Enter' && !e.repeat && !e.defaultPrevented && Date.now() > readyAt && !busy) againRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Draw the share picture as soon as results appear: iOS only allows the share
  // sheet right after a tap, so there's no time to draw it then.
  const [card, setCard] = useState<Blob | null>(null);
  useEffect(() => {
    let live = true;
    shareCard(result, { streak: dailyTower ? streak : 0, hot: top ? props.hot?.streak : 0, name: name.trim(), palette: props.towerStyle })
      .then((b) => live && setCard(b))
      .catch(() => {});
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result]);

  async function share() {
    const base = shareBase();
    const url = challengeable
      ? `${base}#${encodeChallenge({ kind: result.kind, seed: result.seed, minutes: result.minutes, name: name.trim(), ...score, ...(endless && { endless }) })}`
      : base;
    const text = shareText(result, dailyTower ? streak : 0, props.hot?.streak ?? 0);
    const earned = props.onShared();
    if (earned.length) {
      setBadges([...badges, ...earned]);
      sfx.badge();
    }
    const outcome = await shareLink({
      title: tower ? 'Word Tower' : 'Word Tower · Race',
      text,
      url,
      image: card,
      fileName: tower ? 'word-tower.png' : 'word-race.png',
    });
    if (outcome === 'copied' || outcome === 'failed') setShared(outcome);
  }

  const shareLabel =
    shared === 'copied'
      ? 'Copied — paste it anywhere'
      : challenge
        ? 'Send your score back'
        : challengeable
          ? 'Challenge a friend'
          : tower
            ? 'Share my tower'
            : 'Share my score';

  return (
    <main className={`screen done ${result.kind}${tower && !top ? ' fell' : ''}`}>
      <button className="icon-btn home-btn" onClick={onHome} aria-label={result.level ? 'Back to Tower City' : 'Home'}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 11l8-7 8 7M6 9.5V20h12V9.5" />
        </svg>
      </button>
      {score.solved > 0 && versus >= 0 && (!tower || top || versus > 0 || (endless && newBest)) && <Confetti big={top || (endless && newBest)} />}
      <h1 className="eyebrow">{headline}</h1>
      {result.level && top && (
        <div className="level-stars" role="img" aria-label={`${result.stars} of 3 stars`}>
          {[1, 2, 3].map((n) => (
            <Icon
              key={n}
              name={n <= (result.stars ?? 0) ? 'star' : 'star-empty'}
              className={n <= (result.stars ?? 0) ? 'on' : ''}
              style={{ '--n': n } as CSSProperties}
            />
          ))}
        </div>
      )}
      <div className="big-score">
        {shown}
        {tower && !endless && <small>/{goal}</small>}
      </div>
      <p className="score-line">
        {tower ? (score.solved === 1 ? 'floor' : 'floors') : score.solved === 1 ? 'word' : 'words'}{' '}
        {dailyTower && !newDay ? 'climbed today' : endless ? 'high' : tower ? 'climbed' : result.endedEarly ? 'before you called it' : `in ${result.minutes} minutes`}
      </p>
      {moment && <p className="climb-moment"><Icon name="star" /> {moment}</p>}
      {result.level && top && result.level % LEVELS_PER_DISTRICT === 0 && result.level < LEVEL_COUNT && <DistrictUnlocked first={result.level + 1} />}
      {showGoals(props.games) && props.hot && (top || props.hot.lost > 0) && <HotLine {...props.hot} />}
      {showGoals(props.games) && props.chest && props.chest.after > props.chest.before && <ChestLine {...props.chest} />}
      {result.daily && (
        <p className="daily-tag">
          Daily {tower ? 'tower' : 'race'} #{result.daily} · {newDay ? 'a new one is ready' : <>next in <NextTowerIn /></>}
        </p>
      )}
      {result.past && props.pastMonth && <PastLine day={result.past} top={top} month={props.pastMonth} full={!!props.fullMonth} />}

      {/* While a save is on offer the card says it all; the line comes back once it's saved. */}
      {dailyTower && !(props.streakSave && !props.shielded && !top) && (
        <p className={`streak-line${top || props.shielded ? ' hot' : ''}${saving === 'saved' ? ' saved' : ''}`} aria-live="polite">
          {top ? <Icon name="flame" /> : props.shielded ? <Icon name="shield" /> : null}{' '}
          {newDay ? 'Today’s tower is waiting on Home.' : top
            ? streak > 1
              ? `${streak}-day streak${streak >= bestStreak ? ' — your best yet!' : ` · best ${bestStreak}`}`
              : 'Streak started — come back tomorrow!'
            : props.shielded
              ? `Shield used — your ${streak}-day streak is safe!`
              : props.lostStreak > 0
                ? `Your ${props.lostStreak}-day streak ends here. A new tower goes up tomorrow.`
                : score.solved > 0
                  ? `Tomorrow’s goal · clear floor ${score.solved + 1}`
                  : 'Tomorrow brings a fresh set of words.'}
        </p>
      )}
      {props.streakPrize && <StreakPrizeLine prize={props.streakPrize} />}
      {dailyTower && top && !props.streakPrize && <NextStreakPrize streak={streak} />}
      {dailyTower && props.streakSave && !props.shielded && (
        <StreakSaveCard
          offer={props.streakSave}
          lost={props.lostStreak}
          note="This fall ends it, unless a shield covers today."
          onSave={async () => {
            const ok = (await props.onSaveStreak?.()) ?? false;
            if (ok) setSaving('saved');
            return ok;
          }}
        />
      )}
      {dailyTower && props.reminderAsk && !props.streakSave && <ReminderAsk onAnswer={props.reminderAsk} top={top} />}

      {challenge && (
        <div className="versus">
          <div className={versus >= 0 ? 'lead' : ''}>
            {versus > 0 && <Icon name="crown" className="versus-crown" label="Winner" />}
            <Avatar name={name.trim() || 'You'} />
            <small>You</small>
            <b>{score.solved}</b>
          </div>
          <span className="vs-mark small" aria-label="versus">
            VS
          </span>
          <div className={versus <= 0 ? 'lead' : ''}>
            {versus < 0 && <Icon name="crown" className="versus-crown" label="Winner" />}
            <Avatar name={challenge.name || '?'} />
            <small>{rival}</small>
            <b>{challenge.solved}</b>
          </div>
        </div>
      )}
      {challenge && versus !== 0 && score.solved === challenge.solved && (
        <p className="muted">Level on {tower ? 'floors' : 'words'}, decided on fewest guesses.</p>
      )}

      {score.solved > 0 && !moment && (
        <p className="muted">
          {(score.guesses / score.solved).toFixed(1)} guesses per word ·{' '}
          {result.powers.length ? `${result.powers.length} power-up${result.powers.length === 1 ? '' : 's'}` : 'no power-ups'}
          {newBest && challenge ? ' · new personal best' : ''}
          {!newBest && best ? ` · your best is ${best.solved}` : ''}
        </p>
      )}

      {tower && <TowerView boards={result.boards} goal={endless ? undefined : goal} endless={endless} cheer={endless && newBest} lengths={floorsOf(result)} palette={props.towerStyle} />}

      {(!tower || result.unfinished || result.boards.some(b => b.forgiven)) && <GotAway boards={result.boards} unfinished={result.unfinished} />}
      <XpRow gain={props.xp} before={props.xpBefore} />
      <CoinRow gain={props.coins} />
      <details className="earned-details" open={showGoals(props.games) && (badges.length > 0 || props.completed.length > 0)}>
        <summary>
          Progress &amp; rewards
          {badges.length + props.completed.length > 0 && <b>{badges.length + props.completed.length} new</b>}
        </summary>
        <div className="earned-list">
          {!showGoals(props.games) && props.hot && (top || props.hot.lost > 0) && <HotLine {...props.hot} />}
          {!showGoals(props.games) && props.chest && props.chest.after > props.chest.before && <ChestLine {...props.chest} />}
          {props.jar && <JarLine {...props.jar} />}
          {props.fresh && props.fresh.length > 0 && <BookLine fresh={props.fresh} size={props.bookSize ?? props.fresh.length} pages={props.bookPages} />}
          {props.onDouble && props.coins.total >= 10 && <DoubleCoins amount={props.coins.total} onDouble={props.onDouble} />}
          {props.event.points > 0 && <EventTrack state={props.eventState} day={props.today} onClaim={props.onClaimEvent} gain={props.event} />}
          {props.completed.length > 0 && <Missions state={props.missions} onClaim={props.onClaim} highlight={props.completed} />}
          {badges.length > 0 && <NewBadges badges={badges} />}
          {badges.length === 0 && props.nextBadge && <AlmostThere badge={props.nextBadge} value={props.nextBadgeValue} />}
        </div>
      </details>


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
        {props.aim ? (
          <p className="next-attempt"><Icon name="flag" /> New tower · your streak won’t change</p>
        ) : showGoals(props.games) ? <NextMission state={props.missions} /> : null}
        <button className="btn primary play-next" onClick={onAgain}>
          {againLabel}
          {againLives && (
            <span className="cost-chip">
              <Icon name="heart" label={againLives === 1 ? '1 life' : 'unlimited lives'} />
              {againLives}
            </span>
          )}
        </button>
        <button className="btn secondary" onClick={share}>
          {shareLabel}
        </button>
      </div>

    </main>
  );
}

/** The unfinished mission closest to done: a nudge to play one more. */
export function NextMission({ state }: { state: MissionState }) {
  const list = missionsFor(state.day);
  const open = list
    .map((m, i) => ({ m, i, ratio: state.progress[i] / m.goal }))
    .filter(({ i }) => !isDone(state, i))
    .sort((a, b) => b.ratio - a.ratio)[0];
  if (!open) return null;
  const def = defOf(open.m.id);
  return (
    <p className="next-mission">
      <Icon name={def.art} /> {def.text(open.m.goal)}{' '}
      <span className="nowrap">
        <em className="mission-count">
          {state.progress[open.i]}/{open.m.goal}
        </em>{' '}
        →{' '}
        <b>
          <Icon name="coin" />
          {open.m.reward}
        </b>
      </span>
    </p>
  );
}

/** What this game dropped in the coin jar, and a nudge when it's ready to open. */
export function JarLine({ before, after }: { before: number; after: number }) {
  if (after <= before) return null;
  const nowReady = before < JAR.min && after >= JAR.min;
  return (
    <p className={`jar-line${nowReady ? ' ready' : ''}`}>
      <Icon name="coin-jar" />
      <span>
        +{after - before} in your coin jar
        {nowReady ? ' — ready to open in the Shop!' : after >= JAR.max ? ' — it’s full' : ''}
      </span>
      <b>{after.toLocaleString()}</b>
    </p>
  );
}

/** Topped today: how far it is to the next streak prize. */
function NextStreakPrize({ streak }: { streak: number }) {
  const next = nextStreakPrize(streak);
  const days = next.days - streak;
  return (
    <p className="streak-next">
      Next streak prize in <b>{days === 1 ? 'one more day' : `${days} days`}</b>:{' '}
      <span className="streak-target-prize" role="img" aria-label={`${next.coins} coins${next.shields ? ' and a shield' : ''}`}>
        <Icon name="coin" />
        {next.coins}
        {next.shields > 0 && <Icon name="shield" />}
      </span>
    </p>
  );
}

/** A past tower caught up on: the day it was, and how full its month's calendar is now. */
function PastLine({ day, top, month, full }: { day: number; top: boolean; month: NonNullable<DoneProps['pastMonth']>; full: boolean }) {
  useEffect(() => {
    if (!full) return;
    const t = setTimeout(() => sfx.chest('epic'), 1100);
    return () => clearTimeout(t);
  }, [full]);
  const name = new Date(month.year, month.month, 1).toLocaleDateString(undefined, { month: 'long' });
  return (
    <>
      <p className="daily-tag">
        Daily tower #{day} · {dayDate(day).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })}
      </p>
      <p className={`jar-line past-line${full ? ' ready' : ''}`} style={{ '--fill': month.topped / month.days } as CSSProperties}>
        <Icon name={full ? 'calendar-star' : 'calendar'} />
        <span>
          {full ? (
            <>
              Full month! <em>Every {name} tower topped</em>
            </>
          ) : (
            <>
              {top ? 'Caught up! ' : ''}
              {name}: <b>{month.topped}/{month.days}</b> towers topped
            </>
          )}
        </span>
      </p>
    </>
  );
}

/** A streak milestone: the daily habit pays off. */
function StreakPrizeLine({ prize }: { prize: StreakPrize }) {
  // A chest's fanfare as the line pops in.
  useEffect(() => {
    const t = setTimeout(() => sfx.chest(prize.shields ? 'epic' : 'rare'), 1100);
    return () => clearTimeout(t);
  }, [prize.shields]);
  return (
    <p className="jar-line streak-prize ready">
      <Icon name="flame" />
      <span>
        {prize.days}-day streak prize! <em>+{prize.coins} coins</em>
        {prize.shields > 0 && (
          <>
            {' '}
            and {prize.shields === 1 ? 'a streak shield' : `${prize.shields} streak shields`}
          </>
        )}
      </span>
      {prize.shields > 0 && <Icon name="shield" />}
    </p>
  );
}

/** New words for the word book: collecting is half the fun, and every page of it pays. */
export function BookLine({ fresh, size, pages = [] }: { fresh: string[]; size: number; pages?: number[] }) {
  const page = pages[pages.length - 1];
  useEffect(() => {
    if (!page) return;
    const t = setTimeout(() => sfx.badge(), 1300);
    return () => clearTimeout(t);
  }, [page]);
  const next = nextBookPage(size);
  const from = lastBookPage(size);
  return (
    <p className={`jar-line book-line${page ? ' ready' : ''}`} style={{ '--fill': (size - from) / (next - from) } as CSSProperties}>
      <Icon name="books" />
      <span>
        +{fresh.length} new {fresh.length === 1 ? 'word' : 'words'}
        {page ? (
          <>
            {' '}— word book hit {page.toLocaleString()}! <em>+{pages.reduce((n, m) => n + bookPrize(m), 0)} coins</em>
          </>
        ) : (
          ' in your word book'
        )}
      </span>
      <b aria-label={`${size} of ${next} words to the next prize`}>
        {size.toLocaleString()}
        <small>/{next.toLocaleString()}</small>
      </b>
    </p>
  );
}

/** Coins earned this game, rolling up like a slot machine. */
export function CoinRow({ gain }: { gain: CoinGain }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (shown >= gain.total) return;
    const step = Math.max(1, Math.ceil(gain.total / 24));
    const t = setTimeout(
      () => {
        const next = Math.min(gain.total, shown + step);
        setShown(next);
        // Chime every step; a tap only when the total lands.
        sfx.coin(next === gain.total);
      },
      shown === 0 ? 900 : 45,
    );
    return () => clearTimeout(t);
  }, [shown, gain.total]);
  if (gain.total === 0) return null;
  return (
    <section className="coin-row" aria-label={`${gain.total} coins earned`}>
      <Icon name="coin" className="coin-stack" />
      <strong>+{shown}</strong>
      <small>{gain.parts.map((p) => `${p.label} +${p.coins}`).join(' · ')}</small>
    </section>
  );
}

/** XP earned this game, filling the level bar; celebrates a level-up. */
export function XpRow({ gain, before }: { gain: XpGain; before: number }) {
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
    <section
      className={`xp-row${leveled ? ' leveled' : ''}`}
      aria-label={`${gain.total} XP earned. ${leveled ? 'Level up! ' : ''}Level ${to.level}, ${to.title}`}
    >
      {leveled && (
        <span className="level-ring pop" aria-hidden="true">
          {to.level}
        </span>
      )}
      <div className="xp-head">
        <strong>+{gain.total} XP</strong>
        <span>{leveled ? `Level up! ${to.title}` : `Level ${to.level} · ${to.title}`}</span>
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
export function AlmostThere({ badge, value }: { badge: Badge; value: number }) {
  return (
    <section className="almost" aria-label={`Next badge: ${badge.name}`}>
      <span className="almost-icon" aria-hidden="true">
        <Icon name={badge.art} />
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

/** "Remind me?" — the game's own question, so the phone's one-time prompt comes when it's wanted. */
function ReminderAsk({ onAnswer, top }: { onAnswer: (yes: boolean) => void; top: boolean }) {
  return (
    <div className="streak-save reminder-ask">
      <span className="streak-save-icon" aria-hidden="true">
        <Icon name="bell" />
      </span>
      <div>
        <strong>{top ? 'Keep the streak going?' : 'Get back up tomorrow?'}</strong>
        <small>An evening nudge for each day's tower, and one before a streak runs out.</small>
      </div>
      <span className="reminder-buttons">
        <button className="claim" onClick={() => onAnswer(true)}>
          Remind me
        </button>
        <button className="btn link" onClick={() => onAnswer(false)}>
          Not now
        </button>
      </span>
    </div>
  );
}

export function NewBadges({ badges }: { badges: Badge[] }) {
  return (
    <section className={`new-badges${badges.length > 2 ? ' many' : ''}${badges.length > 4 ? ' lots' : ''}`} aria-label="New badges">
      <h2>{badges.length === 1 ? 'New badge!' : `${badges.length} new badges!`}</h2>
      <ul>
        {badges.map((b, i) => (
          <li key={b.id} style={{ '--n': i } as CSSProperties}>
            <span aria-hidden="true">
              <Icon name={b.art} />
            </span>
            <strong>{b.name}</strong>
            <small>{b.desc}</small>
          </li>
        ))}
      </ul>
    </section>
  );
}

export const TOWER_COLORS = ['mint', 'sun', 'orange', 'pink', 'violet', 'sky', 'mint', 'sun'];

/**
 * The tower you built: one floor per solved word, newest on top. A daily tower
 * also shows the floor it fell on and the floors still to climb.
 */
export function TowerView({
  boards,
  goal,
  endless = false,
  cheer = false,
  lengths,
  palette,
}: {
  boards: Board[];
  goal?: number;
  /** A Sky Climb: no top, but the floor it fell on still shows. */
  endless?: boolean;
  /** Brix cheers even though it fell (a Sky Climb's new best). */
  cheer?: boolean;
  lengths?: readonly number[];
  palette?: TowerStyle;
}) {
  const floors = boards.filter((b) => b.solved);
  const fellOn = goal || endless ? boards.find((b) => !b.solved && !b.forgiven) : undefined;
  type Slot = { word?: string; kind: 'built' | 'fell' | 'empty'; n: number; len: number };
  const slots: Slot[] = floors.map((b, n) => ({ word: b.word, kind: 'built', n, len: b.word.length }));
  if (endless && fellOn) slots.push({ word: fellOn.word, kind: 'fell', n: slots.length, len: fellOn.word.length });
  if (goal) {
    if (fellOn) slots.push({ word: fellOn.word, kind: 'fell', n: slots.length, len: fellOn.word.length });
    while (slots.length < goal) slots.push({ kind: 'empty', n: slots.length, len: lengths?.[slots.length] ?? TOWER_LENGTHS[slots.length] });
  }
  const shown = goal ? slots : slots.slice(-7);
  // The highest built floor wears the roof; a tower climbed to the top flies a flag.
  const roofAt = shown.map((x) => x.kind).lastIndexOf('built');
  const topped = !!goal && floors.length >= goal;
  // Tap a floor to read its word's meaning underneath.
  const [picked, setPicked] = useState<string | null>(fellOn?.word ?? null);
  const pick = (word: string) => {
    preloadMeanings();
    setPicked((p) => (p === word ? null : word));
  };
  return (
    <section className="tower-view" aria-label={`Your tower: ${floors.map((b) => b.word).join(', ')}`}>
      {shown
        .map((slot, i) => (
          <div
            key={slot.n}
            className={`floor ${slot.kind === 'built' ? TOWER_COLORS[slot.n % TOWER_COLORS.length] : slot.kind}${
              i === roofAt && (!goal || topped) ? ` roof${topped ? ' flag' : ''}` : ''
            }${slot.word ? ' tappable' : ''}${slot.word && slot.word === picked ? ' picked' : ''}`}
            {...(slot.word && {
              role: 'button',
              tabIndex: 0,
              'aria-label': `${slot.word}: show its meaning`,
              'aria-pressed': slot.word === picked,
              onClick: () => pick(slot.word!),
              onKeyDown: (e: KeyEvent) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), pick(slot.word!)),
            })}
            style={
              {
                '--n': i,
                '--len': slot.len,
                ...(palette && slot.kind === 'built' && { '--c': palette.bricks[slot.n % palette.bricks.length], '--lip': palette.lips[slot.n % palette.lips.length] }),
              } as CSSProperties
            }
          >
            {slot.word ? [...slot.word].map((letter, j) => <i key={j}>{letter}</i>) : <i>{slot.len} letters</i>}
          </div>
        ))
        .reverse()}
      {!goal && slots.length > shown.length && <p className="more">+ {unit('tower', slots.length - shown.length)} below</p>}
      <span className="ground" aria-hidden="true">
        {/* Brix the builder stands by the tower: cheering at the top, glum if it fell. */}
        <Icon name={topped || cheer ? 'buddy-cheer' : fellOn ? 'buddy-sad' : 'buddy'} className={`ground-buddy${topped || cheer ? ' cheer' : ''}`} />
      </span>
      <p className={`floor-meaning${picked ? ' on' : ''}`} aria-live="polite">
        {picked ? (
          <>
            <b>{picked}</b> <MeaningLine word={picked} />
          </>
        ) : (
          'Tap a word for its meaning'
        )}
      </p>
    </section>
  );
}

/** Every word that beat you, so you always find out what it was. */
export function GotAway({ boards, unfinished }: { boards: Board[]; unfinished?: string }) {
  const missed = boards.filter((b) => !b.solved);
  const count = missed.length + (unfinished ? 1 : 0);
  if (count === 0) return null;
  return (
    <section className="got-away">
      <h2>{count === 1 ? 'The one that got away' : 'The ones that got away'}</h2>
      <ul className="missed-words">
        {missed.map((b, i) => (
          <li key={i}>
            <b>{b.word}</b>
            <MeaningLine word={b.word} />
          </li>
        ))}
        {unfinished && (
          <li className="timed-out" title="Time ran out on this one">
            <b>
              <Icon name="stopwatch" /> {unfinished}
            </b>
            <MeaningLine word={unfinished} />
          </li>
        )}
      </ul>
    </section>
  );
}

export function Recap({ boards }: { boards: Board[] }) {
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

/** The optional reward ad on results: double this game's coins, once. */
function DoubleCoins({ amount, onDouble }: { amount: number; onDouble: () => Promise<boolean> }) {
  const [state, setState] = useState<'offer' | 'busy' | 'done'>('offer');
  if (state === 'done')
    return (
      <p className="doubled">
        <Icon name="coin" /> Doubled! +{amount} more
      </p>
    );
  return (
    <button
      className="double-coins"
      disabled={state === 'busy'}
      onClick={async () => {
        setState('busy');
        const ok = await onDouble();
        setState(ok ? 'done' : 'offer');
        if (ok) sfx.chest('epic');
      }}
    >
      <PlayMark /> <b>Double your coins</b> · +{amount} <Icon name="coin" /> <small>watch a short ad</small>
    </button>
  );
}

/** A cleared level heats up the hot streak; a fallen one puts it out. */
function HotLine({ streak, lost }: { streak: number; lost: number }) {
  const text = hotStreakText(streak);
  // This clear reached a new tier: its flame lights up.
  const hotter = lost === 0 && hotTier(streak) > hotTier(streak - 1);
  // It heats up with a whoosh as it lands (after the stars).
  useEffect(() => {
    if (lost > 0) return;
    const t = setTimeout(() => sfx.hot(), 1700);
    return () => clearTimeout(t);
  }, [lost]);
  return lost > 0 ? (
    <p className="hot-line out">
      <HotFlames streak={0} />
      <span className="hot-text">
        <b>Hot streak of {lost} lost</b>
        <small>Clear a level to light it again</small>
      </span>
    </p>
  ) : (
    <p className={`hot-line${hotter ? ' hotter' : ''}`}>
      <HotFlames streak={streak} ignite={hotter} />
      <span className="hot-text">
        <b>
          {text.title}
          {hotter && <em className="hotter-tag">Hotter!</em>}
        </b>
        <small>Next level: {text.detail}</small>
        <small className="hot-next">{text.next}</small>
      </span>
    </p>
  );
}

/** New stars drop into the star chest: its bar fills as they land, and it says when the chest is full. */
function ChestLine({ before, after, opened }: { before: number; after: number; opened: number }) {
  const from = starChest(before, opened);
  const to = starChest(after, opened);
  const [fill, setFill] = useState(from.ready ? STAR_CHEST : from.stars);
  useEffect(() => {
    const t = setTimeout(() => setFill(to.stars), 1900);
    return () => clearTimeout(t);
  }, [to.stars]);
  const full = to.ready > 0;
  return (
    <p className={`chest-line${full ? ' full' : ''}`}>
      <Icon name="chest-star" />
      <span className="chest-line-text">
        <b>{full ? 'Star chest full!' : `+${after - before} toward the star chest`}</b>
        <span className="chest-line-bar" aria-hidden="true">
          <i style={{ transform: `scaleX(${fill / STAR_CHEST})` }} />
        </span>
        <small>{full ? 'Open it on the map' : `${to.stars} of ${STAR_CHEST} stars`}</small>
      </span>
    </p>
  );
}

/** Clearing a boss opens the next district: its banner, big and bright. */
function DistrictUnlocked({ first }: { first: number }) {
  const d = districtOf(first);
  useEffect(() => {
    const t = setTimeout(() => sfx.unlock(), 1200);
    return () => clearTimeout(t);
  }, []);
  return (
    <div className="district-unlocked" style={{ '--a': d.sky[0], '--b': d.sky[1] } as CSSProperties}>
      <Icon name={d.landmark} className="district-unlocked-art" />
      <small>New district unlocked</small>
      <b>{d.name}</b>
      <small>
        Levels {first}–{first + LEVELS_PER_DISTRICT - 1}
      </small>
    </div>
  );
}
