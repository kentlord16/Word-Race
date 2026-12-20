import { useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { type Book, bookPrize, bookWords, countsByLength, lastBookPage, nextBookPage } from '../book';
import { dailyNumber } from '../game';
import { preloadMeanings } from '../meanings';
import { useFocusTrap } from '../useFocusTrap';
import { Icon } from '../Icon';
import { MeaningLine } from './shared';
import { Rescue, type RescueProps } from './Rescue';

const PAGE = 40;

/** Profile's door into the word book: how many words, and the newest few. */
export function WordBookCard({ book, rescue, onRescued }: { book: Book } & RescueProps) {
  const [open, setOpen] = useState(false);
  const total = Object.keys(book).length;
  const newest = bookWords(book).slice(0, 3);
  const next = nextBookPage(total);
  const from = lastBookPage(total);
  return (
    <>
      <button className="word-book-card" onClick={() => setOpen(true)} onPointerEnter={preloadMeanings} onFocus={preloadMeanings} aria-haspopup="dialog">
        <Icon name="books" className="word-book-art" />
        <span className="word-book-text">
          <b>Word book</b>
          <small>{total ? `${total.toLocaleString()} ${total === 1 ? 'word' : 'words'} collected, with meanings` : 'Every word you solve goes in here'}</small>
          {rescue.length > 0 && <small className="rescue-ready">Word Rescue ready</small>}
          {newest.length > 0 && (
            <span className="word-book-newest" aria-hidden="true">
              {newest.map((w) => (
                <i key={w}>{w}</i>
              ))}
            </span>
          )}
          <span className="word-book-prize">
            <span className="word-book-bar" aria-hidden="true">
              <i style={{ transform: `scaleX(${(total - from) / (next - from)})` }} />
            </span>
            <small>
              {(next - total).toLocaleString()} more to {next.toLocaleString()} words · <Icon name="coin" /> {bookPrize(next)}
              <span className="sr-only"> coins</span>
            </small>
          </span>
        </span>
        <svg className="chev" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M9 5l7 7-7 7" />
        </svg>
      </button>
      {open && createPortal(<WordBookSheet book={book} rescue={rescue} onRescued={onRescued} onClose={() => setOpen(false)} />, document.body)}
    </>
  );
}

function WordBookSheet({ book, rescue, onRescued, onClose }: { book: Book; onClose: () => void } & RescueProps) {
  const card = useRef<HTMLDivElement>(null);
  useFocusTrap(card, true, onClose);
  const [length, setLength] = useState<number | undefined>(undefined);
  const [shown, setShown] = useState(PAGE);
  const counts = useMemo(() => countsByLength(book), [book]);
  const words = useMemo(() => bookWords(book, length), [book, length]);
  const total = Object.keys(book).length;
  const today = dailyNumber();
  const pick = (n: number | undefined) => {
    setLength(n);
    setShown(PAGE);
  };
  return (
    <div className="pause-sheet settings-sheet" role="dialog" aria-modal="true" aria-labelledby="book-title" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="settings-card word-book" ref={card}>
        <header>
          <h2 id="book-title">
            <Icon name="books" /> Word book
          </h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close" autoFocus>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </header>
        <Rescue rescue={rescue} onRescued={onRescued} />
        {total === 0 ? (
          <div className="book-empty">
            <Icon name="buddy" className="book-empty-buddy" />
            <p>
              <b>Your book is empty — for now.</b> Every word you solve lands here with its meaning.
            </p>
          </div>
        ) : (
          <>
            <div className="book-filter" role="group" aria-label="Filter by word length">
              <button className={length === undefined ? 'on' : ''} aria-pressed={length === undefined} onClick={() => pick(undefined)}>
                All <small>{total}<span className="sr-only"> words</span></small>
              </button>
              {counts.map(([n, c]) => (
                <button key={n} className={length === n ? 'on' : ''} aria-pressed={length === n} onClick={() => pick(n)}>
                  {n}
                  <span className="sr-only"> letters:</span> <small>{c}</small>
                </button>
              ))}
            </div>
            <ul className="book-list">
              {words.slice(0, shown).map((w) => (
                <li key={w}>
                  <b>
                    {w}
                    {book[w] === today && <em className="book-new">New</em>}
                  </b>
                  <MeaningLine word={w} />
                </li>
              ))}
            </ul>
            {words.length > shown && (
              <button className="btn secondary book-more" onClick={() => setShown((s) => s + PAGE)}>
                Show more <small>{(words.length - shown).toLocaleString()} left</small>
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
