import { type CSSProperties, useEffect, useRef, useState } from 'react';
import { DAILY_FLOORS, DAILY_LENGTHS, scoreOf } from '../game';
import { bonusFloorFor } from '../rewards';
import { PAST_PRICE, pastCost, pastOpen, pastToClimb } from '../past';
import { type Saved } from '../store';
import { useFocusTrap } from '../useFocusTrap';
import { Icon } from '../Icon';
import { MonthCalendar } from './Profile';
import { dateOf } from './shared';

interface PastSheetProps {
  saved: Saved;
  today: number;
  /** Open on this day (else a climb left part-way, else the newest day still to top). */
  day?: number;
  onStart: (day: number) => void;
  onClose: () => void;
}

/** Every daily tower that's gone by, on a calendar: pick a day, climb its tower. */
export function PastSheet({ saved, today, day, onStart, onClose }: PastSheetProps) {
  const card = useRef<HTMLDivElement>(null);
  useFocusTrap(card, true, onClose);
  const left = pastToClimb(today, saved.history, saved.past);
  const [picked, setPicked] = useState<number | undefined>(day ?? saved.pastTower?.day ?? left[0]);
  // A day picked by hand brings its card (and button) into view on short screens.
  const [tapped, setTapped] = useState(false);
  const cost = pastCost(saved.pastFree, today);
  return (
    <div className="pause-sheet settings-sheet" role="dialog" aria-modal="true" aria-labelledby="past-title" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="settings-card past-card" ref={card}>
        <header>
          <h2 id="past-title">
            <Icon name="calendar" /> Past towers
          </h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close" autoFocus>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </header>
        <p className="past-sub">
          {left.length
            ? `${left.length} ${left.length === 1 ? 'tower' : 'towers'} to climb · ${cost ? `${PAST_PRICE} coins each` : 'one free today'}`
            : 'Every past tower is topped. Amazing!'}
        </p>
        <MonthCalendar history={saved.history} past={saved.past} onPick={(d) => {
            setPicked(d);
            setTapped(true);
          }}
          selected={picked} startDay={picked} label="Pick a day" />
        {picked !== undefined && <PastDay key={picked} day={picked} saved={saved} today={today} cost={cost} onStart={onStart} reveal={tapped} />}
        <p className="past-note">Catch-ups fill in your calendar. Your streak stays as it was.</p>
      </div>
    </div>
  );
}

function PastDay({ day, saved, today, cost, onStart, reveal }: { day: number; saved: Saved; today: number; cost: number; onStart: (day: number) => void; reveal: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (reveal) ref.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [reveal]);
  const r = saved.history[day];
  const p = saved.past[day];
  const held = saved.pastTower?.day === day ? saved.pastTower : null;
  const open = pastOpen(day, today, saved.history, saved.past);
  const date = dateOf(day).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
  // The highest the tower got: on the day, in a catch-up, or in the climb left part-way.
  const built = r?.top || p?.top ? DAILY_FLOORS : Math.max(r?.floors ?? 0, p?.floors ?? 0, held ? scoreOf(held).solved : 0);
  const fellAt = !held && !r?.top && !p?.top && (r || p) ? built : -1;
  const status = r?.top
    ? 'You reached the top on the day.'
    : p?.top
      ? 'Caught up: you reached the top.'
      : held
        ? `Saved on floor ${scoreOf(held).solved + 1} of ${DAILY_FLOORS}.`
        : r && !r.shielded
          ? `Fell on floor ${r.floors + 1} on the day${p ? `, floor ${p.floors + 1} catching up` : ''}.`
          : p
            ? `Fell on floor ${p.floors + 1} catching up.`
            : r?.shielded
              ? 'Missed; a shield kept your streak.'
              : 'Not climbed yet.';
  const short = cost > saved.coins && !held;
  return (
    <div className="past-day" ref={ref}>
      <p className="eyebrow">Daily #{day}</p>
      <h3>{date}</h3>
      <div className="climb" aria-hidden="true">
        {DAILY_LENGTHS.map((n, i) => (
          <i key={n} className={`${i < built ? 'built' : i === fellAt ? 'fell' : ''}${i === bonusFloorFor(day) ? ' star' : ''}`} style={{ '--w': n } as CSSProperties} />
        ))}
      </div>
      <p className="past-status">{status}</p>
      {open && (
        <>
          <button className="btn primary" onClick={() => onStart(day)} disabled={short}>
            {held ? (
              'Keep climbing'
            ) : cost ? (
              <>
                Climb it · <Icon name="coin" /> {cost}
                <span className="sr-only"> coins</span>
              </>
            ) : (
              'Climb it · free today'
            )}
          </button>
          {short && <p className="past-short">You need {cost - saved.coins} more coins. Today's free catch-up is used; a new one comes tomorrow.</p>}
        </>
      )}
    </div>
  );
}
