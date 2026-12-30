import { Friends } from './Friends';
import { type ReactNode, useState } from 'react';
import { type Challenge, type Result, type Minutes, DAILY_RACE_MINUTES, MODES, dailySeed, scoreOf, unit, decodeChallenge } from '../game';
import { type Saved, bestKey } from '../store';
import { type RaceOpponent, racePace } from '../racePace';
import { type Standing, AlreadyPosted, competitionEnabled, matchRace, postDaily, eligibleSprint } from '../competition';
import { Icon } from '../Icon';
import type { DailyPair } from '../sharing';
import { ShareSheet } from './ShareSheet';
import { countdownText } from '../raceChart';
import { RaceFinish } from './RaceFinish';
import { NextTowerIn } from './shared';
import './competition.css';

export interface RankingProps {
  dailyPair?: DailyPair;
  standing?: Standing;
  onRank: (day: number, result: Standing) => void;
}

/** An explicit tap publishes a minimal record. Opening a result does no network work. */
export function DailyBoard({ result, opponent, standing, onRank }: RankingProps & { result: Result; opponent?: RaceOpponent }) {
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState('');
  if (!competitionEnabled || result.endedEarly || !result.daily) return null;
  async function post() {
    setPosting(true);
    setError('');
    try {
      onRank(result.daily!, await postDaily(result));
    } catch (e) {
      setError(e instanceof AlreadyPosted ? 'A different score was already posted on this device today.' :
        'Standings unavailable. Your result is still here.');
    } finally {
      setPosting(false);
    }
  }
  return (
    <div className="race-post">
      <button className="compare-button" disabled={posting} onClick={post}>
        <Icon name="podium" /> {posting ? 'Checking scores…' : standing ? 'Refresh standings' : 'Post & compare'}
      </button>
      <small role="status">{error ? error :
        standing ? standing.field.total === 1 ? 'You’re first to post. Check back for rivals.' :
          opponent?.source === 'friend' ? 'Daily rank includes posted runs. The graph shows your friend.' :
            'Compared with the best other posted run. Fewer guesses break ties.' :
        'Post your score and times with a random device ID. No name or words. For fun, unverified.'}</small>
    </div>
  );
}

interface GridProps extends RankingProps {
  invite: ReactNode;
  children?: ReactNode;
  onDuel: () => void;
  saved: Saved;
  today: number;
  onDaily: () => void;
  onStart: (minutes: Minutes, challenge?: Challenge) => void;
  onMinutes: (minutes: Minutes) => void;
  onShared: () => void;
  onName: (name: string) => void;
}

export function RaceHub({ invite, children, dailyPair, onDuel, saved, today, onDaily, onStart, onMinutes, standing, onRank, onShared, onName }: GridProps) {
  const [share, setShare] = useState<boolean | RaceOpponent>(false);
  const race = saved.dailyRace?.day === today ? saved.dailyRace : null;
  const result = race?.result;
  const opponent = race?.opponent?.source === 'friend' ? race.opponent : standing?.opponent ?? race?.opponent;
  const held = saved.dailyRaceHeld?.day === today ? saved.dailyRaceHeld : null;
  const pace = racePace(DAILY_RACE_MINUTES, dailySeed('race', today));
  const { minutes } = saved;
  return (
    <div className="game-lanes">
      <div className="daily-lane">
        <section className="race-hub" aria-label="Daily race">
          <header>
            <div>
              <p className="eyebrow">Daily #{today}</p>
              <h2>{race ? unit('race', race.solved) : 'Daily race'}</h2>
            </div>
            <span className="hub-timer"><Icon name="stopwatch" /> 3 min</span>
          </header>
          {!race ? (
            <>
              <div className="race-road" aria-hidden="true">
                <Icon name="racer" className="road-car" />
                <Icon name="flag-checkered" className="road-flag" />
              </div>
              <p>Solve five-letter words. Stuck? Skip.</p>
              <button className="btn primary big" onClick={onDaily}>{held ? 'Resume daily race' : 'Start daily race'}</button>
              <small>{held ? unit('race', scoreOf(held).solved) + ' solved · ' + countdownText(DAILY_RACE_MINUTES * 60_000 - (held.elapsedMs ?? 0)) + ' left' : 'One run · Pace car aims for ' + unit('race', pace.solved)}</small>
            </>
          ) : (
            <>
              {result && (
                <>
                  <RaceFinish result={result} opponent={opponent} field={standing?.field} />
                  <DailyBoard result={result} opponent={opponent} standing={standing} onRank={onRank} />
                  <button className="btn secondary" onClick={() => setShare(true)}>Share today’s race</button>
                  <Friends result={result} name={saved.name} onShare={rival => setShare(rival ?? true)} />
                  {share && <ShareSheet dailyPair={dailyPair} result={result} name={saved.name} onName={onName} opponent={typeof share === 'object' ? share : opponent}
                    field={standing?.field} onShared={onShared} onClose={() => setShare(false)} />}
                </>
              )}
              <small>Next daily race in <NextTowerIn /></small>
            </>
          )}
        </section>
        <button className="launch-duel" onClick={onDuel}>
          <Icon name="swords" />
          <span>Pass &amp; play<small>2 players · 1 device · 3 min each</small></span>
          <i aria-hidden="true">›</i>
        </button>
      </div>
      <div className="more-lane">
        <section className="play-panel quick-race" aria-label="Quick race">
          <h2 className="section-title">Quick race</h2>
          <div className="modes" role="radiogroup" aria-label="Length">
            {MODES.map(m => {
              const best = saved.best[bestKey('race', m)];
              return (
                <button key={m} role="radio" aria-checked={minutes === m}
                  className={'mode' + (minutes === m ? ' on' : '')} onClick={() => onMinutes(m)}>
                  <strong>{m} min</strong>
                  <small>{best ? 'Best ' + best.solved : m === 3 ? 'Sprint' : 'Marathon'}</small>
                </button>
              );
            })}
          </div>
          <button className="btn secondary big" onClick={() => onStart(minutes)} aria-label={'Start ' + minutes + '-min race'}>
            Start <span>{minutes} min</span>
          </button>
        </section>
        {invite}
        {competitionEnabled && <QuickMatch result={saved.lastSprint} onStart={c => onStart(3, c)} />}
        {children}
      </div>
    </div>
  );
}

export function QuickMatch({ result, onStart }: { result: Result | null; onStart: (c: Challenge) => void }) {
  const [status, setStatus] = useState<'idle' | 'busy' | 'error' | 'empty' | 'found'>('idle');
  const [posted, setPosted] = useState(false);
  const [match, setMatch] = useState<Challenge | null>(null);
  const canPost = result && eligibleSprint(result);
  async function find(post?: Result) {
    setStatus('busy');
    try {
      const next = await matchRace(post);
      if (post) setPosted(true);
      setMatch(next);
      setStatus(next ? 'found' : 'empty');
    } catch {
      setStatus('error');
    }
  }
  return (
    <section className="challenge-hub quick-match" aria-label="Random opponent">
      <h2><Icon name="podium" /> Random opponent</h2>
      <p>Chase a recorded sprint on the same words. Fewer guesses break ties.</p>
      <div role="status">
        {posted && <p>Your sprint is in the pool for 7 days.</p>}
        {status === 'empty' && <p>No other runs yet. Play a quick race or invite a friend.</p>}
        {status === 'error' && <p>Can’t reach the pool. Try again later.</p>}
        {status === 'found' && match && <p className="rival-pick"><Icon name="racecar" /> Rival · {unit('race', match.solved)} · {match.guesses} {match.guesses === 1 ? 'guess' : 'guesses'}</p>}
      </div>
      {status === 'found' && match && <button className="btn primary" onClick={() => onStart(match)}>Race rival · 3 min</button>}
      <button className={match ? 'compare-button' : 'btn secondary'} disabled={status === 'busy'} onClick={() => find()}>
        {status === 'busy' ? 'Finding a run…' : match ? 'Find another' : 'Find opponent'}
      </button>
      {canPost && !posted && <button className="compare-button" disabled={status === 'busy'} onClick={() => find(result)}>
        Post my sprint · {unit('race', scoreOf(result).solved)}
      </button>}
      <small>Matching uses a random device ID. {canPost && 'Posting adds your sprint score, puzzle ID and times. '}No name or words.</small>
    </section>
  );
}

export function Invite({ onImport, sprint, opponent, name, onName, onShared }: {
  opponent?: RaceOpponent;
  onImport: (c: Challenge) => void; sprint?: Result | null;
  name: string; onName: (name: string) => void; onShared: () => void;
}) {
  const [value, setValue] = useState('');
  const [error, setError] = useState(false);
  const [share, setShare] = useState(false);
  return (
    <details className="challenge-hub invite">
      <summary><Icon name="envelope" /> Play a friend</summary>
      <p>Finish a tower or race, then use Share to send the same words to a friend. Open their link or paste it here.</p>
      {sprint && <button className="btn secondary" onClick={() => setShare(true)}>Send my last sprint</button>}
      {sprint && share && <ShareSheet result={sprint} opponent={opponent} name={name} onName={onName}
        onShared={onShared} onClose={() => setShare(false)} />}
      <form onSubmit={event => {
        event.preventDefault();
        const hash = value.trim().split('#').pop() ?? '';
        const c = decodeChallenge(hash);
        if (c) onImport(c);
        else setError(true);
      }}>
        <input type="text" aria-label="Challenge link" placeholder="Paste challenge link" autoComplete="off"
          maxLength={5000} value={value} onChange={e => { setValue(e.target.value); setError(false); }} />
        <button className="claim" disabled={!value.trim()}>Open</button>
      </form>
      {error && <small role="alert">Check the link and paste the whole invitation URL.</small>}
    </details>
  );
}
