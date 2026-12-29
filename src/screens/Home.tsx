import { Friends } from './Friends';
import { HomeReview } from './Rescue';
import { reviewWord } from '../rescueReview';
import { linkError, saveFriend } from '../friends';
import { type CSSProperties, type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { dailyGoal, firstClimb, showGoals } from '../journey';
import { FirstClimb, Logo } from './FirstClimb';
export { Logo } from './FirstClimb';
import { GetAppCard } from './GetApp';
import { CloudRestoreCard } from './CloudRestore';
import { PAST_PRICE, pastCost, pastToClimb } from '../past';
import {
  type Challenge,
  DAILY_FLOORS,
  DAILY_LENGTHS,
  type DayResult,
  KINDS,
  type Kind,
  type Minutes,
  POWER_UPS,
  type Result,
  dailySeed,
  scoreOf,
  compareScores,
  streakOf,
  unit,
} from '../game';
import { nextStreakTarget } from '../badges';
import { levelOf } from '../levels';
import { type Gift, type GiftCheck } from '../gifts';
import { rivalOf } from '../rivals';
import { EVENT_TOP, claimable, currentEvent, daysLeft, themeFor, trackPos } from '../events';
import { POWER_PRICE, type StreakSaveOffer, bonusFloorFor, streakPrizeFor } from '../rewards';
import { type DailyTower, type Saved } from '../store';
import { DISTRICTS, LEVELS_PER_DISTRICT, LEVEL_COUNT, LIFE_COINS, MAX_LIVES, districtOf, livesNow, starChest, starTotal, unlimitedLives } from '../campaign';
import { mmss, unlockedLevel, useNow } from './City';
import { Avatar, KIND_INFO, dateOf, NextTowerIn, StreakSaveCard } from './shared';
import { Icon, Check } from '../Icon';
import { CoinCount } from '../CoinCount';
import { flyCoins } from '../fx';
import { ShareSheet } from './ShareSheet';
import { RaceHub, Invite, type RankingProps } from './Competition';
import { RaceFinish } from './RaceFinish';
import { opponentFor } from '../competition';
import { styleOf } from '../towerStyles';
import { sfx } from '../sound';
import { Skyline } from './Skyline';
import { HelpSheet } from './Lesson';
import './lobby.css';

export interface HomeProps extends RankingProps {
  onDuel: () => void;
  onImport: (challenge: Challenge) => void;
  saved: Saved;
  today: number;
  update: (patch: Partial<Saved>) => void;
  challenge: Challenge | null;
  onDecline: () => void;
  onStart: (kind: Kind, minutes: Minutes | null, from?: Challenge | null) => void;
  onDaily: (kind: Kind) => void;
  /** Open the past towers calendar. */
  onPast: () => void;
  onBadges: () => void;
  onCity: () => void;
  onFirstLevel: () => void;
  onRewards: () => void;
  /** A gift-a-life link this visit came from, and whether it can be collected. */
  gift: (Gift & { check: GiftCheck }) | null;
  onGift: () => void;
  onShop: () => void;
  onResumeAnytime: () => void;
  /** Start (or pick up) a Sky Climb. */
  onClimb: () => void;
  onWelcome: () => void;
  /** Credit a share (badges); returns how many badges it earned. */
  onShared: () => number;
  /** Today's tower fell on a streak: how it can still be saved. */
  streakSave?: StreakSave | null;
  tabs: ReactNode;
}

export function Home(props: HomeProps) {
  const { saved, today, update, challenge, onDecline, onStart, onDaily, onBadges } = props;
  const firstGame = firstClimb(saved, !!challenge || !!props.gift);
  const [browse, setBrowse] = useState(false);
  const intro = firstGame && !browse && saved.kind !== 'race' ? firstGame : null;
  const [recap, setRecap] = useState(false);
  const [showHow, setShowHow] = useState(false);
  const { kind, minutes } = saved;
  const race = saved.dailyRace?.day === today ? saved.dailyRace : null;
  const tower = saved.dailyTower?.day === today ? saved.dailyTower : null;
  const cityCard = <CityCard city={saved.city} held={saved.cityHeld?.level} onCity={props.onCity} first={firstGame === 'city'} />;
  const future = challenge?.daily && challenge.daily > today;
  const played = challenge?.daily === today && (challenge.kind === 'tower' ? !!tower?.done : !!race);
  const myScore = played && challenge.kind === 'tower' && tower ? scoreOf(tower)
    : played && race?.result ? scoreOf(race.result) : null;
  const comparison = myScore && challenge ? compareScores(myScore, challenge) : null;
  const canCompare = challenge && !linkError(challenge, challenge.kind, today, saved.name);
  const review = () => {
    if (challenge) update({ kind: challenge.kind });
    onDecline();
  };
  const onName = (name: string) => update({ name });
  const credit = () => { if (props.onShared()) sfx.badge(); };
  const cityFirst = firstGame === 'city' && !dailyGoal(saved.history[today - 1]);
  const giftAsCoins = livesNow(saved.city, Date.now()).lives >= MAX_LIVES;

  // Enter starts from the keyboard: the challenge, else today's tower, else a quick game.
  const startRef = useRef<() => void>(() => {});
  startRef.current = intro === 'city' ? props.onFirstLevel : () =>
    challenge
      ? played || future ? review() : onStart(challenge.kind, challenge.minutes, challenge)
      : !intro && kind === 'race' ? race ? onStart(kind, minutes) : onDaily('race')
      : !tower?.done
        ? onDaily('tower')
        : kind === 'tower' && saved.anytimeTower
          ? props.onResumeAnytime()
          : onStart(kind, minutes);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const busy = e.defaultPrevented || (e.target instanceof Element && !!e.target.closest('input,button,summary,textarea,[role=dialog],a'));
      if (e.key === 'Enter' && !e.repeat && !document.querySelector('[role=dialog]') && !busy) {
        e.preventDefault();
        startRef.current();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const soundButton = (
      <button
        className="icon-btn sound"
        onClick={() => update({ sound: !saved.sound })}
        aria-label={saved.sound ? 'Turn sound off' : 'Turn sound on'}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z" />
          {saved.sound ? <path d="M15.5 9a4 4 0 010 6M18 6.5a8 8 0 010 11" /> : <path d="M16 9.5l5 5M21 9.5l-5 5" />}
        </svg>
      </button>
  );

  const help = showHow && <HelpSheet onClose={() => setShowHow(false)}><HowToPlay /></HelpSheet>;

  if (intro) return (
    <main className="screen home welcome-screen">
      <Skyline />
      <FloatingLetters />
      {soundButton}
      <button className="icon-btn first-help" onClick={() => setShowHow(true)} aria-label="How to play" aria-haspopup="dialog">?</button>
      {help}
      <CloudRestoreCard games={saved.games} />
      <FirstClimb game={intro} held={saved.cityHeld} onPlay={intro === 'city' ? props.onFirstLevel : () => onDaily('tower')} onMore={() => setBrowse(true)} onRace={() => { update({ kind: 'race' }); setBrowse(true); }} />
    </main>
  );

  const invite = <Invite onImport={props.onImport} name={saved.name} onName={onName} onShared={credit}
    sprint={kind === 'race' ? saved.lastSprint : null} opponent={saved.lastSprintOpponent ?? undefined} />;
  const event = showGoals(saved.games) && <EventChip saved={saved} today={today} onOpen={props.onRewards} />;

  return (
    <main className={'screen home' + (challenge ? '' : ' lobby')}>
      <Skyline />
      <FloatingLetters />
      {soundButton}
      <div className="home-top">
        <button className="coin-pill" onClick={props.onShop} aria-label={`${saved.coins.toLocaleString()} coins, open the shop`}>
          <Icon name="coin" className="pill-icon" /> <b>
            <CoinCount value={saved.coins} />
          </b>
          <span className="coin-plus" aria-hidden="true">
            +
          </span>
        </button>

        <button className="level-pill" onClick={onBadges} title="Open your profile">
          <span className="sr-only">Level</span>
          <i>{levelOf(saved.xp).level}</i>
          <span>{levelOf(saved.xp).title}</span>
          <span className="sr-only">: open your profile</span>
        </button>
      </div>

      <Logo />
      {!challenge && (
        <div className="kinds main-modes" role="group" aria-label="Game">
          {KINDS.map(k => (
            <button key={k} aria-pressed={kind === k} className={'kind' + (kind === k ? ' on' : '')}
              onClick={() => update({ kind: k })}>
              <Icon name={k === 'race' ? 'racecar' : 'tower'} /> {KIND_INFO[k].title}
            </button>
          ))}
        </div>
      )}

      <GetAppCard games={saved.games} today={today} />
      <CloudRestoreCard games={saved.games} />

      {saved.welcomeGift > 0 && (
        <section className="welcome card">
          <span className="welcome-gift buddy-wave" aria-hidden="true">
            <Icon name="buddy" />
          </span>
          <div>
            <strong>Welcome back!</strong>
            <small>We missed you. Here's a little something to get climbing again.</small>
          </div>
          <button
            className="claim"
            onClick={(e) => {
              flyCoins(e.currentTarget, 12);
              props.onWelcome();
            }}
          >
            +{saved.welcomeGift} <Icon name="coin" />
          </button>
        </section>
      )}

      {props.gift && (
        <section className="welcome card gift-card">
          <span className="welcome-gift" aria-hidden="true">
            <Icon name="envelope" />
          </span>
          <div>
            <strong>{props.gift.check === 'own' ? 'This is your own gift link' : `${props.gift.name || 'A friend'} sent you a life!`}</strong>
            <small>
              {props.gift.check === 'ok'
                ? giftAsCoins
                  ? `Your lives are full, so it comes as ${LIFE_COINS} coins.`
                  : 'A free life for Tower City.'
                : props.gift.check === 'own'
                  ? 'Send it to a friend — they collect the life.'
                  : props.gift.check === 'collected'
                  ? "You've collected today's gift. Come back tomorrow for more."
                  : 'This gift has expired. Ask for a fresh one!'}
            </small>
          </div>
          <button className={props.gift.check === 'ok' ? 'claim' : 'btn link'} onClick={props.onGift}>
            {props.gift.check === 'ok' ? (
              giftAsCoins ? (
                <>
                  +{LIFE_COINS} <Icon name="coin" />
                </>
              ) : (
                <>
                  Collect <Icon name="heart" />
                </>
              )
            ) : (
              'OK'
            )}
          </button>
        </section>
      )}

      {challenge && (
        <section className="card challenge">
          <p className="eyebrow">
            <Icon name={challenge.endless ? 'skyclimb' : KIND_INFO[challenge.kind].art} /> {challenge.endless ? 'Sky Climb challenge' : "You've been challenged"}
          </p>
          <div className="vs-row">
            <span className="vs-side">
              <Avatar name={challenge.name || '?'} />
              <b>{challenge.name || 'A friend'}</b>
              <small>
                {challenge.minutes
                  ? `${unit(challenge.kind, challenge.solved)} · ${challenge.minutes} min`
                  : challenge.endless
                    ? `${unit('tower', challenge.solved)} high`
                    : `${challenge.solved}/7 floors`}
              </small>
            </span>
            <span className="vs-mark" aria-hidden="true">
              VS
            </span>
            <span className="vs-side you">
              <Avatar name={saved.name.trim() || 'You'} />
              <b>You</b>
              <small>{played ? unit(challenge.kind, myScore?.solved ?? race?.solved ?? 0) : 'Your move'}</small>
            </span>
          </div>
          <p className="vs-line">
            {future ? 'This daily opens on ' + dateOf(challenge.daily!).toLocaleDateString() :
              played ? comparison === null ? 'Daily already played' :
                comparison === 0 ? 'Dead heat!' : comparison > 0 ? 'You win!' : (challenge.name || 'Your friend') + ' wins!' :
              challenge.daily === today ? 'Your one daily attempt · same words for both of you' :
              challenge.daily ? 'Past daily · play for practice' :
              challenge.minutes ? 'Same words, same clock.' : challenge.endless ? 'Same floors, no top.' : 'Same words, no clock.'}
          </p>
          {played && myScore && myScore.solved === challenge.solved && (
            <p>Guesses · you {myScore.guesses} · {challenge.name || 'Friend'} {challenge.guesses}</p>
          )}
          {played && challenge.kind === 'race' && race?.result && (
            <RaceFinish result={race.result} opponent={opponentFor(saved, challenge.seed, 3, challenge)} />
          )}
          {(() => {
            const r = rivalOf(saved.rivals, challenge.name);
            return r ? (
              <p className="rival-line">
                Your record vs {r.name}: <b>{r.wins}–{r.losses}</b>
                {r.wins > r.losses ? (
                  <>
                    {' '}
                    <Icon name="crown" label="You lead" />
                  </>
                ) : r.wins < r.losses ? (
                  ' · time for revenge'
                ) : (
                  ''
                )}
              </p>
            ) : null;
          })()}
          {canCompare && played && myScore && (
            <button className="btn secondary" onClick={() => {
              saveFriend(challenge, challenge.kind, today, saved.name);
              review();
            }}>Add to today’s friends</button>
          )}
          {canCompare && !played && <p className="friend-note">Accept to include this score on your friends board today.</p>}
          {played || future ? (
            <button className="btn primary" onClick={review}>{future ? 'Play today’s game' : 'Back to my results'}</button>
          ) : (
            <>
              <button className="btn primary" onClick={() => onStart(challenge.kind, challenge.minutes, challenge)}>
                Accept the challenge
              </button>
              <button className="btn link" onClick={onDecline}>Not now</button>
            </>
          )}
        </section>
      )}

      {!challenge && tower?.done && race && (
        <div className="all-done">
          <Icon name="trophy" />
          <span><b>Both dailies done!</b><small>Next pair in <NextTowerIn /></small></span>
          {props.dailyPair && (
            <button className="recap-link" onClick={() => setRecap(true)}>Share both</button>
          )}
          {recap && props.dailyPair && <ShareSheet startPaired dailyPair={props.dailyPair}
            result={props.dailyPair[kind]} name={saved.name} onName={onName} onShared={credit}
            opponent={kind === 'race' ? props.dailyPair.opponent : undefined}
            field={kind === 'race' ? props.dailyPair.field : undefined}
            towerStyle={kind === 'tower' ? props.dailyPair.towerStyle : undefined}
            streak={kind === 'tower' ? props.dailyPair.streak : 0} onClose={() => setRecap(false)} />}
        </div>
      )}

      {!challenge && (kind === 'race' ? (
        <RaceHub dailyPair={props.dailyPair} onDuel={props.onDuel} saved={saved} today={today} onDaily={() => onDaily('race')} onShared={credit} onName={onName}
          onStart={(m, c) => onStart('race', m, c)} onMinutes={minutes => update({ minutes })}
          standing={props.standing} onRank={props.onRank} invite={invite}>
          {saved.anytimeTower && (
            <button className="btn secondary" onClick={props.onResumeAnytime}>
              <Icon name="flag" /> Continue tower · floor {scoreOf(saved.anytimeTower).solved + 1}
            </button>
          )}
          {event}
        </RaceHub>
      ) : (
        <div className="game-lanes">
          <div className="daily-lane">
            {saved.anytimeTower && (
              <button className="btn secondary resume-held" onClick={props.onResumeAnytime}>
                <Icon name="flag" />
                <span>
                  Continue tower · floor {scoreOf(saved.anytimeTower).solved + 1}
                  {saved.anytimeTower.challenge && <small> vs {saved.anytimeTower.challenge.name || 'a friend'}</small>}
                </span>
              </button>
            )}
            {cityFirst && cityCard}
            <DailyTowerCard
              today={today}
              tower={tower}
              history={saved.history}
              onPlay={() => onDaily('tower')}
              shields={saved.shields}
              share={{ dailyPair: props.dailyPair, name: saved.name, onName, towerStyle: saved.towerStyle, onShared: props.onShared }}
              streakSave={props.streakSave}
              past={{ left: pastToClimb(today, saved.history, saved.past).length, free: pastCost(saved.pastFree, today) === 0, resume: saved.pastTower?.day, onOpen: props.onPast }}
            />
            {tower?.done && (
              <HomeReview key={today} today={today} rescue={saved.rescue} reviews={saved.rescueReviews}
                onReview={(word, remembered) => update({
                  rescueReviews: reviewWord(saved.rescueReviews, word, remembered, today),
                })} />
            )}
          </div>
          <div className="more-lane">
            {!cityFirst && cityCard}

            <ClimbCard saved={saved} onClimb={props.onClimb} />
            <button className={'btn ' + (saved.anytimeTower ? 'link' : 'secondary big')} onClick={() => onStart('tower', null)}>
              {saved.anytimeTower ? 'Start a new tower instead' : 'Start an anytime tower'}
            </button>
            {invite}
            {event}
          </div>
        </div>
      ))}

      {firstGame && <button className="first-more" onClick={() => { update({ kind: 'tower' }); setBrowse(false); }}>Back to first climb</button>}
      <p className="stats">
        <button className="how-toggle" onClick={() => setShowHow(true)} aria-haspopup="dialog">How to play</button>
      </p>

      {help}
      {props.tabs}
    </main>
  );
}

export const FLOATERS = [...'WORDRACETOWER'].map((letter, i) => ({
  letter,
  left: `${(i * 37) % 92}%`,
  duration: `${22 + ((i * 7) % 16)}s`,
  delay: `${-((i * 11) % 30)}s`,
  r: `${((i % 2) * 2 - 1) * (20 + ((i * 13) % 40))}deg`,
}));

/** Letter tiles drifting up behind the home screen. */
export function FloatingLetters() {
  return (
    <div className="home-bg" aria-hidden="true">
      {FLOATERS.map((f, i) => (
        <i key={i} style={{ left: f.left, animationDuration: f.duration, animationDelay: f.delay, '--r': f.r } as CSSProperties}>
          {f.letter}
        </i>
      ))}
    </div>
  );
}

export function HowToPlay() {
  return (
    <section className="card how">
      <ul>
        <li>
          <i className="tile hit">A</i> Right letter, right spot
        </li>
        <li>
          <i className="tile near">B</i> Right letter, wrong spot
        </li>
        <li>
          <i className="tile miss">C</i> Absent or an extra copy
        </li>
      </ul>
      <p className="muted">
        Guess a word in six tries, or seven for longer words of nine letters or more. Each tile gives you a clue. Tap a typed letter or use the arrow keys to replace it before you press GO. With an empty row, tap a previous guess to edit it or press the up arrow to reuse your last guess.
      </p>
      <p className="muted">
        <b>Daily Tower</b> goes from 3 to 9 letters with no clock. One miss ends your climb. Reach the top each day to build a streak.
        The calendar gives you one free catch-up a day. Catch-ups fill in your month and leave your streak alone.
      </p>
      <p className="muted">
        <b>Race</b> through five-letter words in 3 or 5 minutes. Skip if you’re stuck. The daily race lasts 3 minutes.
        Use Share after both games for one daily picture.
        Add named daily challenge links to Friends to compare scores on this device.
      </p>
      <p className="muted">
        <b>Pass &amp; play</b> gives you and a friend three minutes each on one device. Play the same words without power-ups.
        Most solves wins and fewer guesses break ties. This leaves your profile and daily rounds untouched.
      </p>
      <p className="muted">
        <b>Word Rescue</b> lets you unscramble up to three missed words at a time. Look below your results or open your Word Book under Profile.
      </p>
      <p className="muted">
        <b>Anytime towers</b> have fresh words and unlimited tries at a new climb. Share your result to challenge a friend.
        <b> Sky Climb</b> has no top. Power-ups refill every 7 floors.
      </p>
      <p className="muted">
        <b>Tower City</b> has 500 levels. Earn up to three stars per level. Win in a row to sweep letters off the keyboard on every floor.
      </p>
      <ul className="how-powers">
        {POWER_UPS.map((p) => (
          <li key={p.id}>
            <Icon name={p.art} /> <b>{p.name}</b> — {p.help.toLowerCase()}
          </li>
        ))}
      </ul>
      <p className="muted">One of each power-up per game. Used one? Buy it back once for <Icon name="coin" />
        {POWER_PRICE}.</p>
      <p className="muted">
        <b>Combos</b> pay extra coins for solving words back to back. A first-guess solve always drops a chest.
        Spin the wheel once a day for prizes.
      </p>
      <p className="muted">
        <b>Daily gems</b> pay 25 coins for solving three different words in three guesses or fewer each.
        Use no power-ups on those words and finish your rounds. Progress carries across modes until midnight.
      </p>
      <p className="muted">
        <b>Daily Rally</b> awards stamps for finishing a round, playing both modes and finishing three rounds.
        Seven stamps unlock a tower style. Collect your coins in Rewards.
      </p>
      <p className="muted">
        <b>Daily missions</b> give you three more goals. Claim each for coins and clear all three for a bonus.
      </p>
    </section>
  );
}

export interface DailyTowerCardProps {
  today: number;
  tower: DailyTower | null;
  history: Record<number, DayResult>;
  onPlay: () => void;
  shields: number;
  /** Lets a finished climb be shared from here, hours later. */
  share?: { dailyPair?: RankingProps['dailyPair']; name: string; onName: (name: string) => void; towerStyle: string; onShared: () => number };
  streakSave?: StreakSave | null;
  /** Past towers still to top (shown once today's climb is done), and a catch-up left part-way. */
  past?: { left: number; free: boolean; resume?: number; onOpen: () => void };
}

export interface StreakSave {
  offer: StreakSaveOffer;
  lost: number;
  onSave: () => Promise<boolean>;
}

/** Brag about today's finished climb, any time before the next one. */
function ShareDaily({ dailyPair, today, tower, streak, name, onName, towerStyle, onShared }: { today: number; tower: DailyTower; streak: number } & NonNullable<DailyTowerCardProps['share']>) {
  const [sharing, setSharing] = useState(false);
  const result: Result = useMemo(() => ({
    kind: 'tower', seed: dailySeed('tower', today), minutes: null, boards: tower.boards, powers: tower.powers, daily: today,
  }), [today, tower]);
  return (
    <>
      <button className="btn secondary share-daily" onClick={() => setSharing(true)}>
        <Icon name="envelope" /> Share today's tower
      </button>
      <Friends result={result} name={name} onShare={() => setSharing(true)} />
      {sharing && <ShareSheet dailyPair={dailyPair} result={result} name={name} onName={onName} streak={streak} towerStyle={styleOf(towerStyle)}
        onShared={() => { if (onShared() > 0) sfx.badge(); }} onClose={() => setSharing(false)} />}
    </>
  );
}

/** Tower City on Home: your level, your stars, and how far to the next district. */
function CityCard({ city, onCity, first, held }: { held?: number; city: Saved['city']; onCity: () => void; first: boolean }) {
  const { stars } = city;
  const streak = city.streak ?? 0;
  const now = useNow();
  const { lives, nextAt } = livesNow(city, now);
  const canPlay = !!held || lives > 0 || unlimitedLives(city, now);
  const chestReady = starChest(starTotal(stars), city.chests ?? 0).ready > 0;
  const level = unlockedLevel(stars);
  const d = districtOf(level);
  const into = (level - 1) % LEVELS_PER_DISTRICT;
  const left = LEVELS_PER_DISTRICT - into;
  const next = DISTRICTS[(Math.floor((level - 1) / LEVELS_PER_DISTRICT) + 1) % DISTRICTS.length];
  const last = level + left > LEVEL_COUNT;
  return (
    <button className={`city-card${first ? ' first' : ''}`} onClick={onCity}>
      {first && (
        <span className="start-here" aria-hidden="true">
          {held ? 'Saved' : 'Start here'}
        </span>
      )}
      <span className="city-skyline" aria-hidden="true" style={{ '--a': d.sky[0], '--b': d.sky[1] } as CSSProperties}>
        <Icon name={d.landmark} />
        {chestReady && <Icon name="chest-star" className="skyline-chest" />}
      </span>
      <span className="daily-text">
        <strong>
          Tower City{chestReady && <span className="sr-only">, star chest full</span>}
        </strong>
        <small>
          {held ? `Resume level ${held}` : `Level ${level}`} · <Icon name="star" /> {Object.values(stars).reduce((a, b) => a + b, 0)}
          {streak > 0 && (
            <span role="img" aria-label={`, hot streak ${streak}`}>
              {' '}
              · <Icon name="flame" /> {streak}
            </span>
          )}
        </small>
        {!last && (
          <span className="district-progress">
            <span className="district-bar" aria-hidden="true">
              <i style={{ transform: `scaleX(${into / LEVELS_PER_DISTRICT})` }} />
            </span>
            <small>
              {left} to {next.name}
            </small>
          </span>
        )}
      </span>
      {canPlay ? (
        <span className="spin-go">PLAY</span>
      ) : (
        // Out of lives: when the next one arrives.
        <span className="lives-wait">
          <Icon name="heart" />
          <span className="sr-only">Out of lives, next in </span>
          {mmss(nextAt - now)}
        </span>
      )}
    </button>
  );
}
/** Today's climb, the streak, and the last week at a glance. */
export function DailyTowerCard({ today, tower, history, onPlay, shields, share, streakSave, past }: DailyTowerCardProps) {
  const floors = tower ? scoreOf(tower).solved : 0;
  const top = tower?.done && floors >= DAILY_FLOORS;
  const fell = tower?.done && !top;
  const streak = streakOf(history, today);
  const palette = styleOf(share?.towerStyle);
  const target = !tower?.done && dailyGoal(history[today - 1]);
  const powersLeft = POWER_UPS.filter((p) => !tower?.powers.includes(p.id));
  const status = top
    ? 'You reached the top!'
    : fell
      ? `Fell on floor ${floors + 1} of ${DAILY_FLOORS}`
      : tower && (floors > 0 || tower.guesses.length > 0)
        ? `Floor ${floors + 1} of ${DAILY_FLOORS} · ${DAILY_LENGTHS[floors]} letters`
        : `${DAILY_FLOORS} floors · 3–${DAILY_LENGTHS[DAILY_FLOORS - 1]} letters · bonus\u00a0floor\u00a0${bonusFloorFor(today) + 1}`;

  return (
    <section className={`daily-tower${tower?.done ? ' done' : ''}`} aria-labelledby="daily-tower-title">
      <header>
        <div>
          <p className="eyebrow">Daily #{today}</p>
          <h2 id="daily-tower-title">Daily tower</h2>
        </div>
        {(streak > 0 || shields > 0) && (
          <span className="streak-chip" role="img" aria-label={`${streak}-day streak, ${shields} shields held`}>
            {streak > 0 && (
              <>
                <Icon name="flame" /> {streak}
              </>
            )}
            {shields > 0 && (
              <small>
                {' '}
                <Icon name="shield" />
                {shields > 1 ? `×${shields}` : ''}
              </small>
            )}
          </span>
        )}
      </header>

      <div className="climb" aria-hidden="true">
        {DAILY_LENGTHS.map((n, i) => (
          <i
            key={n}
            className={`${i < floors ? 'built' : fell && i === floors ? 'fell' : !tower?.done && i === floors ? 'now' : ''}${
              i === bonusFloorFor(today) ? ' star' : ''
            }`}
            style={{ '--w': n, '--brick': palette.bricks[i % palette.bricks.length], '--lip': palette.lips[i % palette.lips.length] } as CSSProperties}
          >
            {i < floors ? <Check /> : i === floors && !tower?.done ? <Icon name="buddy" /> : i + 1}
          </i>
        ))}
      </div>
      <p className="daily-status">
        {top && <Icon name="trophy" />} {status}
      </p>

      {!tower?.done ? (
        <>
          <div className="start-wrap">
            <button className="btn primary big" onClick={onPlay}>
              {tower && (floors > 0 || tower.guesses.length > 0) ? 'Keep climbing' : 'Start climbing'}
            </button>
          </div>
          <p className="powers-left" aria-label={`${powersLeft.length} power-ups left`}>
            {POWER_UPS.map((p) => (
              <Icon key={p.id} name={p.art} className={powersLeft.includes(p) ? '' : 'used'} />
            ))}
            <small>{powersLeft.length === 3 ? '3 power-ups for the climb' : `${powersLeft.length} power-ups left`}</small>
          </p>
        </>
      ) : (
        <>
          {streakSave && <StreakSaveCard {...streakSave} note="A shield covers today's fall. Until midnight." />}
          {share && <ShareDaily today={today} tower={tower} streak={streak} {...share} />}
          <p className="come-back">
            Next tower in <NextTowerIn />
          </p>
          {past && (past.left > 0 || past.resume) ? (
            <button className="past-btn" onClick={past.onOpen} aria-haspopup="dialog">
              <Icon name="calendar" className="past-btn-art" />
              <span>
                <b>{past.resume ? 'Keep climbing a past tower' : 'Past towers'}</b>
                <small>
                  {past.resume
                    ? `Daily #${past.resume} · ${dateOf(past.resume).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })}`
                    : `${past.left} to climb · ${past.free ? 'one free today' : `${PAST_PRICE} coins each`}`}
                </small>
              </span>
              <svg className="chev" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M9 5l7 7-7 7" />
              </svg>
            </button>
          ) : null}
        </>
      )}

      {target ? (
        <p className="streak-target daily-goal">
          <Icon name="flag" /> {floors >= target
            ? <b>You beat yesterday’s climb!</b>
            : <>Beat yesterday · clear <b>floor {target}</b></>}
        </p>
      ) : streak > 0 && !tower?.done ? (
        <p className="at-risk">
          <Icon name="flame" /> {streak}-day streak on the line · <NextTowerIn /> left
        </p>
      ) : (
        <StreakTarget today={today} history={history} />
      )}
      <Week today={today} history={history} />
    </section>
  );
}

/** The next streak milestone, and the date you'd reach it. */
export function StreakTarget({ today, history }: { today: number; history: Record<number, DayResult> }) {
  const streak = streakOf(history, today);
  const doneToday = !!history[today]?.top;
  if (history[today] && !doneToday) return null;
  const { target, day } = nextStreakTarget(streak, today, doneToday);
  const prize = streakPrizeFor(target);
  const date = dateOf(day).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
  return (
    <p className="streak-target">
      <Icon name="medal" /> Hit a <b>{target}-day streak</b> by {date}
      {prize && (
        <span className="streak-target-prize" role="img" aria-label={`, prize ${prize.coins} coins${prize.shields ? ' and a shield' : ''}`}>
          <Icon name="coin" />
          {prize.coins}
          {prize.shields > 0 && <Icon name="shield" />}
        </span>
      )}
    </p>
  );
}

export function Week({ today, history }: { today: number; history: Record<number, DayResult> }) {
  const days = Array.from({ length: 7 }, (_, i) => today - 6 + i).filter((d) => d >= 1);
  return (
    <ol className="week" aria-label="Last 7 days">
      {days.map((d) => {
        const r = history[d];
        const label = dateOf(d).toLocaleDateString(undefined, { weekday: 'narrow' });
        return (
          <li
            key={d}
            className={`${r?.top ? 'top' : r?.shielded ? 'shielded' : r ? 'fell' : ''}${d === today ? ' today' : ''}`}
            aria-label={`${dateOf(d).toLocaleDateString(undefined, { weekday: 'long' })}: ${r ? (r.top ? 'reached the top' : r.shielded ? 'kept by a shield' : `${r.floors} floors`) : 'not played'}`}
          >
            <span>{label}</span>
            <b>{r?.top ? <Check /> : r?.shielded ? <Icon name="shield" /> : r ? r.floors : '·'}</b>
          </li>
        );
      })}
    </ol>
  );
}

/** This week's event at a glance; opens the full track on Rewards. */
function EventChip({ saved, today, onOpen }: { saved: Saved; today: number; onOpen: () => void }) {
  const ev = currentEvent(saved.event, today);
  const theme = themeFor(ev.week);
  const ready = claimable(ev).length;
  const left = daysLeft(today);
  return (
    <button className={`event-chip${ready ? ' ready' : ''}`} data-event={theme.id} onClick={onOpen}>
      <Icon name={theme.art} className="event-chip-icon" />
      <span className="event-chip-text">
        <strong>{theme.name}</strong>
        <small>
          {ready ? `${ready === 1 ? 'A prize is' : `${ready} prizes are`} waiting` : `${ev.points}/${EVENT_TOP} pts`} · {left === 1 ? 'last day' : `${left} days left`}
        </small>
      </span>
      <i style={{ width: `${trackPos(ev.points) * 100}%` }} aria-hidden="true" />
    </button>
  );
}

/** Sky Climb: the tower with no top, for when one climb isn't enough. */
function ClimbCard({ saved, onClimb }: { saved: Saved; onClimb: () => void }) {
  const best = saved.best.climb?.solved ?? 0;
  const left = saved.climb ? saved.climb.boards.filter((b) => b.solved).length : 0;
  return (
    <button className="daily climb" onClick={onClimb}>
      <span className="daily-icon" aria-hidden="true">
        <Icon name="skyclimb" />
      </span>
      <span className="daily-text">
        <strong>Sky Climb</strong>
        <small>
          {saved.climb
            ? `Saved at floor ${left + 1}${saved.climb.challenge ? ` vs ${saved.climb.challenge.name || 'a friend'}` : ' · keep climbing'}`
            : best
              ? 'Endless floors · beat your best'
              : 'Endless floors. How high can you go?'}
        </small>
      </span>
      {best > 0 && !saved.climb && (
        <span className="climb-best" role="img" aria-label={`Your best: ${unit('tower', best)}`}>
          <Icon name="trophy" />
          {best}
        </span>
      )}
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M9 6l6 6-6 6" />
      </svg>
    </button>
  );
}
