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
    </section>
  );
}

/** Every badge, grouped, with progress toward the ones still locked. */
export function Badges({ saved, tabs }: { saved: Saved; tabs: ReactNode }) {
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
