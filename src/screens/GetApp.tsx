import { useState } from 'react';
import { APP_STORE_ID, PLAY_STORE_ID } from '../config';
import { appCardDue, storeLinkFor } from '../getApp';
import { track } from '../monetize';
import { isNative } from '../native';

const KEY = 'word-tower-app-card';

function dismissedDay(): number | null {
  try {
    const v = Number(localStorage.getItem(KEY));
    return v > 0 ? v : null;
  } catch {
    return null;
  }
}

/** On the web version, on a phone: an invitation to the app (once the game is in that phone's store). */
export function GetAppCard({ games, today }: { games: number; today: number }) {
  const [gone, setGone] = useState(false);
  if (gone || isNative()) return null;
  const link = storeLinkFor(navigator.userAgent, navigator.maxTouchPoints > 0, APP_STORE_ID, PLAY_STORE_ID);
  if (!link || !appCardDue(games, dismissedDay(), today)) return null;
  const dismiss = () => {
    try {
      localStorage.setItem(KEY, String(today));
    } catch {
      // Private mode: it just comes back next visit.
    }
    track('get_app', { action: 'dismiss', store: link.store });
    setGone(true);
  };
  return (
    <section className="card get-app" aria-labelledby="get-app-title">
      <img src={`${import.meta.env.BASE_URL}icon-192.png`} alt="" width={48} height={48} />
      <div>
        <strong id="get-app-title">Better in the app</strong>
        <small>Streak reminders and offline play. Bring your progress with Settings → Move to a new phone.</small>
      </div>
      <a className="btn primary small" href={link.url} target="_blank" rel="noopener" onClick={() => track('get_app', { action: 'open', store: link.store })}>
        Get it
      </a>
      <button className="icon-btn get-app-close" onClick={dismiss} aria-label="Not now">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
    </section>
  );
}
