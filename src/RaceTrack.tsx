import { Icon } from './Icon';
import { checkedSplits, paceAt, type RaceOpponent } from './racePace';

interface TrackProps {
  solved: number;
  opponent: RaceOpponent;
  elapsedMs: number;
  durationMs: number;
  paused: boolean;
}

/** The track only plays back real splits or the clearly named practice car.
 * Old links and scores have no timestamps. Those get a stationary flag. */
export function RaceTrack({ solved, opponent, elapsedMs, durationMs, paused }: TrackProps) {
  const goal = opponent.solved;
  const moving = !!checkedSplits(opponent.splits, goal, durationMs)?.length;
  const position = paceAt(opponent, elapsedMs, durationMs);
  const other = Math.floor(position);
  const passed = solved > goal;
  const distance = Math.max(1, goal, solved);
  const ahead = solved - other;
  const description = moving
    ? `You solved ${solved}, ${opponent.label} solved ${other}. Target ${goal}.`
    : `You solved ${solved}. ${opponent.label} finished with ${goal}.`;
  return (
    <section className={`race-course${passed ? ' passed' : ''}${paused ? ' stopped' : ''}`} aria-label="Race progress">
      <span className="sr-only" aria-live="polite" aria-atomic="true">{description}</span>
      <div className="race-names" aria-hidden="true">
        <span><b>You</b><strong>{solved}</strong></span>
        <span><b dir="auto" title={opponent.label}>{opponent.label}</b><strong>{other}</strong></span>
      </div>
      <div className="race-lanes" aria-hidden="true">
        <div className="race-lane">
          <span style={{ width: `${100 * solved / distance}%` }}>
            <Icon name="racecar" className={solved ? 'surge' : ''} key={solved} />
          </span>
        </div>
        <div className={`race-lane rival-lane${!moving ? ' fixed' : ''}`}>
          <span style={{ width: `${100 * position / distance}%` }}>
            {moving && <Icon name="racecar" />}
          </span>
        </div>
        <i className="race-line" style={{ left: `${100 * goal / distance}%` }} />
      </div>
      <div className="race-gap" aria-hidden="true">
        {passed || (moving && ahead !== 0) ? (
          <>
            <strong key={ahead}>{Math.abs(ahead)}</strong>
            <small>{ahead > 0 ? 'ahead' : 'behind'}</small>
          </>
        ) : other > 0 && ahead === 0 ? (
          <><Icon name="flag-checkered" /><small>tied</small></>
        ) : (
          <><strong>{goal}</strong><small>target</small></>
        )}
      </div>
    </section>
  );
}
