import { type CSSProperties, type ReactNode, memo, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  BOSS_BONUS,
  HEAD_START_PRICE,
  HEAD_START_SWEEP,
  DISTRICTS,
  LEVELS_PER_DISTRICT,
  LEVEL_COUNT,
  LIFE_PRICE,
  MAX_LIVES,
  TWISTS,
  STAR_CHEST,
  UNLIMITED_PRICE,
  districtOf,
  levelFor,
  livesNow,
  starChest,
  starChestPrize,
  starTotal,
  unlimitedLives,
} from '../campaign';
import { dailyNumber } from '../game';
import { GIFT_SEND_COINS } from '../gifts';
import { type Saved } from '../store';
import { useFocusTrap } from '../useFocusTrap';
import { Check, Icon, PlayMark } from '../Icon';
import { styleOf } from '../towerStyles';
import { type ArtName } from '../art';
import { Avatar, HotFlames, hotStreakText } from './shared';
import { sfx } from '../sound';
import { guessesForStars, starsToChest, suggestedReplay, unlockedLevel } from '../cityRoute';
import './cityRoute.css';

export { unlockedLevel };

/** A countdown as m:ss. */
export const mmss = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/** Lives with a live countdown to the next one. */
export function LivesPill({ saved, now }: { saved: Saved; now: number }) {
  const { lives, nextAt } = livesNow(saved.city, now);
  if (unlimitedLives(saved.city, now)) {
    const left = (saved.city.unlimitedUntil ?? 0) - now;
    return (
      <span className="lives-pill unlimited" aria-label={`Unlimited lives for ${mmss(left)}`}>
        <Icon name="heart" /> <b aria-hidden="true">∞</b>
        <small>{mmss(left)}</small>
      </span>
    );
  }
  return (
    <span className="lives-pill" aria-label={`${lives} of ${MAX_LIVES} lives${nextAt ? `, next in ${mmss(nextAt - now)}` : ''}`}>
      <Icon name="heart" /> <b>{lives}</b>
      {nextAt ? <small>{mmss(nextAt - now)}</small> : <small>full</small>}
    </span>
  );
}

/** Scenery beside the path: every other level gets a prop, mostly from its district. */
function propFor(n: number): { art: ArtName; dist: number; size: number } | null {
  if (n % 2 !== 0) return null;
  const k = n / 2;
  const d = districtOf(n);
  const options: readonly ArtName[] = ('props' in d && d.props) || [d.art, 'tree', 'cloud', d.art, 'pine'];
  const art = options[k % options.length];
  return {
    art,
    dist: 6.8 + ((k * 7) % 4) * 0.45,
    size: art === 'cloud' ? 4 : 3.2 + ((k * 5) % 3) * 0.3,
  };
}

/** Where a level's node sits across the path (rem from the middle). */
const pathX = (n: number) => Math.sin(n * 0.8) * 5.5;

/** The you-are-here pin's offset from where it stood beside the level below, to hop up from. */
function hopFrom(n: number) {
  // The pin sits on whichever side of its node has more room.
  const pin = (k: number) => pathX(k) + (pathX(k) > 0 ? -3.75 : 3.75);
  return { '--fx': `${pin(n - 1) - pin(n)}rem`, '--fy': '6.6rem' };
}

/** Re-render every second, for countdowns. */
export function useNow() {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  return now;
}

interface CityProps {
  saved: Saved;
  /** Open this level's sheet straight away (a retry with no lives left lands here). */
  openLevel?: number;
  /** A climb already paid for. Resuming costs nothing, even with no lives left. */
  held?: number;
  /** An hour of unlimited lives for coins. */
  onBuyUnlimited: () => void;
  /** Open the next full star chest; returns what was inside, or null. */
  onStarChest: () => ChestPrize | null;
  /** Start level n, with a head start bought on its sheet or not. */
  onPlay: (n: number, boost: boolean) => void;
  /** The map has shown this level unlocking. */
  onShown: (n: number) => void;
  onBuyLives: () => void;
  onAdLife?: () => void;
  /** Out of lives: Sky Climb needs none. */
  onClimb?: () => void;
  /** Share a gift-a-life link; resolves to how it went. */
  onGift: () => Promise<'shared' | 'copied' | 'cancelled' | 'failed'>;
  tabs: ReactNode;
}

/** A hex color at some opacity, for washes of a district's sky. */
const tint = (hex: string, alpha: number) => {
  const v = parseInt(hex.slice(1), 16);
  return `rgba(${v >> 16}, ${(v >> 8) & 255}, ${v & 255}, ${alpha})`;
};

/** Tower City: the level map, climbing upward, district by district. */
export function City({ saved, openLevel, held, onPlay, onShown, onBuyLives, onBuyUnlimited, onStarChest, onAdLife, onClimb, onGift, tabs }: CityProps) {
  const now = useNow();
  const unlocked = unlockedLevel(saved.city.stars);
  const totalStars = starTotal(saved.city.stars);
  const opened = saved.city.chests ?? 0;
  const missing = starsToChest(totalStars, opened);
  const replay = useMemo(() => suggestedReplay(saved.city.stars, missing), [saved.city.stars, missing]);
  const complete = !!saved.city.stars[unlocked];
  const primary = held ?? (complete && replay ? replay : unlocked);
  // A newly unlocked level: you hop up from the level you cleared and its lock pops off.
  // Decided once, so the animation plays through after it's marked as shown.
  const [fresh] = useState(() => unlocked > 1 && unlocked > (saved.city.shown ?? unlocked) && !!saved.city.stars[unlocked - 1]);
  // A level asked for on arrival opens its sheet: straight away, or once the unlock has played.
  const [open, setOpen] = useState<number | null>(fresh ? null : (openLevel ?? null));
  // If the player taps first, never cover their chosen level or chest with an automatic sheet.
  const autoOpen = useRef(0);
  useEffect(() => {
    if (!fresh || openLevel === undefined) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    autoOpen.current = window.setTimeout(() => setOpen(openLevel), reduce ? 0 : 1700);
    return () => clearTimeout(autoOpen.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    // Saves from before the map remembered this start counting from here.
    if (saved.city.shown === undefined) onShown(unlocked);
    if (!fresh) return;
    onShown(unlocked);
    const t = setTimeout(() => sfx.unlock(), 750);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <main className="screen city-screen" onClickCapture={() => clearTimeout(autoOpen.current)}>
      <header className="city-head">
        <div>
          <h1>Tower City</h1>
          <small>
            <Icon name="star" label="Stars" /> {totalStars}
            <span className="city-level-count">· {complete ? 'Cleared' : <>Lv {unlocked}<span className="sr-only"> of {LEVEL_COUNT}</span></>}</span>
            {(saved.city.streak ?? 0) > 0 && (
              <span className="hot-tag" role="img" aria-label={`, hot streak ${saved.city.streak}`}>
                {' '}
                · <Icon name="flame" /> {saved.city.streak}
              </span>
            )}
          </small>
        </div>
        <LivesPill saved={saved} now={now} />
        <GiftButton sentToday={saved.giftSent === dailyNumber()} onGift={onGift} />
        <div className="gift-row">
          <StarChest total={totalStars} opened={opened} onOpen={onStarChest} />
          {missing && replay && replay !== primary ? (
            <button
              className="city-replay"
              aria-haspopup="dialog"
              onClick={() => setOpen(replay)}
            >
              Replay {replay}
              <small>
                Up to +{3 - saved.city.stars[replay]} <Icon name="star" label={saved.city.stars[replay] === 1 ? 'stars' : 'star'} />
              </small>
            </button>
          ) : null}
        </div>
      </header>
      <CityLaunch
        n={primary}
        resume={held !== undefined}
        replay={complete}
        saved={saved}
        now={now}
        onDetails={() => setOpen(primary)}
        onPlay={() => onPlay(primary, false)}
      />
      <CityPath scores={saved.city.stars} name={saved.name} unlocked={unlocked} fresh={fresh} onSelect={setOpen} />
      {open !== null && (
        <LevelSheet
          n={open}
          resume={open === held}
          saved={saved}
          now={now}
          onPlay={(boost) => {
            setOpen(null);
            onPlay(open, boost);
          }}
          onBuyLives={onBuyLives}
          onBuyUnlimited={onBuyUnlimited}
          onAdLife={onAdLife}
          onClimb={onClimb}
          onClose={() => setOpen(null)}
        />
      )}
      {tabs}
    </main>
  );
}

interface CityPathProps {
  scores: Record<number, number>;
  name: string;
  unlocked: number;
  fresh: boolean;
  onSelect: (n: number) => void;
}

// The lives countdown updates every second. Leave the hundreds of map nodes alone.
const CityPath = memo(function CityPath({ scores, name, unlocked, fresh, onSelect }: CityPathProps) {
  const last = Math.min(LEVEL_COUNT, unlocked + 12);
  const totalStars = starTotal(scores);
  const current = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (unlocked === 1 && window.innerHeight >= 500) current.current?.closest('.city-path')?.scrollIntoView({ block: 'end' });
    else current.current?.scrollIntoView({ block: 'center' });
  }, [unlocked]);

  // One zone per district, washed in its sky colors; its banner sits at the bottom.
  const zones: { n: number; wash: readonly string[]; nodes: ReactNode[] }[] = [];
  let nodes: ReactNode[] = [];
  for (let n = 1; n <= last; n++) {
    if ((n - 1) % LEVELS_PER_DISTRICT === 0) {
      const d = districtOf(n);
      nodes = [];
      zones.push({ n, wash: d.wash, nodes });
      nodes.push(
        <li key={`d${n}`} className="district" style={{ '--a': d.sky[0], '--b': d.sky[1] } as CSSProperties}>
          <Icon name={d.landmark} className="district-icon" /> {d.name}
          <small>
            Levels {n}–{n + LEVELS_PER_DISTRICT - 1}
          </small>
        </li>,
      );
    }
    const stars = scores[n] ?? 0;
    const locked = n > unlocked;
    const boss = n % LEVELS_PER_DISTRICT === 0;
    const level = levelFor(n);
    const x = pathX(n);
    const prop = propFor(n);
    nodes.push(
      <li key={n} className="node-row" style={{ '--x': `${x}rem` } as CSSProperties}>
        {n < last && n % LEVELS_PER_DISTRICT !== 0 && (
          <span className={`trail${stars ? ' done' : ''}${locked ? ' dim' : ''}`} aria-hidden="true">
            {[0.35, 0.45].map((f) => (
              <i
                key={f}
                style={
                  {
                    '--tx': `${f * (pathX(n + 1) - x)}rem`,
                    '--ty': `${-f * 6.6}rem`,
                  } as CSSProperties
                }
              />
            ))}
          </span>
        )}
        {prop && (
          <Icon
            name={prop.art}
            className={`map-prop${prop.art === 'cloud' || prop.art === 'balloon' ? ' drift' : ''}${locked ? ' dim' : ''}`}
            style={
              {
                '--px': `${(x > 0 ? -1 : 1) * prop.dist - x}rem`,
                '--ps': `${prop.size}rem`,
              } as CSSProperties
            }
          />
        )}
        <button
          ref={n === unlocked ? current : undefined}
          className={`node${stars ? ' done' : ''}${n === unlocked ? ` current${fresh ? ' fresh' : ''}` : ''}${locked ? ' locked' : ''}${boss ? ' boss' : ''}`}
          onClick={() => !locked && onSelect(n)}
          disabled={locked}
          aria-label={`Level ${n}${locked ? ', locked' : stars ? `, ${stars} ${stars === 1 ? 'star' : 'stars'}` : ''}${level.twist !== 'none' ? `, ${TWISTS[level.twist].name}` : ''}`}
        >
          {boss && <Icon name="crown" className="crown" />}
          {n}
          {locked && <Icon name="lock" className="node-lock" />}
          {fresh && n === unlocked && <Icon name="lock" className="lock-off" />}
          {level.twist !== 'none' && !locked && (
            <i className="twist" aria-hidden="true">
              <Icon name={TWISTS[level.twist].art!} />
            </i>
          )}
        </button>
        {n === unlocked && !(n === 1 && totalStars === 0) && (
          // You are here: your avatar pinned beside the next level, on the side with more room.
          <span
            className={`you-here${x > 0 ? ' left' : ''}${fresh && n % LEVELS_PER_DISTRICT !== 1 ? ' arrive' : ''}`}
            style={fresh ? (hopFrom(n) as CSSProperties) : undefined}
            aria-hidden="true"
          >
            {name.trim() ? <Avatar name={name.trim()} /> : <Icon name="star" />}
          </span>
        )}
        {n === 1 && totalStars === 0 && (
          // A brand-new city: Brix stands in for the you-are-here pin and points the way to level 1.
          <span className="map-tip" aria-hidden="true">
            <Icon name="buddy" />
            <span>
              Tap a level
              <small>See floors & rules</small>
            </span>
          </span>
        )}
        {!locked && (
          <span className="node-stars" aria-hidden="true">
            {[1, 2, 3].map((s) => (
              <Icon key={s} name={s <= stars ? 'star' : 'star-empty'} />
            ))}
          </span>
        )}
      </li>,
    );
  }

  return (
    <ol className="city-path">
      {zones.map((z) => (
        <li
          key={z.n}
          className="district-zone"
          style={
            {
              '--za': tint(z.wash[0], 0.34),
              '--zb': tint(z.wash[1], 0.24),
            } as CSSProperties
          }
        >
          <ol className="zone-path">{z.nodes}</ol>
        </li>
      ))}
    </ol>
  );
});

interface CityLaunchProps {
  n: number;
  resume: boolean;
  replay: boolean;
  saved: Saved;
  now: number;
  onDetails: () => void;
  onPlay: () => void;
}

/** The main action never buys a boost. The level and its optional extras stay one tap away. */
function CityLaunch({ n, resume, replay, saved, now, onDetails, onPlay }: CityLaunchProps) {
  const d = districtOf(n);
  const level = levelFor(n);
  const unlimited = unlimitedLives(saved.city, now);
  const canPlay = resume || unlimited || livesNow(saved.city, now).lives > 0;
  const action = resume ? 'Resume' : replay ? 'Replay' : 'Play';
  const rule = level.boss ? 'Boss' : level.breather ? 'Breather' : TWISTS[level.twist].name;
  return (
    <div className="city-launch" style={{ '--sky': d.sky[0] } as CSSProperties}>
      <button className="city-preview" onClick={onDetails} aria-haspopup="dialog">
        <span className="sr-only">Level {n} details</span>
        <Icon name={n % LEVELS_PER_DISTRICT === 1 ? d.art : d.landmark} />
        <span>
          <b>{canPlay ? `${level.lengths.length} floors` : `Level ${n}`}</b>
          <small>{rule || `${Math.min(...level.lengths)}–${Math.max(...level.lengths)} letters`}</small>
        </span>
      </button>
      <button className="city-play" onClick={canPlay ? onPlay : onDetails}>
        {canPlay ? `${action} level ${n}` : 'Get lives'}
        {canPlay && !resume && (
          <span className="city-cost">
            <Icon name="heart" />
            {unlimited ? '∞' : '1'}
            <span className="sr-only">{unlimited ? ' unlimited lives' : ' life'}</span>
          </span>
        )}
      </button>
    </div>
  );
}

interface LevelSheetProps {
  n: number;
  resume?: boolean;
  saved: Saved;
  now: number;
  onPlay: (boost: boolean) => void;
  onBuyLives: () => void;
  onBuyUnlimited: () => void;
  onAdLife?: () => void;
  onClimb?: () => void;
  onClose: () => void;
}

/** A level's details, and the Play button (or how to get a life). */
export function LevelSheet({ n, resume = false, saved, now, onPlay, onBuyLives, onBuyUnlimited, onAdLife, onClimb, onClose }: LevelSheetProps) {
  const card = useRef<HTMLDivElement>(null);
  useFocusTrap(card, true, onClose);
  const level = levelFor(n);
  const palette = styleOf(saved.towerStyle);
  const stars = saved.city.stars[n] ?? 0;
  const { lives, nextAt } = livesNow(saved.city, now);
  const unlimited = unlimitedLives(saved.city, now);
  const [boost, setBoost] = useState(false);
  const d = DISTRICTS[level.district % DISTRICTS.length];
  const twist = TWISTS[level.twist];
  return (
    <div
      className="pause-sheet city-level"
      role="dialog"
      aria-modal="true"
      aria-labelledby="level-title"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="pause-card level-card-sheet" ref={card}>
        <p className="eyebrow">
          <Icon name={d.landmark} /> {d.name}
        </p>
        <div className="level-preview">
          <div className="level-summary">
            <h2 id="level-title">Level {n}</h2>
            {level.boss && (
              <p className="level-tag boss">
                <Icon name="crown" /> Boss level
                {stars ? (
                  ''
                ) : (
                  <>
                    {' '}
                    · +{BOSS_BONUS} <Icon name="coin" /> bonus
                  </>
                )}
              </p>
            )}
            {level.breather && <p className="level-tag breather">Breather · a quick one</p>}
            <span className="node-stars big" role="img" aria-label={`${stars} of 3 stars`}>
              {[1, 2, 3].map((s) => (
                <Icon key={s} name={s <= stars ? 'star' : 'star-empty'} />
              ))}
            </span>
          </div>
          <div className="level-floors" aria-label={`${level.lengths.length} floors: ${level.lengths.join(', ')} letters`}>
            {[...level.lengths].reverse().map((len, i) => {
              // Built in your tower style, bottom floor first.
              const k = (level.lengths.length - 1 - i) % palette.bricks.length;
              return (
                <i
                  key={i}
                  style={
                    {
                      '--w': len,
                      '--c': palette.bricks[k],
                      '--lip': palette.lips[k],
                    } as CSSProperties
                  }
                >
                  {len}
                </i>
              );
            })}
          </div>
        </div>
        <p className="muted">
          {level.lengths.length} floors · {Math.min(...level.lengths)}–{Math.max(...level.lengths)} letters
          {twist.name && (
            <>
              <br />
              <b>
                <Icon name={twist.art!} /> {twist.name}:
              </b>{' '}
              {twist.help}
            </>
          )}
        </p>
        {!resume && (unlimited || lives > 0) && <HotBox streak={saved.city.streak ?? 0} />}
        {!resume && (unlimited || lives > 0) && (
          <button
            type="button"
            className={`boost-toggle${boost ? ' on' : ''}`}
            aria-pressed={boost}
            onClick={() => setBoost((b) => !b)}
            disabled={!boost && saved.coins < HEAD_START_PRICE}
          >
            <Icon name="broom" />
            <span className="boost-text">
              <b>Head start</b>
              <small>Sweep {HEAD_START_SWEEP} more letters off the keyboard on every floor</small>
            </span>
            <span className="boost-price">
              {boost ? (
                <Check />
              ) : (
                <>
                  <Icon name="coin" />
                  {HEAD_START_PRICE}
                </>
              )}
            </span>
          </button>
        )}
        <p className="muted small star-rule">
          {stars === 1 && (
            <span>
              <span role="img" aria-label="Two stars"><Icon name="star" /><Icon name="star" /></span>{' '}
              ≤ {guessesForStars(level.lengths.length, 2)} guesses ·{' '}
            </span>
          )}
          <span>
            <span role="img" aria-label="Three stars"><Icon name="star" /><Icon name="star" /><Icon name="star" /></span>{' '}
            ≤ {guessesForStars(level.lengths.length, 3)} guesses
          </span>
          <br />Total across all floors, no powers or continues
        </p>
        {resume ? (
          <button className="btn primary big" onClick={() => onPlay(false)} autoFocus>
            Resume level {n}
          </button>
        ) : unlimited ? (
          <>
            <p className="out-of-lives unlimited-on">
              Unlimited lives · <b>{mmss((saved.city.unlimitedUntil ?? 0) - now)}</b> left
            </p>
            <button className="btn primary big" onClick={() => onPlay(boost)} autoFocus>
              Play
              <span className="cost-chip" aria-hidden="true">
                <Icon name="heart" />∞
              </span>
              {boost && <CoinChip />}
              <span className="sr-only">, unlimited lives{boost && `, head start for ${HEAD_START_PRICE} coins`}</span>
            </button>
          </>
        ) : lives > 0 ? (
          <button className="btn primary big" onClick={() => onPlay(boost)} autoFocus>
            Play
            <span className="cost-chip" aria-hidden="true">
              <Icon name="heart" />1
            </span>
            {boost && <CoinChip />}
            <span className="sr-only">, uses 1 life{boost && `, head start for ${HEAD_START_PRICE} coins`}</span>
          </button>
        ) : (
          <>
            <p className="out-of-lives">
              <Icon name="buddy-sad" size="2.1em" /> Out of lives — next in <b>{mmss(nextAt - now)}</b>
            </p>
            {onClimb && (
              <button className="free-play" onClick={onClimb} autoFocus>
                <Icon name="skyclimb" />
                <span>
                  <b>Keep playing for free</b>
                  <small>Sky Climb needs no lives</small>
                </span>
              </button>
            )}
            {onAdLife && (
              <button className="btn primary" onClick={onAdLife} autoFocus={!onClimb}>
                <PlayMark /> Watch an ad for a life
              </button>
            )}
            <button className="btn secondary" onClick={onBuyLives} disabled={saved.coins < LIFE_PRICE}>
              Refill lives · <Icon name="coin" />
              {LIFE_PRICE}
            </button>
            <button className="btn secondary" onClick={onBuyUnlimited} disabled={saved.coins < UNLIMITED_PRICE}>
              Unlimited for an hour · <Icon name="coin" />
              {UNLIMITED_PRICE}
            </button>
          </>
        )}
        <button className="btn link" onClick={onClose}>
          Close
        </button>
      </div>
    </div>
  );
}

/** The head start's price on the Play button once it's picked. */
const CoinChip = () => (
  <span className="cost-chip" aria-hidden="true">
    <Icon name="coin" />
    {HEAD_START_PRICE}
  </span>
);

/** The hot streak on the level sheet: what it gives this level, or how to light it. */
function HotBox({ streak }: { streak: number }) {
  const text = hotStreakText(streak);
  return (
    <div className={`hot-box${streak > 0 ? ' lit' : ''}`}>
      <HotFlames streak={streak} />
      <span className="hot-text">
        <b>{text.title}</b>
        <small>{text.detail}</small>
        {text.next && <small className="hot-next">{text.next}</small>}
      </span>
    </div>
  );
}

/** Send a friend a life: a link they tap to collect it. Pays a few coins once a day. */
function GiftButton({ sentToday, onGift }: { sentToday: boolean; onGift: CityProps['onGift'] }) {
  const [note, setNote] = useState('');
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <div className="city-gift">
      <button
        className="gift-btn"
        onClick={async () => {
          const how = await onGift();
          if (how === 'cancelled') return;
          setNote(
            how === 'failed'
              ? "Couldn't share the link — try again"
              : `${how === 'copied' ? 'Link copied! Send it to a friend.' : 'Sent!'}${sentToday ? '' : ` +${GIFT_SEND_COINS} coins`}`,
          );
          clearTimeout(timer.current);
          timer.current = window.setTimeout(() => setNote(''), 3800);
        }}
      >
        <span><Icon name="envelope" /> Send life</span>
        <small>{sentToday ? 'Sent today' : <>+{GIFT_SEND_COINS} <Icon name="coin" label="coins" /> daily</>}</small>
        <span className="sr-only">Send a friend a life</span>
      </button>
      <span aria-live="polite">{note && <span className="chest-hint">{note}</span>}</span>
    </div>
  );
}

type ChestPrize = ReturnType<typeof starChestPrize>;

/** The star chest: every STAR_CHEST stars on the map fills it; tap to open a full one. */
function StarChest({ total, opened, onOpen }: { total: number; opened: number; onOpen: () => ChestPrize | null }) {
  const { stars, ready } = starChest(total, opened);
  const missing = starsToChest(total, opened);
  const prize = starChestPrize(opened);
  const title = ready ? 'Open star chest' : missing ? `${missing} ${missing === 1 ? 'star' : 'stars'} to chest` : 'All chests opened';
  const [reveal, setReveal] = useState<ChestPrize | 'shaking' | null>(null);
  const [hint, setHint] = useState(false);
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  function open() {
    if (reveal) return;
    if (!ready) {
      // The goal is already visible. Explain how a replay can fill the chest.
      setHint(true);
      clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setHint(false), 2200);
      return;
    }
    const claimed = onOpen();
    if (!claimed) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setReveal(claimed);
      sfx.chest(claimed.unlimitedMin ? 'epic' : 'rare');
      return;
    }
    setHint(false);
    setReveal('shaking');
    sfx.spin();
    timer.current = window.setTimeout(() => {
      setReveal(claimed);
      sfx.chest(claimed.unlimitedMin ? 'epic' : 'rare');
    }, 1100);
  }
  return (
    <>
      <button
        className={`star-chest${ready ? ' ready' : ''}`}
        onClick={open}
        disabled={missing === null}
      >
        <Icon name="chest-star" />
        {ready > 1 && <b className="chest-count" aria-hidden="true">{ready}</b>}
        <span className="city-chest-title">
          {title}
          {!!missing && (
            <span className="chest-bar" aria-hidden="true">
              <i style={{ transform: `scaleX(${stars / STAR_CHEST})` }} />
            </span>
          )}
        </span>
        {missing !== null && (
          <span className="city-chest-prize">
            <span><Icon name="coin" />{prize.coins}<span className="sr-only"> coins</span></span>
            {prize.unlimitedMin > 0 && <span><Icon name="heart" label="Unlimited lives" />∞ {prize.unlimitedMin}m</span>}
          </span>
        )}
        {ready > 1 && <span className="sr-only">{ready} waiting</span>}
        {!!missing && <span className="sr-only">{stars} of {STAR_CHEST} stars</span>}
      </button>
      {hint && (
        <span className="chest-hint" role="status">
          {stars}/{STAR_CHEST} · Clear a level or beat your stars
        </span>
      )}
      {/* Out of the header: its backdrop blur would trap a fixed sheet inside it. */}
      {reveal &&
        createPortal(
          <StarChestReveal prize={reveal} next={missing} onClose={() => setReveal(null)} />,
          document.body,
        )}
    </>
  );
}

function StarChestReveal({ prize, next, onClose }: { prize: ChestPrize | 'shaking'; next: number | null; onClose: () => void }) {
  const card = useRef<HTMLDivElement>(null);
  const shaking = prize === 'shaking';
  useFocusTrap(card, true, shaking ? undefined : onClose);
  return (
    <div className="pause-sheet" role="dialog" aria-modal="true" aria-labelledby="chest-title">
      <div className="pause-card mystery-reveal star-chest-reveal" ref={card}>
        <span className={`mystery-box${shaking ? ' shaking' : ' open'}`} aria-hidden="true">
          <Icon name={shaking ? 'chest-star' : prize.coins >= 150 ? 'coins-pile' : 'coins-stack'} />
        </span>
        <h2 id="chest-title">{shaking ? 'Star chest' : `+${prize.coins} coins`}</h2>
        {!shaking && (
          <>
            {prize.unlimitedMin > 0 && (
              <p className="chest-bonus">
                <Icon name="heart" /> <b>∞</b> {prize.unlimitedMin} minutes of unlimited lives!
              </p>
            )}
            <p className="muted">
              {next === null
                ? 'Every star collected. Every chest opened!'
                : next
                  ? `${next} more ${next === 1 ? 'star' : 'stars'} to your next chest.`
                  : 'Another chest is full and waiting!'}
            </p>
            <button className="btn primary big" onClick={onClose} autoFocus>
              Nice!
            </button>
          </>
        )}
      </div>
    </div>
  );
}
