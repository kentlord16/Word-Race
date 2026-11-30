import { type CSSProperties, useEffect, useMemo, useRef, useState } from 'react';
import {
  type Board,
  type Challenge,
  DAILY_FLOORS,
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
  streakOf,
  unit,
} from './game';
import { Play, type Progress } from './Play';
import { setSoundEnabled, sfx } from './sound';
import { type DailyTower, type Saved, bestKey, load, save } from './store';

type Screen =
  | { name: 'home' }
  | { name: 'play'; kind: Kind; seed: string; minutes: Minutes | null; challenge: Challenge | null; daily?: number }
  | { name: 'done'; result: Result; challenge: Challenge | null; newBest: boolean; best?: Score };

const KIND_INFO: Record<Kind, { title: string; icon: string; blurb: string }> = {
  tower: { title: 'Tower', icon: '🏗️', blurb: '3 to 10 letters. Every word is a floor.' },
  race: { title: 'Race', icon: '⚡', blurb: 'Five-letter words, as many as you can crack.' },
};

export function App() {
  const [saved, setSaved] = useState(load);
  const [screen, setScreen] = useState<Screen>({ name: 'home' });
  const [challenge, setChallenge] = useState(() => decodeChallenge(location.hash));

  useEffect(() => {
    save(saved);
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

  function dropChallenge() {
    setChallenge(null);
    history.replaceState(null, '', location.pathname + location.search);
  }

  function start(kind: Kind, minutes: Minutes, from: Challenge | null = null) {
    if (challenge) dropChallenge();
    setScreen({ name: 'play', kind, seed: from?.seed ?? newSeed(), minutes, challenge: from });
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
    const dailyTower = result.daily && result.kind === 'tower';
    setSaved((s) => ({
      ...s,
      games: s.games + 1,
      solved: s.solved + score.solved,
      ...(newBest && key && { best: { ...s.best, [key]: score } }),
      ...(result.daily && result.kind === 'race' && { dailyRace: { day: result.daily, solved: score.solved } }),
      ...(dailyTower && {
        dailyTower: { day: result.daily!, boards: result.boards, guesses: [], powers: result.powers, boost: NO_BOOST, done: true },
        history: {
          ...s.history,
          [result.daily!]: { floors: score.solved, top: score.solved >= DAILY_FLOORS, powers: result.powers.length },
        },
      }),
    }));
    if (!(dailyTower && score.solved < DAILY_FLOORS)) sfx.finish();
    setScreen({ name: 'done', result, challenge: from, newBest, best });
  }

  if (screen.name === 'play') {
    const dailyTower = !!screen.daily && screen.kind === 'tower';
    const resume = dailyTower && saved.dailyTower?.day === screen.daily ? saved.dailyTower : null;
    return (
      <Play
        key={screen.seed}
        kind={screen.kind}
        seed={screen.seed}
        minutes={screen.minutes}
        goal={dailyTower ? DAILY_FLOORS : undefined}
        oneShot={dailyTower}
        resume={resume ?? undefined}
        onSave={
          dailyTower ? (p: Progress) => update({ dailyTower: { day: screen.daily!, ...p, done: false } }) : undefined
        }
        onDone={(result) => finish({ ...result, daily: screen.daily }, screen.challenge)}
        onQuit={() => setScreen({ name: 'home' })}
        showPowerTip={!saved.seenPowerTip}
        onPowerTipSeen={() => update({ seenPowerTip: true })}
      />
    );
  }

  if (screen.name === 'done') {
    const { result } = screen;
    // After a daily, "again" offers the timed version of the same game.
    const againMinutes = result.minutes && !result.daily ? result.minutes : saved.minutes;
    return (
      <Done
        {...screen}
        name={saved.name}
        onName={(name) => update({ name })}
        streak={streakOf(saved.history, today)}
        bestStreak={bestStreakOf(saved.history)}
        againLabel={result.daily ? `Play a ${againMinutes}-min ${KIND_INFO[result.kind].title.toLowerCase()}` : 'Play again'}
        onAgain={() => start(result.kind, againMinutes)}
        onHome={() => setScreen({ name: 'home' })}
      />
    );
  }

  return (
    <Home
      saved={saved}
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
  onStart: (kind: Kind, minutes: Minutes, from?: Challenge | null) => void;
  onDaily: (kind: Kind) => void;
}

function Home({ saved, today, update, challenge, onDecline, onStart, onDaily }: HomeProps) {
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

      <Logo />

      {challenge && (
        <section className="card challenge">
          <p className="eyebrow">{KIND_INFO[challenge.kind].icon} You've been challenged</p>
          <p className="card-big">
            {challenge.name || 'A friend'} {challenge.kind === 'tower' ? 'built' : 'solved'}{' '}
            <b>{unit(challenge.kind, challenge.solved)}</b> in {challenge.minutes} minutes
          </p>
          <p className="muted">Same words. Same clock. Your move.</p>
          <button className="btn primary" onClick={() => onStart(challenge.kind, challenge.minutes, challenge)}>
            Accept the challenge
          </button>
          <button className="btn link" onClick={onDecline}>
            Not now
          </button>
        </section>
      )}

      <DailyTowerCard today={today} tower={tower} history={saved.history} onPlay={() => onDaily('tower')} />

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
          <button className="btn secondary big" onClick={() => onStart(kind, minutes)}>
            Start {minutes}-min {KIND_INFO[kind].title.toLowerCase()}
          </button>
        </section>
      )}

      <p className="stats">
        {saved.games > 0 && (
          <>
            <span>
              <b>{saved.games}</b> {saved.games === 1 ? 'game' : 'games'}
            </span>
            <span>
              <b>{saved.solved}</b> words cracked
            </span>
          </>
        )}
        <button className="how-toggle" onClick={() => setShowHow(!showHow)} aria-expanded={showHow}>
          {showHow ? 'Hide how to play' : 'How to play'}
        </button>
      </p>

      {showHow && <HowToPlay />}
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
        Six guesses a word (seven for 9- and 10-letter words). <b>Daily tower</b>: climb 8 floors, from 3 letters to 10, with no clock. Miss a word and the
        tower falls. Reach the top every day to build a streak.
      </p>
      <p className="muted">
        <b>Quick play</b>: as many floors or words as you can before time runs out. Stuck? Skip.
      </p>
      <ul className="how-powers">
        {POWER_UPS.map((p) => (
          <li key={p.id}>
            <span aria-hidden="true">{p.icon}</span> <b>{p.name}</b> — {p.help.toLowerCase()}
          </li>
        ))}
      </ul>
      <p className="muted">One of each power-up per game.</p>
    </section>
  );
}

const dateOf = (day: number) => new Date(2026, 10, 15 + day);

interface DailyTowerCardProps {
  today: number;
  tower: DailyTower | null;
  history: Record<number, DayResult>;
  onPlay: () => void;
}

/** Today's climb, the streak, and the last week at a glance. */
function DailyTowerCard({ today, tower, history, onPlay }: DailyTowerCardProps) {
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
        ? `Floor ${floors + 1} of ${DAILY_FLOORS} · ${TOWER_LENGTHS[floors]} letters`
        : `${DAILY_FLOORS} floors · 3 to 10 letters · no clock`;

  return (
    <section className={`daily-tower${tower?.done ? ' done' : ''}`} aria-labelledby="daily-tower-title">
      <header>
        <div>
          <p className="eyebrow">Daily #{today}</p>
          <h2 id="daily-tower-title">Daily tower</h2>
        </div>
        {streak > 0 && (
          <span className="streak-chip" aria-label={`${streak}-day streak`}>
            🔥 {streak}
          </span>
        )}
      </header>

      <div className="climb" aria-hidden="true">
        {TOWER_LENGTHS.map((n, i) => (
          <i
            key={n}
            className={i < floors ? 'built' : fell && i === floors ? 'fell' : !tower?.done && i === floors ? 'now' : ''}
            style={{ '--w': n } as CSSProperties}
          />
        ))}
      </div>
      <p className="daily-status">{status}</p>

      {!tower?.done ? (
        <>
          <button className="btn primary big" onClick={onPlay}>
            {tower && (floors > 0 || tower.guesses.length > 0) ? 'Keep climbing' : 'Start climbing'}
          </button>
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

      <Week today={today} history={history} />
    </section>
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
            className={`${r?.top ? 'top' : r ? 'fell' : ''}${d === today ? ' today' : ''}`}
            aria-label={`${dateOf(d).toLocaleDateString(undefined, { weekday: 'long' })}: ${r ? (r.top ? 'reached the top' : `${r.floors} floors`) : 'not played'}`}
          >
            <span>{label}</span>
            <b>{r?.top ? '✓' : r ? r.floors : '·'}</b>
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
  name: string;
  onName: (name: string) => void;
  streak: number;
  bestStreak: number;
  againLabel: string;
  onAgain: () => void;
  onHome: () => void;
}

function Done(props: DoneProps) {
  const { result, challenge, newBest, best, name, onName, streak, bestStreak, againLabel, onAgain, onHome } = props;
  const score = scoreOf(result);
  const shown = useCountUp(score.solved);
  const [shared, setShared] = useState<'copied' | 'failed' | null>(null);
  const tower = result.kind === 'tower';
  const dailyTower = tower && !!result.daily;
  const top = dailyTower && score.solved >= DAILY_FLOORS;
  // Untimed daily towers have no clock to match, so they share the game itself.
  const challengeable = result.minutes !== null;

  const versus = challenge ? compareScores(score, challenge) : 0;
  const rival = challenge?.name || 'your friend';
  const headline = challenge
    ? versus > 0
      ? `You beat ${rival}!`
      : versus < 0
        ? `${rival} takes it`
        : 'Dead heat!'
    : dailyTower
      ? top
        ? result.powers.length === 0
          ? '🏆 Flawless climb!'
          : '🏆 You reached the top!'
        : 'The tower fell'
      : score.solved === 0
        ? 'Tough one'
        : newBest
          ? 'New best!'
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
      ? `${base}#${encodeChallenge({ kind: result.kind, seed: result.seed, minutes: result.minutes!, name: name.trim(), ...score })}`
      : base;
    const text = shareText(result, dailyTower ? streak : 0);
    try {
      if (navigator.share) return await navigator.share({ title: tower ? 'Word Tower' : 'Word Race', text, url });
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
    <main className={`screen done ${result.kind}${dailyTower && !top ? ' fell' : ''}`}>
      {score.solved > 0 && versus >= 0 && (!dailyTower || top) && <Confetti big={top} />}
      <p className="eyebrow">{headline}</p>
      <div className="big-score">
        {shown}
        {dailyTower && <small>/{DAILY_FLOORS}</small>}
      </div>
      <p className="score-line">
        {tower ? (score.solved === 1 ? 'floor' : 'floors') : score.solved === 1 ? 'word' : 'words'}{' '}
        {dailyTower ? 'climbed today' : `in ${result.minutes} minutes`}
      </p>
      {result.daily && (
        <p className="daily-tag">
          Daily {tower ? 'tower' : 'race'} #{result.daily}
        </p>
      )}

      {dailyTower && (
        <p className={`streak-line${top ? ' hot' : ''}`}>
          {top
            ? streak > 1
              ? `🔥 ${streak}-day streak${streak >= bestStreak ? ' — your best yet!' : ` · best ${bestStreak}`}`
              : '🔥 Streak started — come back tomorrow!'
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

      {tower && (score.solved > 0 || dailyTower) && <TowerView boards={result.boards} goal={dailyTower ? DAILY_FLOORS : undefined} />}
      <GotAway boards={result.boards} unfinished={result.unfinished} />

      <div className="actions">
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
        <button className="btn primary big" onClick={share}>
          {shareLabel}
        </button>
        {shared === 'failed' && <p className="muted">Couldn't share from this browser.</p>}
        <button className="btn secondary" onClick={onAgain}>
          {againLabel}
        </button>
        <button className="btn link" onClick={onHome}>
          Home
        </button>
      </div>

      {!tower && score.solved > 0 && <Recap boards={result.boards.filter((b) => b.solved)} />}
    </main>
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
  return (
    <section className="tower-view" aria-label={`Your tower: ${floors.map((b) => b.word).join(', ')}`}>
      {shown
        .map((slot, i) => (
          <div
            key={slot.n}
            className={`floor ${slot.kind === 'built' ? TOWER_COLORS[slot.n % TOWER_COLORS.length] : slot.kind}`}
            style={{ '--n': i, '--len': slot.len } as CSSProperties}
          >
            {slot.word ? [...slot.word].map((letter, j) => <i key={j}>{letter}</i>) : <i>{slot.len} letters</i>}
          </div>
        ))
        .reverse()}
      {!goal && floors.length > shown.length && <p className="more">+ {unit('tower', floors.length - shown.length)} below</p>}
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
