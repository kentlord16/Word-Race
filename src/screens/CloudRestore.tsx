import { useEffect, useState } from 'react';
import { adoptCloudSave, cloudSave } from '../backup';
import { bestStreakOf } from '../game';
import { levelOf } from '../levels';
import { track } from '../monetize';
import { Icon } from '../Icon';

const KEY = 'word-tower-cloud-card';

interface Found {
  json: string;
  level: number;
  streak: number;
  coins: number;
  games: number;
}

/** What a saved game holds, for the card (null if it has nothing worth bringing back). */
export function summarize(json: string): Found | null {
  try {
    const s = JSON.parse(json);
    const games = Number(s.games ?? 0);
    if (!(games > 0)) return null;
    return { json, games, level: levelOf(Number(s.xp ?? 0)).level, streak: bestStreakOf(s.history ?? {}), coins: Number(s.coins ?? 0) };
  } catch {
    return null;
  }
}

/**
 * A fresh install on an iPhone whose iCloud holds Word Tower progress (a reinstall, a new phone):
 * offer it back before the first game. iCloud can take a few seconds to arrive, so look twice.
 */
export function CloudRestoreCard({ games }: { games: number }) {
  const [found, setFound] = useState<Found | null>(null);
  const [gone, setGone] = useState(() => {
    try {
      return !!localStorage.getItem(KEY);
    } catch {
      return false;
    }
  });
  useEffect(() => {
    if (games > 0 || gone) return;
    let live = true;
    const look = () =>
      void cloudSave().then((c) => {
        const f = c && summarize(c.json);
        if (live && f) setFound(f);
      });
    look();
    const t = setTimeout(look, 5000);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [games, gone]);
  if (!found || games > 0 || gone) return null;
  return (
    <section className="card get-app cloud-restore" aria-labelledby="cloud-title">
      <Icon name="cloud" className="cloud-art" />
      <div>
        <strong id="cloud-title">Welcome back!</strong>
        <small>
          Your progress is in iCloud: level {found.level}
          {found.streak > 1 ? ` · best streak ${found.streak} days` : ''} · {found.coins.toLocaleString()} coins.
        </small>
        <span className="cloud-actions">
          <button
            className="btn primary small"
            onClick={() => {
              track('cloud_restore', { action: 'restore', games: found.games });
              adoptCloudSave(found.json);
              location.reload();
            }}
          >
            Bring it back
          </button>
          <button
            className="btn link small"
            onClick={() => {
              track('cloud_restore', { action: 'fresh' });
              try {
                localStorage.setItem(KEY, '1');
              } catch {
                // It asks again next time.
              }
              setGone(true);
            }}
          >
            Start fresh
          </button>
        </span>
      </div>
    </section>
  );
}
