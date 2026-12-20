import { type CSSProperties, type ReactNode, useState } from 'react';
import { Check, Icon } from '../Icon';
import { flyCoins } from '../fx';
import { ALBUM_GOAL, rallyAlbum, rallyProgress, type RallyState } from '../rally';
import type { Saved } from '../store';
import { RALLY_STYLES } from '../towerStyles';
import { sfx } from '../sound';
import './rally.css';

interface RallyProps {
  rally: RallyState | null;
  today: number;
  onClaimRally: () => void;
  pair?: { label: string; play: () => void };
  children?: ReactNode;
}

const art = { first: 'bolt', both: 'racecar', three: 'trophy' } as const;

/** Room for a single action on Results. The full stamp book lives in Rewards. */
export function RallyLine(props: RallyProps) {
  return <Rally {...props} compact />;
}

export function Rally({ rally, today, onClaimRally, pair, children, compact = false }: RallyProps & { compact?: boolean }) {
  const { steps, earned, coins, complete, hint } = rallyProgress(rally, today);
  const [receipt, setReceipt] = useState<{ day: number; amount: number } | null>(null);
  const win = rally?.album?.unlocked;
  const prize = win?.day === today && RALLY_STYLES.find((s) => s.id === win.id);
  const banked = receipt?.day === today ? receipt.amount : 0;
  if (compact && !coins && !banked) return null;
  return (
    <section className={compact ? 'rally rally-line' : 'rally'} aria-label="Daily rally">
      <header>
        <div>
          <h2>Daily rally</h2>
          {compact && <small>{prize ? `${prize.name} unlocked! See Rewards.` : hint}</small>}
        </div>
        {coins ? (
          <button
            className="rally-claim"
            aria-label={`Claim ${coins} daily rally coins`}
            onClick={(e) => {
              flyCoins(e.currentTarget, complete ? 12 : 6);
              sfx.chest(complete ? 'jackpot' : 'rare');
              setReceipt({ day: today, amount: coins });
              onClaimRally();
            }}
          >
            Claim <Icon name="coin" /> {coins}
          </button>
        ) : (
          <span className="rally-count">
            {banked ? <><Check /> +{banked} banked</> : `${earned.length}/${steps.length} stamps`}
          </span>
        )}
        <span className="sr-only" role="status">{banked ? `${banked} coins added` : ''}</span>
      </header>
      {!!banked && compact && pair && (
        <button className="rally-pair" onClick={pair.play}>
          <Icon name={rally?.race ? 'tower' : 'racecar'} /> {pair.label}
        </button>
      )}
      {!compact && (
        <>
          <ol>
            {steps.map((step) => (
              <li key={step.id} className={step.done ? 'earned' : ''}>
                <span className={step.id === 'both' ? 'rally-stamp pair' : 'rally-stamp'} aria-hidden="true">
                  {step.id === 'both' && <Icon name="tower" />}
                  <Icon name={art[step.id]} />
                  {step.done && <Check />}
                </span>
                <strong>{step.label}</strong>
                <span>
                  <Icon name="coin" label="Coins" /> {step.coins}
                  <span className="sr-only">{step.done ? ' earned' : ' remaining'}</span>
                </span>
              </li>
            ))}
          </ol>
          <p>{hint}</p>
          {children}
        </>
      )}
    </section>
  );
}

interface WeeklyStyleProps {
  saved: Pick<Saved, 'owned' | 'towerStyle' | 'rally'>;
  today: number;
  onEquip?: (id: string) => void;
}

/** A miniature of the actual tower palette, one earned floor per stamp. */
export function WeeklyStyle({ saved, today, onEquip }: WeeklyStyleProps) {
  const { style, stamps, unlocked, collected } = rallyAlbum(saved.rally, saved.owned, today);
  const wearing = style.id === saved.towerStyle;
  return (
    <section className={`weekly-style${unlocked ? ' unlocked' : ''}`} aria-label="Weekly tower style">
      <span className="weekly-stack" aria-hidden="true">
        {style.bricks.map((color, i) => (
          <i
            key={i}
            className={i < stamps ? 'built' : ''}
            style={{ '--fill': color, '--edge': style.lips[i], '--n': i } as CSSProperties}
          />
        ))}
        {unlocked && <Icon name="flag" />}
      </span>
      <div>
        <small>{collected ? 'Collection complete' : 'Weekly tower style'}</small>
        <h3>{style.name}{unlocked && ' unlocked!'}</h3>
        {unlocked ? (
          <>
            <p>{collected ? 'Every rally style is yours.' : 'Yours to keep. Next style on Monday.'}</p>
            {wearing ? (
              <strong role="status"><Check /> In use</strong>
            ) : onEquip ? (
              <button className="rally-equip" onClick={() => { sfx.badge(); onEquip(style.id); }}>
                Use {style.name}
              </button>
            ) : <p>Choose it in the Shop.</p>}
          </>
        ) : (
          <>
            <div className="weekly-stamps">
              <span role="progressbar" aria-label={`${style.name} stamps`} aria-valuenow={stamps} aria-valuemax={ALBUM_GOAL}>
                {style.bricks.map((color, i) => (
                  <i key={i} style={{ background: i < stamps ? color : undefined }} />
                ))}
              </span>
              <b>{stamps}/{ALBUM_GOAL}</b>
            </div>
            <p>Earn 7 stamps to unlock it. Progress carries over each week.</p>
          </>
        )}
      </div>
    </section>
  );
}
