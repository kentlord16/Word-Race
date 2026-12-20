import { useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { scoreGuess } from '../game';
import { guessAnnouncement } from '../guessGuide';
import { Icon } from '../Icon';
import { sfx } from '../sound';
import { useFocusTrap } from '../useFocusTrap';

export function HelpSheet({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  const card = useRef<HTMLDivElement>(null);
  useFocusTrap(card, true, onClose);
  return createPortal(
    <div className="pause-sheet help-sheet" role="dialog" aria-modal="true" aria-labelledby="help-title"
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="settings-card" ref={card}>
        <header>
          <h2 id="help-title">How to play</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close" autoFocus>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </header>
        <Lesson />
        {children}
      </div>
    </div>, document.body,
  );
}

const examples = [
  { guess: 'tea', answer: 'tan', clue: 'T stays, E is out and A moves to a new spot.',
    choices: [['ten', 'E is out. Find a word with A.'], ['tan', ''], ['ant', 'Keep T in the first spot.']] },
  { guess: 'stair', answer: 'smart', clue: 'Keep S and A in place. Move T and R. Drop I.',
    choices: [['smart', ''], ['stare', 'T needs to move.'], ['start', 'T still needs to leave the second spot.']] },
] as const;

/** A fixed example, with the same marks as a real guess and no daily progress. */
function Lesson() {
  const [index, setIndex] = useState(0);
  const [pick, setPick] = useState('');
  const example = examples[index];
  const correct = pick === example.answer;
  const word = correct ? pick : example.guess;
  const marks = scoreGuess(word, example.answer);
  return (
    <section className="lesson" aria-label="Try a practice guess">
      <h3>{index === 0 ? 'Try a tower word' : 'Try a race word'}</h3>
      <div className="lesson-row" role="img" aria-label={guessAnnouncement(word, marks)}>
        {[...word].map((letter, i) => <i key={i} className={'tile ' + marks[i]}>{letter.toUpperCase()}</i>)}
      </div>
      <p>{example.clue}</p>
      <div className="lesson-answer" aria-live="polite">
        {correct ? <b><Icon name="star" /> {pick.toUpperCase()} fits every clue!</b>
          : example.choices.find(([choice]) => choice === pick)?.[1] || 'Which word fits?'}
      </div>
      <div className="lesson-options">
        {correct ? <button className="btn secondary" onClick={() => { setPick(''); setIndex((index + 1) % examples.length); }}>
          {index === 0 ? 'Try five letters' : 'Practice again'}
        </button> : example.choices.map(([choice]) => (
          <button key={choice} className="btn secondary" onClick={() => {
            setPick(choice);
            if (choice === example.answer) sfx.solved(); else sfx.tap();
          }}>{choice.toUpperCase()}</button>
        ))}
      </div>
    </section>
  );
}
