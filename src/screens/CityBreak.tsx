import { useEffect, useRef, useState } from 'react';
import type { Sponsor } from '../nativeStore';
import { Icon } from '../Icon';
import './cityBreak.css';

const CELEBRATION = 1500;
const DISPLAY = 5000;

/** The reward is already saved. Never cover a button the player could be tapping. */
export function CityBreak({ sponsor, level, stars, coins, started, onClose }: {
  sponsor: Sponsor; level: number; stars: number; coins: number; started: number;
  onClose: (shown: boolean) => void;
}) {
  const [visible, setVisible] = useState(false);
  const close = useRef(onClose);
  close.current = onClose;
  const exit = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    let ended = false;
    const finish = () => {
      if (ended) return;
      ended = true;
      close.current(visible);
    };
    const hidden = () => { if (document.hidden) finish(); };
    const key = (event: KeyboardEvent) => { if (event.key === 'Escape') finish(); };
    const showAt = started + CELEBRATION;
    const endAt = Math.min(showAt + DISPLAY, sponsor.until);
    const time = Date.now();
    if (document.hidden || time >= endAt || (!visible && time > showAt + 200)) {
      finish();
      return;
    }
    if (visible) exit.current?.focus({ preventScroll: true });
    const timer = window.setTimeout(() => {
      if (!visible && !document.hidden && Date.now() <= showAt + 200 && Date.now() < endAt) setVisible(true);
      else finish();
    }, Math.min(visible ? DISPLAY : CELEBRATION, (visible ? endAt : Math.min(showAt, endAt)) - time));
    document.addEventListener('visibilitychange', hidden);
    window.addEventListener('pagehide', finish);
    window.addEventListener('keydown', key);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', hidden);
      window.removeEventListener('pagehide', finish);
      window.removeEventListener('keydown', key);
    };
  }, [started, sponsor, visible]);
  return (
    <main className="screen city-celebration">
      <section role="status">
        <h1>Level {level} cleared!</h1>
        <p aria-label={`${stars} stars`}>{Array.from({ length: stars }, (_, i) => <Icon key={i} name="star" />)}</p>
        <b>+{coins} <Icon name="coin" /> · Saved</b>
      </section>
      {visible && (
        <aside aria-label="Advertisement">
          <small>Ad</small>
          <h2>{sponsor.brand}</h2>
          <p>{sponsor.copy}</p>
          <button className="btn primary" ref={exit} onClick={() => close.current(true)}>Close ad</button>
          <a href={`mailto:${sponsor.contact}?subject=${encodeURIComponent('Word Tower ad review • ' + sponsor.brand)}`}
            onClick={() => {
              try { localStorage.setItem('wt-hidden-sponsor', sponsor.brand); } catch { /* storage unavailable */ }
              close.current(true);
            }}>Hide &amp; report ad</a>
        </aside>
      )}
    </main>
  );
}
