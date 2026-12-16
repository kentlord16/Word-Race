import { useRef, useState, type ReactNode } from 'react';
import { useFocusTrap } from '../useFocusTrap';
import { HowToPlay } from './Home';
import { type DayResult, bestStreakOf, dailyNumber, streakOf } from '../game';
import { BADGES, GROUPS, isEarned } from '../badges';
import { levelOf } from '../levels';
import { type Saved, exportCode, importCode } from '../store';
import { progressOf, dateOf } from './shared';
import { type Rivals, rivalList } from '../rivals';
import { Icon, Check } from '../Icon';
import { type NotifPermission, canRate, openStorePage } from '../native';

export function ProfileSummary({ saved }: { saved: Saved }) {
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
      <MonthCalendar history={saved.history} />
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
}

export function Badges({ saved, tabs, onSetting, onRestore, notif }: BadgesProps) {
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

/** A month of daily towers: ✓ for the top, the floor reached otherwise, 🛡️ for shielded days. */
export function MonthCalendar({ history }: { history: Record<number, DayResult> }) {
  const now = new Date();
  const [offset, setOffset] = useState(0);
  const month = new Date(now.getFullYear(), now.getMonth() + offset, 1);
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const today = dailyNumber(now);
  const first = dailyNumber(new Date(2026, 10, 16));
  const lead = month.getDay();
  const cells = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  const canBack = dailyNumber(month) > first;
  const tops = Array.from({ length: days }, (_, i) => history[dailyNumber(new Date(month.getFullYear(), month.getMonth(), i + 1))]).filter(
    (r) => r?.top,
  ).length;
  return (
    <section className="month" aria-label="Daily towers this month">
      <header>
        <button className="icon-btn small" onClick={() => setOffset(offset - 1)} disabled={!canBack} aria-label="Previous month">
          ‹
        </button>
        <h3>
          {month.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
          <small>
            {' '}
            · <Icon name="trophy" label="Towers topped:" /> {tops}
          </small>
        </h3>
        <button className="icon-btn small" onClick={() => setOffset(offset + 1)} disabled={offset >= 0} aria-label="Next month">
          ›
        </button>
      </header>
      <div className="month-grid">
        {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
          <span key={`h${i}`} className="dow">
            {d}
          </span>
        ))}
        {cells.map((d, i) => {
          if (d === null) return <span key={i} />;
          const day = dailyNumber(new Date(month.getFullYear(), month.getMonth(), d));
          const r = history[day];
          const cls = r?.top ? 'top' : r?.shielded ? 'shielded' : r ? 'fell' : day > today || day < first ? 'none' : '';
          return (
            <span key={i} className={`mday ${cls}${day === today ? ' today' : ''}`} title={r ? (r.top ? 'Top' : r.shielded ? 'Shielded' : `${r.floors} floors`) : undefined}>
              {r?.top ? <Check /> : r?.shielded ? <Icon name="shield" /> : r ? r.floors : d}
            </span>
          );
        })}
      </div>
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
  const toggles: { key: 'hardMode' | 'sound' | 'haptics' | 'reminders'; name: string; help?: string }[] = [
    { key: 'sound', name: 'Sound' },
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
        </section>
        <p className="version">Word Tower {__APP_VERSION__}</p>
      </div>
    </div>
  );
}

/** Friends you've answered challenges from, and how you stand against each. */
const AVATAR_COLOURS = [
  ['#ff7ab6', '#d93d82'],
  ['#ffc84d', '#e09400'],
  ['#2be0ae', '#12a57b'],
  ['#7fd4ff', '#3a9bd0'],
  ['#b99cff', '#7a4dff'],
  ['#ff9a6b', '#e0602f'],
];

/** The same friend always gets the same avatar colour. */
function avatarColour(name: string) {
  let h = 0;
  for (const ch of name.toLowerCase()) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const [a, b] = AVATAR_COLOURS[h % AVATAR_COLOURS.length];
  return { background: `linear-gradient(180deg, ${a}, ${b})` };
}

function lastPlayed(day: number) {
  const ago = dailyNumber() - day;
  if (ago <= 0) return 'Played today';
  if (ago === 1) return 'Played yesterday';
  return `Last played ${dateOf(day).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`;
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
              <span className="rival-avatar" aria-hidden="true" style={avatarColour(r.name)}>
                {[...r.name][0]?.toUpperCase()}
              </span>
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
