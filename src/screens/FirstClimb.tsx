import type { CitySave } from '../citySave';
import { Icon } from '../Icon';
import type { Arm } from '../experiments';
import type { CSSProperties } from 'react';
import './firstClimb.css';

interface WelcomeProps {
  game: Arm<'first_game'>;
  held?: CitySave | null;
  onPlay: () => void;
  onMore: () => void;
  onRace: () => void;
}

/** Start a tower in one tap, or switch directly to Race. */
export function FirstClimb({ game, held, onPlay, onMore, onRace }: WelcomeProps) {
  const city = game === 'city';
  return (
    <section className="first-climb" aria-label="First climb">
      <Logo />
      <div className="first-sky" aria-hidden="true">
        <Icon name="cloud" className="drift-left" />
        <Icon name="cloud" className="drift-right" />
        <Icon name="hero" className="first-tower" />
        <Icon name="buddy" className="first-builder" />
        <Icon name="star" className="first-star" />
        <Icon name="sparkle" className="first-spark" />
      </div>
      <div className="first-invite">
        <h2>One word, one floor.</h2>
        <p>Guess the hidden word to climb.<br />Each floor adds a letter.</p>
        <button className="btn primary big" onClick={onPlay}>
          {held ? 'Resume level 1' : city ? 'Play level 1' : 'Climb today’s tower'}
        </button>
        <span className="first-rules">
          {held ? 'Progress saved · no extra life needed' : city ? <>3 floors · <Icon name="heart" label="Costs" /> 1 life, back if you win</> : '7 floors · no timer · one try a day'}
        </span>
      </div>
      <div className="first-options">
        <button className="first-more" onClick={onRace}><Icon name="racecar" /> Race</button>
        <button className="first-more" onClick={onMore}>More ways to play</button>
      </div>
    </section>
  );
}

export function Logo() {
  return (
    <h1 className="logo" aria-label="Word Tower">
      <span className="logo-tiles" aria-hidden="true">
        {[...'WORD'].map((letter, i) => (
          <b key={letter} style={{ '--i': i } as CSSProperties}>
            {letter}
          </b>
        ))}
      </span>
      <span className="logo-race" aria-hidden="true">
        TOWER
      </span>
    </h1>
  );
}
