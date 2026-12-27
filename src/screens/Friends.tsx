import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { dailyNumber, scoreOf, unit, type Result } from '../game';
import { friendRanks, pastedScore, readFriends, saveFriend } from '../friends';
import { Icon } from '../Icon';
import { useFocusTrap } from '../useFocusTrap';
import './friends.css';

export function Friends({ result, name, onShare }: { result: Result; name: string; onShare: () => void }) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState('');
  const [hint, setHint] = useState('');
  const ref = useRef<HTMLDivElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const { daily, kind } = result;
  const [board, setBoard] = useState(() => readFriends(daily ?? 0));
  const dismiss = () => { setOpen(false); setValue(''); setHint(''); };
  useFocusTrap(ref, open, dismiss);
  useEffect(() => {
    if (open) close.current?.focus();
  }, [open]);
  if (!daily || daily !== dailyNumber()) return null;
  const rows = friendRanks(scoreOf(result), board.day === daily ? board[kind] : []);
  const you = rows.find(r => r.mine)!;
  const tower = kind === 'tower';
  return <>
    <button className="friend-toggle" onClick={() => { setBoard(readFriends(daily)); setOpen(true); }}>
      <Icon name="podium" /> Friends
      <strong>{rows.length > 1 ? '#' + you.rank + ' of ' + rows.length : 'Compare scores'}</strong>
      <span aria-hidden="true">›</span>
    </button>
    {open && createPortal(
      <div className="pause-sheet friend-sheet" onClick={e => e.target === e.currentTarget && dismiss()}>
        <div className="pause-card" role="dialog" aria-modal="true" aria-labelledby="friend-title" ref={ref}>
          <header>
            <div>
              <div className="eyebrow">Daily {tower ? 'Tower' : 'Race'} #{daily}</div>
              <h2 id="friend-title">Today’s friends</h2>
            </div>
            <button className="icon-btn" aria-label="Close friends" onClick={dismiss} ref={close}>×</button>
          </header>
          <ol>
            {rows.map(row => <li className={row.mine ? 'mine' : ''} key={row.mine ? 'me' : '-' + row.name}>
              <strong>{row.rank === 1 && rows.length > 1 ? <Icon name="crown" label="First place" /> : '#' + row.rank}</strong>
              <bdi>{!row.mine && row.name.toLowerCase() === 'you' ? 'You (friend)' : row.name}</bdi>
              <span>{unit(kind, row.solved)}<small>{row.guesses} {row.guesses === 1 ? 'guess' : 'guesses'}</small></span>
            </li>)}
          </ol>
          {rows.length > 1 && <p>Fewer guesses on solved {tower ? 'floors' : 'words'} break ties.</p>}
          <button className="btn primary" onClick={() => { dismiss(); onShare(); }}>
            <Icon name="envelope" /> Challenge a friend
          </button>
          <form onSubmit={e => {
            e.preventDefault();
            if (dailyNumber() !== daily) return dismiss();
            const person = pastedScore(value);
            const message = saveFriend(person, kind, daily, name);
            setBoard(readFriends(daily));
            setHint(message || person!.name + ' added!');
            if (!message) setValue('');
          }}>
            <input aria-label="Friend’s daily link" type="text" autoComplete="off" maxLength={5000}
              placeholder="Paste a friend’s link" value={value} onChange={e => { setValue(e.target.value); setHint(''); }} />
            <button disabled={!value.trim()}>Add</button>
          </form>
          {hint && <p role="status">{hint}</p>}
          <p>From named links on this device. One best score per nickname. Unverified. Resets daily.</p>
        </div>
      </div>, document.body,
    )}
  </>;
}
