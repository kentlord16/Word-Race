import { Fragment, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Icon, PlayMark } from '../Icon';
import { preloadMeanings, useMeaning } from '../meanings';
import { RESCUE_ROUND, rescueMove, scramble, spelling, type RescueMove, type RescuePlay } from '../rescue';
import { RECALL_GOAL, reviewProgress, type RescueReviews } from '../rescueReview';
import { sfx } from '../sound';
import './rescue.css';

export interface RescueProps {
  rescue: string[];
  onRescued: (word: string) => void;
}

/** Snapshot the set on Play. A win removes the word immediately from the save
 * without changing what the player sees or bringing in more words mid-round. */
export function Rescue({ rescue, onRescued, onPlaying }: RescueProps & { onPlaying?: (active: boolean) => void }) {
  const [round, setRound] = useState<string[] | null>(null);
  const [index, setIndex] = useState(0);
  const launcher = useRef<HTMLButtonElement>(null);
  const count = Math.min(RESCUE_ROUND, rescue.length);
  const returning = useRef(false);
  useLayoutEffect(() => {
    if (!round && returning.current) {
      launcher.current?.focus({ preventScroll: true });
      // Restoring the tower above this button can put it behind the replay bar.
      launcher.current?.scrollIntoView({ block: 'nearest' });
    }
  }, [round]);

  if (round) return (
    <Puzzle key={index} word={round[index]} position={index + 1} total={round.length}
      onRescued={onRescued} onNext={() => setIndex(index + 1)}
      onClose={() => { returning.current = true; setRound(null); onPlaying?.(false); }} />
  );
  if (!count) return null;
  return (
    <button className="rescue rescue-launch" ref={launcher} onFocus={preloadMeanings} onPointerEnter={preloadMeanings}
      onClick={() => { setIndex(0); setRound(rescue.slice(0, count)); onPlaying?.(true); }}>
      <Icon name="quill" size="2.35rem" />
      <span><b>Word Rescue</b><small>Unscramble {count} {count === 1 ? 'word' : 'words'} for free</small></span>
      <span className="rescue-go"><PlayMark /></span>
    </button>
  );
}

interface PuzzleProps {
  word: string;
  position: number;
  total: number;
  onRescued: (word: string) => void;
  onNext: () => void;
  onClose: () => void;
}

function Puzzle({ word, position, total, onRescued, onNext, onClose }: PuzzleProps) {
  const title = useId();
  const clue = useId();
  const card = useRef<HTMLElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const [tiles] = useState(() => scramble(word, Math.random));
  const [play, setPlay] = useState<RescuePlay>({ picked: [], helped: false });
  const sent = useRef(false);
  const guess = spelling(tiles, play);
  const solved = guess === word;
  const full = guess.length === word.length;
  const last = position === total;
  const columns = word.length > 5 ? Math.ceil(word.length / 2) : word.length;

  useLayoutEffect(() => {
    (solved ? next.current : card.current)?.focus({ preventScroll: true });
    card.current?.scrollIntoView({ block: 'nearest' });
  }, [solved]);

  function move(action: RescueMove) {
    if (sent.current) return;
    const changed = rescueMove(word, tiles, play, action);
    if (changed === play) return;
    setPlay(changed);
    if (spelling(tiles, changed) === word) {
      sent.current = true;
      sfx.solved(position - 1);
      onRescued(word);
    } else if (action === 'hint') sfx.power();
    else if (action === 'undo' || action === 'retry') sfx.erase();
    else if (changed.picked.length === word.length) sfx.guess();
    else sfx.tap(play.picked.length);
  }

  function keyDown(e: KeyboardEvent) {
    if (e.altKey || e.ctrlKey || e.metaKey || e.nativeEvent.isComposing) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      onClose();
    } else if (!solved && (e.key === 'Backspace' || /^[a-z]$/i.test(e.key))) {
      e.preventDefault();
      if (!e.repeat) move(e.key === 'Backspace' ? 'undo' : { key: e.key });
    }
  }

  return (
    <section className="rescue rescue-game" aria-labelledby={title} aria-describedby={clue}
      tabIndex={-1} ref={card} onKeyDown={keyDown}>
      <div className="rescue-heading">
        <Icon name={solved ? 'buddy-cheer' : 'quill'} size="2rem" />
        <strong id={title}>Word Rescue <small>{position} of {total}</small></strong>
        <button onClick={onClose} aria-label="Close Word Rescue">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M6 18 18 6" /></svg>
        </button>
      </div>
      <Clue id={clue} word={word} revealed={solved} />
      <div className={`rescue-answer${solved ? ' rescued' : full ? ' retry' : ''}`} aria-hidden="true">
        {tiles.map((_, i) => <span key={i} className={guess[i] ? 'placed' : ''}>{guess[i]}</span>)}
      </div>
      <p className="rescue-status" role="status" aria-atomic="true">
        {guess && <span className="sr-only">{solved ? word : guess.toUpperCase().split('').join(' ')}. </span>}
        {solved ? <>
          <strong>Word rescued!</strong>
          <span className="rescue-return">Review tomorrow in Profile → Word Book.</span>
        </> : full ? 'Try a different order' : 'Tap or type the letters'}
      </p>
      {solved ? (
        <button className="rescue-next" ref={next} onClick={last ? onClose : onNext}>
          {last ? 'Done' : 'Next word'} <Icon name="sparkle" />
        </button>
      ) : (
        <>
          <div className="rescue-rack" role="group" aria-label="Available letters"
            style={{ maxWidth: `${columns * 3.4 - .4}rem` }}>
            {tiles.map((tile, i) => {
              const used = play.picked.includes(i);
              return (
                <button key={i} aria-disabled={used} tabIndex={used ? -1 : 0}
                  aria-label={`${tile.toUpperCase()}, tile ${i + 1}${used ? ', used' : ''}`}
                  style={{ width: `calc((100% - ${(columns - 1) * .4}rem) / ${columns})` }}
                  onClick={() => move({ tile: i })}>{tile}</button>
              );
            })}
          </div>
          <div className="rescue-tools">
            <button aria-disabled={!guess} onClick={() => move('undo')}>Undo</button>
            {full ? <button onClick={() => move('retry')}>Clear</button> :
              !last && <button onClick={onNext}>Later</button>}
            <button aria-disabled={play.helped} onClick={() => move('hint')}>
              <Icon name="bulb" /> {play.helped ? 'Hint used' : 'Place a letter'}
            </button>
          </div>
        </>
      )}
    </section>
  );
}

/** Some definitions contain the target word. Keep it hidden until feedback. */
function Clue({ word, id, revealed }: { word: string; id: string; revealed: boolean }) {
  const meaning = useMeaning(word);
  return (
    <p className="rescue-clue" id={id} aria-live="polite">
      {meaning ? (
        <>
          <i>{meaning.pos}</i>{' '}
          {revealed ? meaning.text : meaning.text.split(new RegExp(`\\b${word}\\b`, 'i')).map((part, i) => (
            <Fragment key={i}>
              {i > 0 && <><span className="sr-only">blank</span><span aria-hidden="true">____</span></>}
              {part}
            </Fragment>
          ))}
        </>
      ) : `${word.length} letters · A word you missed`}
    </p>
  );
}

export interface ReviewProps {
  reviews: RescueReviews;
  onReview: (word: string, remembered: boolean) => void;
}

/** After the Daily, let returning players recall due words without leaving Home.
 * Snapshot the round so recording the last answer doesn't hide its feedback. */
export function HomeReview({ rescue, reviews, onReview, today }: ReviewProps & {
  rescue: string[]; today: number;
}) {
  const [round, setRound] = useState<string[] | null>(null);
  const [returned, setReturned] = useState(false);
  const launch = useRef<HTMLButtonElement>(null);
  const done = useRef<HTMLParagraphElement>(null);
  useLayoutEffect(() => {
    if (!round && returned) (launch.current ?? done.current)?.focus({ preventScroll: true });
  }, [round, returned]);

  if (round) return (
    <ReviewRound round={round} today={today} reviews={reviews} onReview={onReview}
      onClose={() => { setReturned(true); setRound(null); }} />
  );
  const words = reviewProgress(reviews, rescue, today).ready.slice(0, RESCUE_ROUND);
  if (!words.length) return returned
    ? <p className="review-caught-up" tabIndex={-1} ref={done}><Icon name="books" /> All caught up for today!</p>
    : null;
  return (
    <button className="review-shortcut" ref={launch} onFocus={preloadMeanings} onPointerEnter={preloadMeanings}
      onClick={() => setRound(words)}>
      <Icon name="books" /> Review {words.length} rescued {words.length === 1 ? 'word' : 'words'} <PlayMark />
    </button>
  );
}

/** The caller freezes up to three due words, so the queue may advance on
 * submission while the player reads the feedback for their current word. */
export function ReviewRound({ round, today, onClose, ...props }: ReviewProps & {
  round: string[]; today: number; onClose: () => void;
}) {
  const [index, setIndex] = useState(0);
  const word = round[index];
  const last = index + 1 === round.length;
  return (
    <Recall key={word} {...props} word={word} today={today} position={index + 1} total={round.length}
      onClose={onClose} onNext={last ? onClose : () => setIndex(index + 1)} />
  );
}

function Recall({ word, today, position, total, reviews, onReview, onNext, onClose }:
  ReviewProps & Omit<PuzzleProps, 'onRescued'> & { today: number }) {
  const title = useId();
  const clue = useId();
  const pattern = useId();
  const feedback = useId();
  const input = useRef<HTMLInputElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const submitted = useRef(false);
  const [guess, setGuess] = useState('');
  const [answer, setAnswer] = useState<boolean | null>(null);
  const { due, recalls } = reviews[word];
  const ready = guess.length === word.length;
  const complete = answer !== null;
  const mastered = recalls === RECALL_GOAL;

  useLayoutEffect(() => {
    (complete ? next.current : input.current)?.focus();
  }, [complete]);

  function submit(remembered: boolean) {
    if (submitted.current) return;
    submitted.current = true;
    setAnswer(remembered);
    if (remembered) sfx.solved(position - 1);
    onReview(word, remembered);
  }

  return (
    <section className="rescue rescue-game recall" aria-labelledby={title}>
      <div className="rescue-heading">
        <Icon name={answer ? 'buddy-cheer' : 'grad-cap'} size="2rem" />
        <strong id={title}>Word review <small>{position} of {total}</small></strong>
        <button onClick={onClose} aria-label="Close word review">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M6 18 18 6" /></svg>
        </button>
      </div>
      <Clue id={clue} word={word} revealed={complete} />
      {complete ? (
        <>
          <div className={`rescue-answer${answer ? ' rescued' : ''}`} aria-hidden="true">
            {[...word].map((letter, i) => <span key={i} className="placed">{letter}</span>)}
          </div>
          <div className="rescue-status" id={feedback}>
            {answer && <span className="sr-only">{word}. </span>}
            <strong>{answer ? mastered ? 'Word mastered!' : 'You remembered!' : 'Our word was ' + word.toUpperCase()}</strong>
            {due !== null && <p>{due <= today + 1 ? 'Try again tomorrow' : `Next review in ${due - today} days`}</p>}
          </div>
        </>
      ) : (
        <form onSubmit={e => { e.preventDefault(); if (ready) submit(guess === word); }}>
          <label htmlFor={pattern}>{word.length} letters · Starts with {word[0].toUpperCase()}</label>
          <input id={pattern} ref={input} aria-describedby={clue} placeholder="Type the word"
            autoComplete="off" autoCorrect="off" autoCapitalize="none" spellCheck={false} enterKeyHint="done"
            maxLength={word.length} value={guess} onChange={e => setGuess(e.target.value.toLowerCase().replace(/[^a-z]/g, ''))} />
          <div className="rescue-tools">
            <button type="button" onClick={() => submit(false)}>Show answer</button>
            <button type="submit" className="rescue-next" disabled={!ready}>Check</button>
          </div>
        </form>
      )}
      <p className="recall-progress">
        <span aria-hidden="true">
          {Array.from({ length: RECALL_GOAL }, (_, i) => <Icon key={i} name={recalls > i ? 'star' : 'star-empty'} />)}
        </span>
        {recalls === 0 ? 'Recall it on 3 days to master it' : `${recalls} of ${RECALL_GOAL} recalls`}
      </p>
      {complete && <button className="rescue-next" aria-describedby={feedback} ref={next} onClick={onNext}>{position === total ? 'Done' : 'Next word'}</button>}
    </section>
  );
}
