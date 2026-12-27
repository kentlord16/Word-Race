import { useRef, type CSSProperties, type ReactNode, useState } from 'react';
import { type MissionState } from '../missions';
import { WHEEL, spinBonusFor, spinWheel } from '../rewards';
import { sfx } from '../sound';
import { useFocusTrap } from '../useFocusTrap';
import { type Saved } from '../store';
import { EventTrack, NextTowerIn, Missions } from './shared';
import { type EventState } from '../events';
import { Icon, PlayMark, Check } from '../Icon';
import { CoinCount } from '../CoinCount';
import { ART } from '../art';
import { flyCoins } from '../fx';
import { Gems } from './Gems';
import { Rally, WeeklyStyle } from './Rally';

/** Today's free spin, waiting on the home screen. */
export interface SpinCardProps {
  streak: number;
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
  onClaim: (coins: number, xp: number) => void;
}

export function SpinCard({ streak, open, onOpen, onClose, onClaim }: SpinCardProps) {
  return (
    <>
      <button className="spin-card" onClick={onOpen}>
        <span className="spin-icon" aria-hidden="true">
          <Icon name="wheel" />
        </span>
        <span className="daily-text">
          <strong>Free daily spin</strong>
          <small>{streak > 1 ? `Day ${streak} in a row · prizes ×${spinBonusFor(streak)}` : 'Win coins and XP'}</small>
        </span>
        <span className="spin-go">SPIN</span>
      </button>
      {open && <Wheel streak={streak} onDone={onClaim} onClose={onClose} />}
    </>
  );
}

/** Days in a row it takes to reach the biggest spin prizes. */
const LADDER = [1, 2, 3, 4, 5];
const times = (n: number) => `×${String(Math.round(n * 100) / 100)}`;

/** The spin streak as a ladder: each day in a row makes the prizes bigger, up to ×2. */
export function SpinLadder({ streak }: { streak: number }) {
  const top = LADDER.length;
  const at = Math.min(streak, top);
  const tomorrow = spinBonusFor(streak + 1);
  return (
    <div className="spin-ladder">
      <span className="spin-ladder-line" aria-hidden="true">
        <i style={{ transform: `scaleX(${(at - 1) / (top - 1)})` }} />
      </span>
      <ol aria-label={`Spin streak: day ${streak}`}>
        {LADDER.map((d) => (
          <li key={d} className={d <= at ? 'done' : d === at + 1 ? 'next' : ''}>
            <i aria-hidden="true">{d <= at ? <Check /> : d === top ? <Icon name="star" /> : d}</i>
            <small>{times(spinBonusFor(d))}</small>
          </li>
        ))}
      </ol>
      <p>{at >= top ? 'Top prizes ×2 — spin tomorrow to keep them' : `Spin tomorrow for ${times(tomorrow)} prizes`}</p>
    </div>
  );
}

export const SLICE = 360 / WHEEL.length;

export function Wheel({ streak, onDone, onClose }: { streak: number; onDone: (coins: number, xp: number) => void; onClose: () => void }) {
  const card = useRef<HTMLDivElement>(null);
  const [turn, setTurn] = useState(0);
  const [prize, setPrize] = useState<number | null>(null);
  const [spinning, setSpinning] = useState(false);
  useFocusTrap(card, true, spinning ? undefined : onClose);
  const bonus = spinBonusFor(streak);

  function spin() {
    if (spinning || prize !== null) return;
    const i = spinWheel(Math.random);
    // Several full turns, then stop with slice i under the pointer at the top.
    const jitter = (Math.random() - 0.5) * SLICE * 0.6;
    setTurn(360 * 6 - i * SLICE - SLICE / 2 + jitter);
    setSpinning(true);
    // Clicks that slow down with the wheel.
    let delay = 40;
    let elapsed = 0;
    const tick = () => {
      sfx.spin();
      elapsed += delay;
      delay *= 1.09;
      if (elapsed < 4000) setTimeout(tick, delay);
    };
    tick();
    setTimeout(() => {
      setSpinning(false);
      setPrize(i);
      const s = WHEEL[i];
      // Bank the prize the moment the wheel stops, so closing or reloading can't re-roll it.
      onDone(Math.round(s.coins * bonus), Math.round(s.xp * bonus));
      if (s.coins >= 100 || s.xp >= 100) sfx.chest(s.coins >= 250 ? 'jackpot' : 'epic');
      else sfx.chest('rare');
    }, 4300);
  }

  const won = prize === null ? null : WHEEL[prize];
  const coins = won ? Math.round(won.coins * bonus) : 0;
  const xp = won ? Math.round(won.xp * bonus) : 0;

  const claim = onClose;

  return (
    <div className="pause-sheet" role="dialog" aria-modal="true" aria-labelledby="wheel-title">
      <div className="pause-card wheel-card" ref={card}>
        <h2 id="wheel-title">Daily spin</h2>
        {bonus > 1 && <p className="muted">Day {streak} in a row: prizes ×{bonus}</p>}
        <div className={`wheel-wrap${spinning ? ' spinning' : won ? ' landed' : ''}`}>
          <span className="wheel-lights" aria-hidden="true">
            {Array.from({ length: 16 }, (_, k) => (
              <i key={k} style={{ '--k': k } as CSSProperties} />
            ))}
          </span>
          <svg className="wheel-pointer" viewBox="0 0 40 52" aria-hidden="true">
            <path d="M20 50 L5 22 A16 16 0 1 1 35 22 Z" fill="var(--pink-lip)" transform="translate(0 2)" />
            <path d="M20 48 L5 20 A16 16 0 1 1 35 20 Z" fill="var(--pink)" stroke="#fff" strokeWidth="3" strokeLinejoin="round" />
            <circle cx="20" cy="16" r="5.5" fill="#fff" />
          </svg>
          <span className="wheel-hub" aria-hidden="true">
            <Icon name="star" />
          </span>
          <svg
            className="wheel"
            viewBox="-100 -100 200 200"
            style={{ transform: `rotate(${turn}deg)` }}
            aria-label={won ? `Landed on ${won.label}` : 'Prize wheel'}
          >
            <circle r="100" fill="#fff" />
            {WHEEL.map((s, i) => {
              const a0 = ((i * SLICE - 90) * Math.PI) / 180;
              const a1 = (((i + 1) * SLICE - 90) * Math.PI) / 180;
              const mid = ((i + 0.5) * SLICE - 90) * (Math.PI / 180);
              const d = `M0 0 L${96 * Math.cos(a0)} ${96 * Math.sin(a0)} A96 96 0 0 1 ${96 * Math.cos(a1)} ${96 * Math.sin(a1)} Z`;
              return (
                <g key={i} className={prize === i ? 'slice win' : 'slice'}>
                  <path
                    d={d}
                    fill={s.color}
                    stroke="#fff"
                    strokeWidth="2"
                  />
                  <g transform={`translate(${60 * Math.cos(mid)} ${60 * Math.sin(mid)}) rotate(${(i + 0.5) * SLICE})`}>
                    {s.coins > 0 && <image href={ART.coin} x="-10" y="-30" width="20" height="20" />}
                    <text textAnchor="middle" dominantBaseline="middle" className="wheel-label">
                      {s.coins ? s.label : s.label.replace(' XP', '')}
                    </text>
                    {!s.coins && (
                      <text y="-17" textAnchor="middle" dominantBaseline="middle" className="wheel-label small">
                        XP
                      </text>
                    )}
                  </g>
                  <path className="shade" d={d} />
                </g>
              );
            })}
          </svg>
        </div>
        {won ? (
          <>
            <p className="wheel-prize">
              {coins ? (
                <>
                  +{coins} <Icon name="coin" />
                </>
              ) : (
                `+${xp} XP`
              )}
            </p>
            <button
              className="btn primary big"
              onClick={() => {
                if (coins) flyCoins(document.querySelector('.wheel-prize'), Math.min(14, 6 + Math.round(coins / 30)));
                claim();
              }}
              autoFocus
            >
              Collect
            </button>
          </>
        ) : (
          <>
            <button className="btn primary big" onClick={spin} disabled={spinning} autoFocus>
              {spinning ? 'Spinning…' : 'Spin!'}
            </button>
            <button className="btn link" onClick={onClose} disabled={spinning}>
              Later
            </button>
          </>
        )}
      </div>
    </div>
  );
}

export interface RewardsProps {
  saved: Saved;
  today: number;
  missions: MissionState;
  onClaim: (i: number) => void;
  event: EventState;
  onClaimEvent: (i: number) => void;
  onClaimRally: () => void;
  onEquipRally?: (id: string) => void;
  onSpin: (coins: number, xp: number, bonus?: boolean) => void;
  /** Tower Club members get the bonus spin without an ad. */
  club: boolean;
  /** Earn the bonus spin (watch an ad, or free for the club); resolves true when earned. */
  onEarnBonusSpin: () => Promise<boolean>;
  tabs: ReactNode;
}

/** The daily spin and missions: everything there is to collect today. */
export function Rewards({ saved, today, missions, onClaim, event, onClaimEvent, onClaimRally, onEquipRally, onSpin, club, onEarnBonusSpin, tabs }: RewardsProps) {
  // Kept here, not in the card: the card changes once today's spin is banked,
  // and the wheel has to stay up until the prize has been seen.
  const [wheelOpen, setWheelOpen] = useState(false);
  const [bonusWheel, setBonusWheel] = useState(false);
  const spun = saved.lastSpin === today;
  const bonusLeft = spun && saved.bonusSpinDay !== today;
  return (
    <main className="screen badges-screen rewards-screen">
      <header className="badges-head">
        <h1>Rewards</h1>
        <span className="badges-count">
          <Icon name="coin" /> <CoinCount value={saved.coins} />
        </span>
      </header>
      {!spun || wheelOpen ? (
        <SpinCard
          streak={spun ? saved.spinStreak : saved.lastSpin === today - 1 ? saved.spinStreak + 1 : 1}
          open={wheelOpen}
          onOpen={() => setWheelOpen(true)}
          onClose={() => setWheelOpen(false)}
          onClaim={onSpin}
        />
      ) : (
        <>
          <section className="spin-done" aria-label="Daily spin">
            <p>
              <Icon name="wheel" /> Spun today{saved.spinStreak > 1 ? ` · day ${saved.spinStreak} in a row` : ''}
              <small>
                Next spin in <NextTowerIn />
              </small>
            </p>
            <SpinLadder streak={saved.spinStreak} />
          </section>
          {bonusLeft && (
            <button
              className="double-coins"
              onClick={async () => {
                if (await onEarnBonusSpin()) setBonusWheel(true);
              }}
            >
              <PlayMark /> <b>Bonus spin</b> <small>{club ? 'Tower Club perk · once a day' : 'Watch a short ad · once a day'}</small>
            </button>
          )}
        </>
      )}
      {bonusWheel && (
        <Wheel
          streak={1}
          onDone={(coins, xp) => onSpin(coins, xp, true)}
          onClose={() => setBonusWheel(false)}
        />
      )}
      <Rally rally={saved.rally} today={today} onClaimRally={onClaimRally}>
        <Gems rally={saved.rally} today={today} />
        <WeeklyStyle saved={saved} today={today} onEquip={onEquipRally} />
      </Rally>
      <Missions state={missions} onClaim={onClaim} />
      <EventTrack state={event} day={today} onClaim={onClaimEvent} />
      {tabs}
    </main>
  );
}
