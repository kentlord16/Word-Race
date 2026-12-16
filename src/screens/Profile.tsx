import { useState, type ReactNode } from 'react';
import { type DayResult, bestStreakOf, dailyNumber, streakOf } from '../game';
import { BADGES, GROUPS, isEarned } from '../badges';
import { levelOf } from '../levels';
import { type Saved, exportCode, importCode } from '../store';
import { progressOf, dateOf } from './shared';
import { type Rivals, rivalList } from '../rivals';
import { Icon } from '../Icon';

export function ProfileSummary({ saved }: { saved: Saved }) {
  const lv = levelOf(saved.xp);
  const today = dailyNumber();
  const fastest = saved.stats.fastest;
  const facts: [string, ReactNode][] = [
    [
      'Coins',
      <>
        <Icon name="coin" /> {saved.coins.toLocaleString()}
      </>,
    ],
    ['Games', String(saved.games)],
    ['Words cracked', String(saved.solved)],
    [
      'Daily streak',
      <>
        <Icon name="flame" /> {streakOf(saved.history, today)}
      </>,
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
export function Badges({ saved, tabs, onSetting }: { saved: Saved; tabs: ReactNode; onSetting: (patch: Partial<Saved>) => void }) {
  const progress = progressOf(saved);
  const earned = BADGES.filter((b) => saved.badges[b.id] || isEarned(b, progress)).length;
  return (
    <main className="screen badges-screen">
      <header className="badges-head">
        <h1>Profile</h1>
        <span className="badges-count">
          <Icon name="medal" /> {earned}/{BADGES.length}
        </span>
      </header>
      <ProfileSummary saved={saved} />
      <section className="settings" aria-label="Settings">
        <button className="sound-row" onClick={() => onSetting({ hardMode: !saved.hardMode })} aria-pressed={saved.hardMode}>
          <span>
            <b>Hard mode</b>
            <small>Revealed letters must be used. +25% XP.</small>
          </span>
          <i className={saved.hardMode ? 'on' : ''} aria-hidden="true" />
        </button>
        <button className="sound-row" onClick={() => onSetting({ sound: !saved.sound })} aria-pressed={saved.sound}>
          <span>
            <b>Sound</b>
          </span>
          <i className={saved.sound ? 'on' : ''} aria-hidden="true" />
        </button>
        <button className="sound-row" onClick={() => onSetting({ reminders: !saved.reminders })} aria-pressed={saved.reminders}>
          <span>
            <b>Reminders</b>
            <small>Daily tower and streak nudges (in the app).</small>
          </span>
          <i className={saved.reminders ? 'on' : ''} aria-hidden="true" />
        </button>
        <button className="sound-row" onClick={() => onSetting({ haptics: !saved.haptics })} aria-pressed={saved.haptics}>
          <span>
            <b>Vibration</b>
            <small>On phones that support it.</small>
          </span>
          <i className={saved.haptics ? 'on' : ''} aria-hidden="true" />
        </button>
      </section>
      <Transfer />
      <p className="legal">
        <a href="./privacy.html" target="_blank" rel="noreferrer">
          Privacy policy
        </a>
      </p>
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
              {r?.top ? '✓' : r?.shielded ? <Icon name="shield" /> : r ? r.floors : d}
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

/** Friends you've answered challenges from, and how you stand against each. */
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
              <span className="rival-avatar" aria-hidden="true">
                {[...r.name][0]?.toUpperCase()}
              </span>
              <span className="rival-name">
                <b>{r.name}</b>
                <small>Last played {dateOf(r.last).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</small>
              </span>
              <span className="rival-record" aria-label={`${r.wins} wins, ${r.losses} losses${r.ties ? `, ${r.ties} ties` : ''}`}>
                {lead === 'ahead' && (
                  <>
                    <Icon name="crown" />{' '}
                  </>
                )}
                {r.wins}–{r.losses}
                {r.ties > 0 && <small>–{r.ties}</small>}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
