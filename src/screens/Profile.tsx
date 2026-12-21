import { raceMonth } from '../raceMonth';
import './raceMonth.css';
import { recordRescue, reviewWord } from '../rescueReview';
import { type CSSProperties, useRef, useState, type ReactNode } from 'react';
import { DISTRICTS, LEVELS_PER_DISTRICT, LEVEL_COUNT } from '../campaign';
import { unlockedLevel } from './City';
import { useFocusTrap } from '../useFocusTrap';
import { HowToPlay } from './Home';
import { type DayResult, bestStreakOf, dailyNumber, streakOf } from '../game';
import { type PastResult, monthDays, toppedOn } from '../past';
import { BADGES, GROUPS, isEarned } from '../badges';
import { levelOf } from '../levels';
import { type Saved, exportCode, importCode } from '../store';
import { progressOf, dateOf, Avatar } from './shared';
import { type Rivals, rivalList } from '../rivals';
import { Icon, Check } from '../Icon';
import { removeRescue } from '../rescue';
import { WordBookCard } from './WordBook';
import { gameCenterAvailable, showGameCenter } from '../gameCenter';
import { type NotifPermission, canRate, openStorePage } from '../native';

export function ProfileSummary({ saved, onPast, onRescued, onReview }: { saved: Saved; onReview: (word: string, remembered: boolean) => void; onRescued: (word: string) => void; onPast?: (day: number) => void }) {
  const lv = levelOf(saved.xp);
  const today = dailyNumber();
  const fastest = saved.stats.fastest;
  const facts: [string, ReactNode][] = [
    ['Games', String(saved.games)],
    ['Words cracked', String(saved.solved)],
    [
      'Daily streak',
      streakOf(saved.history, today) > 0 ? (
        <>
          <Icon name="flame" /> {streakOf(saved.history, today)}
        </>
      ) : (
        '0'
      ),
    ],
    ['Best streak', String(bestStreakOf(saved.history))],
    ['Towers topped', String(saved.stats.topOuts)],
    ['Challenge wins', String(saved.stats.wins)],
    [
      'City stars',
      <>
        <Icon name="star" /> {Object.values(saved.city.stars).reduce((a, b) => a + b, 0)}
      </>,
    ],
    [
      'Best hot streak',
      saved.city.hotBest ? (
        <>
          <Icon name="flame" /> {saved.city.hotBest}
        </>
      ) : (
        '—'
      ),
    ],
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
          <p className="eyebrow">
            Level {lv.level}
            {saved.name.trim() && ` · ${lv.title}`}
          </p>
          <h2>{saved.name.trim() || lv.title}</h2>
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
      <WordBookCard book={saved.book} rescue={saved.rescue} onRescued={onRescued} reviews={saved.rescueReviews} onReview={onReview} />
      <MonthCalendar history={saved.history} races={saved.raceHistory} past={saved.past} onPick={onPast} />
      <Districts stars={saved.city.stars} />
      <GuessChart dist={saved.stats.dist ?? []} />
      <RivalsList rivals={saved.rivals} />
    </section>
  );
}

/** How many words you've solved in 1, 2, 3… guesses. */
export function GuessChart({ dist }: { dist: number[] }) {
  const rows = [1, 2, 3, 4, 5, 6, 7].map((n) => ({ n, count: (dist[n] ?? 0) + (n === 7 ? (dist[8] ?? 0) : 0) }));
  const total = rows.reduce((a, r) => a + r.count, 0);
  if (!total) return null;
  const max = Math.max(...rows.map((r) => r.count));
  const top = rows.reduce((a, r) => (r.count > a.count ? r : a), rows[0]).n;
  return (
    <section className="guess-chart" aria-label="Words solved by number of guesses">
      <h3>Guesses per solve</h3>
      {rows.map((r) => (
        <div key={r.n} className={`gc-row${r.n === top ? ' top' : ''}`}>
          <span>{r.n === 7 ? '7+' : r.n}</span>
          <i style={{ width: `${Math.max(6, (r.count / max) * 100)}%` }}>{r.count}</i>
        </div>
      ))}
    </section>
  );
}

/** Every badge, grouped, with progress toward the ones still locked. */
export interface BadgesProps {
  saved: Saved;
  tabs: ReactNode;
  onSetting: (patch: Partial<Saved>) => void;
  /** Ask the store for past purchases; resolves to a line to show the player. */
  onRestore: () => Promise<string>;
  /** Whether the phone lets reminders notify. */
  notif?: NotifPermission;
  /** Open the past towers calendar on a day. */
  onPast?: (day: number) => void;
}

export function Badges({ saved, tabs, onSetting, onRestore, notif, onPast }: BadgesProps) {
  const progress = progressOf(saved);
  const earned = BADGES.filter((b) => saved.badges[b.id] || isEarned(b, progress)).length;
  const [settings, setSettings] = useState(false);
  return (
    <main className="screen badges-screen">
      <header className="badges-head profile-head">
        <h1>Profile</h1>
        <span className="badges-count">
          <Icon name="medal" /> {earned}/{BADGES.length}
        </span>
        <button className="icon-btn" onClick={() => setSettings(true)} aria-label="Settings" aria-haspopup="dialog">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="12" r="3.2" />
            <path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7" />
            <circle cx="12" cy="12" r="6.6" />
          </svg>
        </button>
      </header>
      {settings && <SettingsSheet saved={saved} onSetting={onSetting} onRestore={onRestore} notif={notif} onClose={() => setSettings(false)} />}
      <ProfileSummary saved={saved} onPast={onPast} onRescued={word => onSetting({
        rescue: removeRescue(saved.rescue, word),
        rescueReviews: recordRescue(saved.rescueReviews, word, dailyNumber()),
      })} onReview={(word, remembered) => onSetting({
        rescueReviews: reviewWord(saved.rescueReviews, word, remembered, dailyNumber()),
      })} />
      {gameCenterAvailable() && (
        <div className="gc-row">
          <button className="btn secondary" onClick={() => void showGameCenter('leaderboards')}>
            <Icon name="podium" /> Leaderboards
          </button>
          <button className="btn secondary" onClick={() => void showGameCenter('achievements')}>
            <Icon name="medal" /> Achievements
          </button>
        </div>
      )}
      <h2 className="section-title">Badges</h2>
      <div className="badges-meter" aria-hidden="true">
        <i style={{ transform: `scaleX(${earned / BADGES.length})` }} />
      </div>
      {GROUPS.map((group) => (
        <section key={group} className="badge-group" aria-labelledby={`g-${group.replace(/ /g, '-')}`}>
          <h2 id={`g-${group.replace(/ /g, '-')}`} className="section-title">
            {group}
          </h2>
          <ul className="badge-grid">
            {BADGES.filter((b) => b.group === group).map((b) => {
              const day = saved.badges[b.id];
              const value = Math.min(b.value(progress), b.target);
              return (
                <li key={b.id} className={`badge${day ? ' earned' : ''}`}>
                  <span className="badge-icon" aria-hidden="true">
                    <Icon name={b.art} />
                  </span>
                  <strong>{b.name}</strong>
                  <small>{b.desc}</small>
                  {day ? (
                    <span className="badge-date">
                      <Check /> {dateOf(day).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                    </span>
                  ) : b.target > 1 ? (
                    <span className="badge-progress" aria-label={`${value} of ${b.target}`}>
                      <i style={{ transform: `scaleX(${value / b.target})` }} />
                      <em>
                        {value.toLocaleString()}/{b.target.toLocaleString()}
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

/**
 * A month of daily towers: a check for the top (an outlined one for a past tower caught up on later),
 * the floor reached otherwise, a shield for shielded days. With `onPick`, past days are buttons.
 */
export function MonthCalendar({
  history,
  races,
  past = {},
  onPick,
  selected,
  startDay,
  label = 'Daily towers this month',
}: {
  history: Record<number, DayResult>;
  races?: Record<number, number>;
  past?: Record<number, PastResult>;
  onPick?: (day: number) => void;
  selected?: number;
  /** Open on the month of this day. */
  startDay?: number;
  label?: string;
}) {
  const [raceView, setRaceView] = useState(false);
  const [inspected, setInspected] = useState<number>();
  const now = new Date();
  const [offset, setOffset] = useState(() => {
    if (!startDay) return 0;
    const d = dateOf(startDay);
    return (d.getFullYear() - now.getFullYear()) * 12 + d.getMonth() - now.getMonth();
  });
  const month = new Date(now.getFullYear(), now.getMonth() + offset, 1);
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const today = dailyNumber(now);
  const first = 1;
  const lead = month.getDay();
  const cells = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  const canBack = dailyNumber(month) > first;
  const inMonth = monthDays(month.getFullYear(), month.getMonth());
  const sprint = raceView && races ? raceMonth(races, inMonth, today) : null;
  const focusDay = inspected && sprint?.scores.has(inspected) ? inspected : [...(sprint?.scores.keys() ?? [])].pop();
  const raceWords = focusDay && sprint ? sprint.scores.get(focusDay) : undefined;
  const tops = inMonth.filter((d) => toppedOn(d, history, past)).length;
  const full = inMonth.length > 0 && inMonth[inMonth.length - 1] <= today && tops === inMonth.length;
  return (
    <section className={`month${!sprint && full ? ' full' : ''}`} aria-label={sprint ? 'Daily races this month' : label}>
      {races && Object.keys(races).length > 0 && (
        <div className="calendar-filter" role="group" aria-label="Daily history">
          <button aria-pressed={!sprint} onClick={() => setRaceView(false)}><Icon name="tower" /> Towers</button>
          <button aria-pressed={!!sprint} onClick={() => setRaceView(true)}><Icon name="racecar" /> Races</button>
        </div>
      )}
      <header>
        <button className="icon-btn small" onClick={() => setOffset(offset - 1)} disabled={!canBack} aria-label="Previous month">
          ‹
        </button>
        <h3 aria-live="polite">
          {month.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
          {!sprint && <small>
            {' '}
            · {full ? <Icon name="calendar-star" /> : <Icon name="trophy" label="Towers topped:" />} {full ? 'Full month!' : tops}
          </small>}
        </h3>
        <button className="icon-btn small" onClick={() => setOffset(offset + 1)} disabled={offset >= 0} aria-label="Next month">
          ›
        </button>
      </header>
      {sprint && (
        <div className="sprint-month">
          {sprint.average !== null ? <>
            <div><b>{sprint.scores.size}</b><span>{sprint.scores.size === 1 ? 'Race' : 'Races'}</span></div>
            <div><b>{sprint.average}</b><span>Avg. words</span></div>
            <div><b>{sprint.best}</b><span>Best score</span></div>
          </> : <span>No Daily races this month</span>}
        </div>
      )}
      <div className="month-grid">
        {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
          <span key={`h${i}`} className="dow">
            {d}
          </span>
        ))}
        {cells.map((d, i) => {
          if (d === null) return <span key={i} />;
          const date = new Date(month.getFullYear(), month.getMonth(), d);
          const day = dailyNumber(date);
          if (sprint) {
            const score = sprint.scores.get(day);
            const best = score === sprint.best && score > 0;
            if (score === undefined) return <span key={i} className={`mday${day > today || day < first ? ' none' : ''}`}>{d}</span>;
            const title = date.toLocaleDateString(undefined, { day: 'numeric', month: 'long' });
            return (
              <button key={i} className={`mday race-day${best ? ' record' : ''}`} onClick={() => setInspected(day)}
                aria-pressed={day === focusDay} aria-label={`${title}, ${score} ${score === 1 ? 'word' : 'words'}${best ? ', monthly best' : ''}`}
                style={{ '--amount': (100 * score / Math.max(sprint.best, 1)) + '%' } as CSSProperties}>
                {score}
              </button>
            );
          }
          const r = history[day];
          const p = past[day];
          const cls = r?.top ? 'top' : p?.top ? 'caught' : r?.shielded ? 'shielded' : r ? 'fell' : day > today || day < first ? 'none' : '';
          const what = r?.top
            ? 'reached the top'
            : p?.top
              ? 'caught up, reached the top'
              : r?.shielded
                ? 'kept by a shield'
                : r
                  ? `${r.floors} floors`
                  : day === today
                    ? 'today'
                    : 'not climbed';
          const content = r?.top || p?.top ? <Check /> : r?.shielded ? <Icon name="shield" /> : r ? r.floors : d;
          const className = `mday ${cls}${day === today ? ' today' : ''}${day === selected ? ' picked' : ''}`;
          return onPick && day >= first && day < today ? (
            <button
              key={i}
              className={className}
              onClick={() => onPick(day)}
              aria-pressed={selected !== undefined ? day === selected : undefined}
              aria-label={`${date.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}: ${what}`}
            >
              {content}
            </button>
          ) : (
            <span key={i} className={className} title={r ? (r.top ? 'Top' : r.shielded ? 'Shielded' : `${r.floors} floors`) : p?.top ? 'Caught up' : undefined}>
              {content}
            </span>
          );
        })}
      </div>
      {sprint && focusDay && raceWords !== undefined && (
        <p className="race-date" role="status">
          <Icon name={raceWords === sprint.best && raceWords > 0 ? 'trophy' : 'flag-checkered'} />
          {dateOf(focusDay).toLocaleDateString(undefined, { month: 'short', day:'numeric' })}
          {' · '}{raceWords} {raceWords === 1 ? 'word' : 'words'}
          {raceWords === sprint.best && raceWords > 0 ? ' · Monthly best' : ''}
        </p>
      )}
    </section>
  );
}

/** Move progress to a new phone: copy a code here, paste it there. */
export function Transfer() {
  const [code, setCode] = useState('');
  const [state, setState] = useState<'idle' | 'copied' | 'pasting' | 'bad' | 'failed'>('idle');
  return (
    <section className="transfer" aria-labelledby="transfer-title">
      <h3 id="transfer-title">Move to a new phone</h3>
      <p className="muted small">Copy a transfer code here, then paste it into Word Tower on the other phone. Your coins, stars, streak and badges come along.</p>
      {state === 'pasting' || state === 'bad' ? (
        <>
          <textarea value={code} onChange={(e) => setCode(e.target.value)} placeholder="Paste a WT1-… code" rows={3} aria-label="Transfer code" />
          {state === 'bad' && <p className="out-of-lives">That code doesn't look right. Copy it again and paste the whole thing.</p>}
          <button
            className="btn primary"
            onClick={async () => {
              if (!window.confirm('Replace the progress on this phone with the progress in the code?')) return;
              if (await importCode(code)) location.reload();
              else setState('bad');
            }}
          >
            Load progress
          </button>
          <button className="btn link" onClick={() => setState('idle')}>
            Cancel
          </button>
        </>
      ) : (
        <div className="transfer-row">
          <button
            className="btn secondary"
            onClick={async () => {
              let c = '';
              try {
                c = await exportCode();
                await navigator.clipboard.writeText(c);
                setState('copied');
              } catch {
                // No clipboard: show the code to copy by hand. No code at all: say so.
                if (c) {
                  setCode(c);
                  setState('pasting');
                } else setState('failed');
              }
            }}
          >
            {state === 'copied' ? 'Copied!' : state === 'failed' ? "Couldn't make a code" : 'Copy my code'}
          </button>
          <button className="btn link" onClick={() => setState('pasting')}>
            I have a code
          </button>
        </div>
      )}
    </section>
  );
}

/** Sound, vibration and the rest, kept out of the way of the profile itself. */
function SettingsSheet({ saved, onSetting, onRestore, notif, onClose }: Omit<BadgesProps, 'tabs'> & { onClose: () => void }) {
  const card = useRef<HTMLDivElement>(null);
  useFocusTrap(card, true, onClose);
  const [restoring, setRestoring] = useState<'busy' | string | null>(null);
  const [showHow, setShowHow] = useState(false);
  const toggles: { key: 'hardMode' | 'sound' | 'music' | 'haptics' | 'reminders'; name: string; help?: string }[] = [
    { key: 'sound', name: 'Sound' },
    { key: 'music', name: 'Music', help: saved.sound ? undefined : 'Plays when Sound is on.' },
    { key: 'haptics', name: 'Vibration', help: 'On phones that support it.' },
    {
      key: 'reminders',
      name: 'Reminders',
      help: saved.reminders && notif === 'denied' ? "Notifications are off for Word Tower: turn them on in your phone's Settings." : 'Daily tower and streak nudges.',
    },
    { key: 'hardMode', name: 'Hard mode', help: 'Revealed letters must be used. +25% XP.' },
  ];
  return (
    <div className="pause-sheet settings-sheet" role="dialog" aria-modal="true" aria-labelledby="settings-title" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="settings-card" ref={card}>
        <header>
          <h2 id="settings-title">Settings</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close" autoFocus>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </header>
        <label className="name-field">
          <span>Your name</span>
          <input
            value={saved.name}
            onChange={(e) => onSetting({ name: e.target.value.slice(0, 16) })}
            placeholder="On challenges you send"
            maxLength={16}
            autoComplete="nickname"
            enterKeyHint="done"
          />
        </label>
        <section className="settings" aria-label="Game">
          {toggles.map((t) => (
            <button key={t.key} className="sound-row" onClick={() => onSetting({ [t.key]: !saved[t.key] })} aria-pressed={saved[t.key]}>
              <span>
                <b>{t.name}</b>
                {t.help && <small>{t.help}</small>}
              </span>
              <i className={saved[t.key] ? 'on' : ''} aria-hidden="true" />
            </button>
          ))}
        </section>
        <Transfer />
        <section className="settings-links">
          <button className="btn link" onClick={() => setShowHow((v) => !v)} aria-expanded={showHow}>
            {showHow ? 'Hide how to play' : 'How to play'}
          </button>
          {showHow && <HowToPlay />}
          <button
            className="btn link"
            disabled={restoring === 'busy'}
            onClick={async () => {
              setRestoring('busy');
              setRestoring(await onRestore());
            }}
          >
            {restoring === 'busy' ? 'Checking…' : 'Restore purchases'}
          </button>
          {restoring && restoring !== 'busy' && (
            <p className="muted small" aria-live="polite">
              {restoring}
            </p>
          )}
          {canRate() && (
            <button className="btn link" onClick={() => void openStorePage()}>
              Rate Word Tower
            </button>
          )}
          <a href="./privacy.html" target="_blank" rel="noreferrer">
            Privacy policy
          </a>
          <a href="./terms.html" target="_blank" rel="noreferrer">
            Terms of use
          </a>
          <a href="./credits.html" target="_blank" rel="noreferrer">
            Credits
          </a>
        </section>
        <p className="version">Word Tower {__APP_VERSION__}</p>
      </div>
    </div>
  );
}

/** Friends you've answered challenges from, and how you stand against each. */
function lastPlayed(day: number) {
  const ago = dailyNumber() - day;
  if (ago <= 0) return 'Played today';
  if (ago === 1) return 'Played yesterday';
  return `Last played ${dateOf(day).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`;
}

/** Tower City's districts as a collection: each landmark lights up once you reach it, with the stars won there. */
function Districts({ stars }: { stars: Record<number, number> }) {
  const reached = unlockedLevel(stars);
  const laps = Math.ceil(LEVEL_COUNT / (LEVELS_PER_DISTRICT * DISTRICTS.length));
  const open = DISTRICTS.filter((_, i) => reached > i * LEVELS_PER_DISTRICT).length;
  return (
    <section className="districts" aria-labelledby="districts-title">
      <h2 id="districts-title" className="section-title">
        Tower City{' '}
        <small>
          {open}/{DISTRICTS.length} districts
        </small>
      </h2>
      {/* Scrolls sideways, so it takes focus for keyboard scrolling. */}
      <ul tabIndex={0} aria-label="Districts">
        {DISTRICTS.map((d, i) => {
          const first = i * LEVELS_PER_DISTRICT + 1;
          const here = reached >= first;
          // Districts come round again after the tenth: count the stars from every lap.
          let got = 0;
          for (let n = 1; n <= LEVEL_COUNT; n++) if (Math.floor((n - 1) / LEVELS_PER_DISTRICT) % DISTRICTS.length === i) got += stars[n] ?? 0;
          return (
            <li key={d.name} className={here ? 'here' : 'ahead'} style={{ '--a': d.sky[0], '--b': d.sky[1] } as CSSProperties}>
              <Icon name={d.landmark} />
              <b>{d.name}</b>
              <small>
                {here ? (
                  <>
                    <Icon name="star" label="stars" /> {got}/{LEVELS_PER_DISTRICT * 3 * laps}
                  </>
                ) : (
                  <>
                    <Icon name="lock" label="Opens at" /> level {first}
                  </>
                )}
              </small>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function RivalsList({ rivals }: { rivals: Rivals }) {
  const list = rivalList(rivals);
  if (!list.length) return null;
  return (
    <section className="rivals" aria-labelledby="rivals-title">
      <h2 id="rivals-title" className="section-title">
        Rivals
      </h2>
      <ul>
        {list.slice(0, 8).map((r) => {
          const lead = r.wins > r.losses ? 'ahead' : r.wins < r.losses ? 'behind' : 'level';
          return (
            <li key={r.name} className={lead}>
              <Avatar name={r.name} />
              <span className="rival-name">
                <b>{r.name}</b>
                <small>{lastPlayed(r.last)}</small>
              </span>
              <span className="rival-record" aria-label={`${r.wins} wins, ${r.losses} losses${r.ties ? `, ${r.ties} ties` : ''}`}>
                {lead === 'ahead' && (
                  <>
                    <Icon name="crown" />{' '}
                  </>
                )}
                {r.wins}–{r.losses}
                {r.ties > 0 && <small> · {r.ties === 1 ? '1 tie' : `${r.ties} ties`}</small>}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
