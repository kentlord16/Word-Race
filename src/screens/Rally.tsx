import { useState } from 'react';
import { Check, Icon } from '../Icon';
import { flyCoins } from '../fx';
import { rallyProgress, type RallyState } from '../rally';
import { sfx } from '../sound';
import './rally.css';

interface RallyProps {
  rally: RallyState | null;
  today: number;
  onClaimRally: () => void;
  pair?: { label: string; play: () => void };
}

const art = { first: 'bolt', both: 'racecar', three: 'trophy' } as const;

/** Room for a single action on Results. The full stamp book lives in Rewards. */
export function RallyLine(props: RallyProps) {
  return <Rally {...props} compact />;
}

export function Rally({ rally, today, onClaimRally, pair, compact = false }: RallyProps & { compact?: boolean }) {
  const { steps, earned, coins, complete, hint } = rallyProgress(rally, today);
  const [receipt, setReceipt] = useState<{ day: number; amount: number } | null>(null);
  const banked = receipt?.day === today ? receipt.amount : 0;
  if (compact && !coins && !banked) return null;
  return (
    <section className={compact ? 'rally rally-line' : 'rally'} aria-label="Daily rally">
      <header>
        <div>
          <h2>Daily rally</h2>
          {compact && <small>{hint}</small>}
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
        </>
      )}
    </section>
  );
}
