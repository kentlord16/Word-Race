import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { BREAK_WINDOW, SUMMARY_MS, canStartBreak } from '../cityBreaks';
import type { Sponsor } from '../nativeStore';
import './cityBreak.css';

/** Only occupies the as-yet unused action area of a settled City result. */
export function CityBreak({ sponsor, started, eligible, onClose }: {
  sponsor: Sponsor; started: number; eligible: () => boolean;
  onClose: (shown: boolean) => void;
}) {
  const [visible, setVisible] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const closed = useRef(false);
  const callbacks = useRef({ eligible, onClose });
  callbacks.current = { eligible, onClose };
  const finish = () => {
    if (closed.current) return;
    closed.current = true;
    callbacks.current.onClose(visible);
  };
  useLayoutEffect(() => {
    const box = button.current?.getBoundingClientRect();
    const score = document.querySelector('.city-win-credit')?.getBoundingClientRect();
    const panel = button.current?.closest('aside')?.getBoundingClientRect();
    if (!box || !score || !panel || score.top < 0 || score.bottom > panel.top ||
        panel.bottom > window.innerHeight + 1 || box.left < 0 || box.right > window.innerWidth ||
        box.bottom > window.innerHeight || !callbacks.current.eligible() || document.hidden) {
      // A compact/zoomed screen must never obscure the result or exit.
      if (!closed.current) {
        closed.current = true;
        callbacks.current.onClose(false);
      }
      return;
    }
    if (visible) button.current?.focus({ preventScroll: true });
  }, [visible]);

  useEffect(() => {
    const hidden = () => { if (document.hidden) finish(); };
    const key = (event: KeyboardEvent) => { if (event.key === 'Escape') finish(); };
    const deadline = Math.min(started + BREAK_WINDOW, sponsor.until);
    const now = Date.now();
    if (document.hidden || now >= deadline || now < started || (!visible && now > started + 250)) {
      finish();
      return;
    }
    const timer = window.setTimeout(() => {
      if (!visible && !closed.current && !document.hidden && callbacks.current.eligible() &&
          canStartBreak(started, Date.now(), sponsor.until)) setVisible(true);
      else finish();
    }, (visible ? deadline : Math.min(started + SUMMARY_MS, deadline)) - now);
    document.addEventListener('visibilitychange', hidden);
    window.addEventListener('pagehide', finish);
    window.addEventListener('keydown', key);
    window.addEventListener('offline', finish);
    window.addEventListener('resize', finish);
    window.addEventListener('scroll', finish);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', hidden);
      window.removeEventListener('pagehide', finish);
      window.removeEventListener('keydown', key);
      window.removeEventListener('offline', finish);
      window.removeEventListener('resize', finish);
      window.removeEventListener('scroll', finish);
    };
  }, [started, sponsor, visible]);

  return (
    <aside className="city-break" aria-label={visible ? 'Advertisement' : 'Upcoming ad break'}>
      <div className="city-break-heading">
        <strong role="status">{visible ? 'Ad' : 'Ad break next'}</strong>
        <button className="btn secondary" ref={button} onClick={finish}>{visible ? 'Close ad' : 'Skip ad'}</button>
      </div>
      {visible && <>
        <p><b>{sponsor.brand}</b> · {sponsor.copy}</p>
        <a href={`mailto:${sponsor.contact}?subject=${encodeURIComponent('Word Tower ad review • ' + sponsor.brand)}`}
          onClick={() => {
            try { localStorage.setItem('wt-hidden-sponsor', sponsor.brand); } catch { /* still close */ }
            finish();
          }}>Hide &amp; report ad</a>
      </>}
    </aside>
  );
}
