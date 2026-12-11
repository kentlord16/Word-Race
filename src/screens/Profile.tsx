import { type ReactNode } from 'react';
import { bestStreakOf, dailyNumber, streakOf } from '../game';
import { BADGES, GROUPS, isEarned } from '../badges';
import { levelOf } from '../levels';
import { type Saved } from '../store';
import { progressOf, dateOf } from './shared';

export function ProfileSummary({ saved }: { saved: Saved }) {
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
      <GuessChart dist={saved.stats.dist ?? []} />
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
          🏅 {earned}/{BADGES.length}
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
      </section>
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
