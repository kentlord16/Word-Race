import { Fragment, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Icon, PlayMark } from '../Icon';
import { preloadMeanings, useMeaning } from '../meanings';
import { RESCUE_ROUND, rescueMove, scramble, spelling, type RescueMove, type RescuePlay } from '../rescue';
import { sfx } from '../sound';
import './rescue.css';

export interface RescueProps {
  rescue: string[];
  onRescued: (word: string) => void;
}

/** Snapshot the set on Play. A win removes the word immediately from the save
 * without changing what the player sees or bringing in more words mid-round. */
export function Rescue({ rescue, onRescued }: RescueProps) {
  const [round, setRound] = useState<string[] | null>(null);
  const [index, setIndex] = useState(0);
  const launcher = useRef<HTMLButtonElement>(null);
  const count = Math.min(RESCUE_ROUND, rescue.length);
  const returning = useRef(false);
  useLayoutEffect(() => {
    if (!round && returning.current) launcher.current?.focus({ preventScroll: true });
  }, [round]);

  if (round) return (
    <Puzzle key={index} word={round[index]} position={index + 1} total={round.length}
      onRescued={onRescued} onNext={() => setIndex(index + 1)}
      onClose={() => { returning.current = true; setRound(null); }} />
  );
  if (!count) return null;
  return (
    <button className="rescue rescue-launch" ref={launcher} onFocus={preloadMeanings} onPointerEnter={preloadMeanings}
      onClick={() => { setIndex(0); setRound(rescue.slice(0, count)); }}>
      <Icon name="quill" size="2.35rem" />
      <span><b>Word Rescue</b><small>{count} {count === 1 ? 'word' : 'words'} to unscramble</small></span>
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
  const meaning = useMeaning(word);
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
    const changed = rescueMove(word, tiles, play, action);
    if (changed === play) return;
    setPlay(changed);
    if (spelling(tiles, changed) === word) {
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
      <p className="rescue-clue" id={clue} aria-live="polite">
        {meaning ? (
          <>
            <i>{meaning.pos}</i>{' '}
            {solved ? meaning.text : meaning.text.split(new RegExp(`\\b${word}\\b`, 'i')).map((part, i) => (
              <Fragment key={i}>
                {i > 0 && <><span className="sr-only">blank</span><span aria-hidden="true">____</span></>}
                {part}
              </Fragment>
            ))}
          </>
        ) : `${word.length} letters · A word you missed`}
      </p>
      <div className={`rescue-answer${solved ? ' rescued' : full ? ' retry' : ''}`} aria-hidden="true">
        {tiles.map((_, i) => <span key={i} className={guess[i] ? 'placed' : ''}>{guess[i]}</span>)}
      </div>
      <p className="rescue-status" role="status" aria-atomic="true">
        {guess && <span className="sr-only">{solved ? word : guess.toUpperCase().split('').join(' ')}. </span>}
        {solved ? 'Word rescued!' : full ? 'Try a different order' : 'Tap or type the letters'}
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
