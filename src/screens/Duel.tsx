import { useLayoutEffect, useReducer, useRef, useState } from 'react';
import { DUEL_MINUTES, INITIAL_DUEL, duelDecision, duelOpponent, duelReducer, samePlayers, type DuelState, type Players } from '../duel';
import { newSeed } from '../game';
import { Icon } from '../Icon';
import { Play } from '../Play';
import { raceChart } from '../raceChart';
import { sfx } from '../sound';
import { Confetti } from './shared';
import { RaceFinish } from './RaceFinish';
import { GotAway } from './Results';
import './duel.css';

interface DuelProps {
  onHome: () => void;
  sound: boolean;
  onToggleSound: () => void;
}

/** Both players share one device. Only the current player's game is mounted. */
export function Duel({ onHome, sound, onToggleSound }: DuelProps) {
  const [state, dispatch] = useReducer(duelReducer, INITIAL_DUEL);
  const cover = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
    cover.current?.focus({ preventScroll: true });
  }, [state.stage]);

  const turn = state.stage;
  if (turn === 'first' || turn === 'second') {
    return (
      <Play key={turn} kind="race" minutes={DUEL_MINUTES} seed={state.seed} duel noPowers
        opponent={turn === 'second' ? duelOpponent(state.players[0], state.first) : undefined}
        onDone={result => {
          dispatch({ type: 'done', turn, result });
          if (turn === 'second') sfx.finish();
        }}
        onQuit={onHome} sound={sound} onToggleSound={onToggleSound}
        coins={0} onSpend={() => false} />
    );
  }

  return (
    <main className={`screen duel-screen duel-${turn}`} ref={cover} tabIndex={-1} aria-labelledby="duel-title">
      <header className="duel-header">
        <button className="icon-btn" type="button" aria-label="Home" onClick={onHome}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 11l8-7 8 7M6 9.5V20h12V9.5" /></svg>
        </button>
        <span>Round {state.round}</span>
        <Icon name="flag-checkered" />
      </header>
      {state.stage === 'setup' ? (
        <Start series={state} onStart={players => dispatch({ type: 'start', seed: newSeed(), players })} />
      ) : state.stage === 'handoff' ? (
        <div className="duel-cover">
          <div className="duel-phone" aria-hidden="true">
            <Icon name="lock" />
            <i /><i /><i />
          </div>
          <p className="eyebrow">Turn 2 of 2</p>
          <h1 id="duel-title">Pass to <bdi>{state.players[1]}</bdi></h1>
          <p>Race the same words. The other car replays the first turn.</p>
          <button className="btn primary big" onClick={() => dispatch({ type: 'ready' })}>Start second turn</button>
          <small>Your three minutes start after the countdown.</small>
        </div>
      ) : state.stage === 'finish' ? (
        <Finish state={state} onRematch={() => dispatch({ type: 'rematch' })} />
      ) : null}
    </main>
  );
}

function SeriesScore({ players, wins }: Pick<DuelState, 'players' | 'wins'>) {
  return (
    <div className="duel-series">
      <span>Series wins</span>
      <bdi>{players[0]}</bdi><b>{wins[0]} – {wins[1]}</b><bdi>{players[1]}</bdi>
    </div>
  );
}

function Start({ series, onStart }: { series: Extract<DuelState, { stage: 'setup' }>; onStart: (names: Players) => void }) {
  const [drafts, setDrafts] = useState(series.players);
  const rematch = series.round > 1;
  const changed = rematch && !samePlayers(series.players, drafts);
  return (
    <div className="duel-cover">
      <div>
        <h1 id="duel-title">Pass &amp; play</h1>
        <p>{rematch ? 'New words. Swapped turns.' : 'Two players. One device.'}</p>
      </div>
      <div className="duel-players">
        {['First', 'Second'].map((order, i) => (
          <label key={order}>
            <Icon name="racecar" />
            {order} turn
            <input type="text" autoComplete="off" spellCheck={false} dir="auto" maxLength={12}
              enterKeyHint="done" aria-label={order + ' player nickname'} value={drafts[i]}
              placeholder={`Player ${i + 1}`}
              onChange={e => setDrafts(i === 0 ? [e.target.value, drafts[1]] : [drafts[0], e.target.value])}
              onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); }} />
          </label>
        ))}
        <b aria-hidden="true">VS</b>
      </div>
      {!rematch ? <small>Nicknames are optional and stay on this device.</small>
        : changed ? <small>New players start a fresh series.</small> : <SeriesScore players={series.players} wins={series.wins} />}
      <div className="duel-rules">
        <strong><Icon name="stopwatch" /> 3 minutes each · Same words</strong>
        <p>Solve the most five-letter words. Fewer guesses on solved words break a tie.</p>
        <p>Look away while the other player races.</p>
      </div>
      <button className="btn primary big" onClick={() => onStart(drafts)}>Start first turn</button>
      <small>No power-ups or rewards. Leaving clears the series.</small>
    </div>
  );
}

function Finish({ state, onRematch }: { state: Extract<DuelState, { stage: 'finish' }>; onRematch: () => void }) {
  const { players, first, second } = state;
  const { scores, winner, reason } = duelDecision(first, second);
  const runs = [first, second];
  return (
    <>
      {winner !== null && <Confetti />}
      <div className="duel-winner">
        <h1 id="duel-title">{winner === null ? 'Dead heat!' : <><bdi>{players[winner]}</bdi> wins!</>}</h1>
        <p>{reason}</p>
      </div>
      {state.round > 1 && <SeriesScore players={players} wins={state.wins} />}
      <div className="duel-scores">
        {runs.map((run, i) => {
          const { solved, guesses } = scores[i];
          const { fastest, pace } = raceChart(run);
          return (
            <section key={i} aria-label={players[i]} className={winner === i ? 'duel-won' : undefined}>
              {winner === i && <Icon name="crown" />}
              <h2><bdi>{players[i]}</bdi></h2>
              <strong>{solved} {solved === 1 ? 'word' : 'words'}</strong>
              <span>{guesses} {guesses === 1 ? 'guess' : 'guesses'}</span>
              {pace && <span>{pace}</span>}
              {fastest && <span>Fastest {fastest}</span>}
              {run.endedEarly && <span>Ended early</span>}
            </section>
          );
        })}
      </div>
      <RaceFinish result={first} playerLabel={players[0]} opponent={duelOpponent(players[1], second)} />
      {runs.map((run, i) => run.unfinished || run.boards.some(b => !b.solved) ? (
        <section key={i} className="duel-misses">
          <h2>Words <bdi>{players[i]}</bdi> missed</h2>
          <GotAway boards={run.boards} unfinished={run.unfinished} />
        </section>
      ) : null)}
      <div className="duel-again">
        <button className="btn primary" onClick={onRematch}>Rematch</button>
        <small>Fresh words · <bdi>{players[1]}</bdi> goes first</small>
      </div>
    </>
  );
}
