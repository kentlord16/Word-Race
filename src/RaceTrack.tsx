import { Icon } from './Icon';
import { paceFeedback, wordMarkers } from './paceFeedback';
import type { RaceOpponent } from './racePace';
import './race-course.css';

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
  const { moving, position, other, cue, description } = paceFeedback(solved, opponent, elapsedMs, durationMs);
  const percent = (words: number) => `${100 * words / Math.max(1, goal, solved)}%`;
  const closing = cue.window !== undefined;
  return (
    <section className={`race-course${solved > goal ? ' passed' : ''}${paused ? ' stopped' : ''}`} aria-label="Race progress">
      <span className="sr-only" aria-live="polite" aria-atomic="true">{description}</span>
      <div className="race-names" aria-hidden="true">
        <span><b>You</b><strong>{solved}</strong></span>
        <span><b dir="auto" title={opponent.label}>{opponent.label}</b><strong>{other}</strong></span>
      </div>
      <div className="race-lanes" aria-hidden="true">
        <div className="race-lane">
          <span style={{ width: percent(solved) }}>
            <Icon name="racecar" className={solved ? 'surge' : ''} key={solved} />
          </span>
        </div>
        <div className={`race-lane rival-lane${!moving ? ' fixed' : ''}`}>
          <span style={{ width: percent(position) }}>
            {moving && <Icon name="racecar" />}
          </span>
        </div>
        {wordMarkers(solved, goal).map(n => (
          <i key={n} style={{ left: percent(n) }}
            className={`race-checkpoint${n <= solved ? ' lit' : ''}${n === solved ? ' just-lit' : ''}`} />
        ))}
        <i className={`race-line${solved && solved >= goal ? ' cleared' : ''}`} style={{ left: percent(goal) }} />
      </div>
      <div className={`race-gap${closing ? ' closing' : ''}`} data-cue={cue.caption} aria-hidden="true">
        <strong key={closing ? 'split' : cue.caption + cue.value}>{cue.value}</strong>
        <small>{cue.caption}</small>
        {closing && <i style={{ transform: `scaleX(${cue.window})` }} />}
      </div>
    </section>
  );
}
