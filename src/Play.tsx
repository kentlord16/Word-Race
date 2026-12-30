import { GEM_GOAL, gemProgress, gemSolve } from './gems';
import type { RallyState } from './rally';
import { PlayScenery } from './PlayScenery';
import { type CSSProperties, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { countdownText as clock } from './raceChart';
import { guessProblem, loadLength } from './dictionary';
import './play-polish.css';
import './race-play.css';
import './tower-play.css';
import './play-input.css';
import { RaceTrack } from './RaceTrack';
import { racePace, type RaceOpponent } from './racePace';
import { PlayClock } from './playClock';
import { climbReveal } from './climbReveal';
import {
  type Board,
  type Boost,
  type Kind,
  type Mark,
  type Minutes,
  NO_BOOST,
  POWER_UPS,
  type PowerUp,
  type Result,
  TIER_FLOORS,
  TOWER_LENGTHS,
  baseGuesses,
  lengthFor,
  letterMarks,
  letterToReveal,
  lettersToSweep,
  nextWord,
  praiseFor,
  runOf,
  scoreGuess,
  tierOf,
} from './game';
import type { ArtName } from './art';
import { xpForBoard } from './levels';
import { starsFor } from './campaign';
import { type Chest, CONTINUE_PRICE, FRENZY_SECONDS, POWER_PRICE, coinsForBoard, comboFor, nearMiss, rollChest } from './rewards';
import { sfx } from './sound';
import { useFocusTrap } from './useFocusTrap';
import { Check, Icon } from './Icon';
import { styleOf } from './towerStyles';
import { guessAnnouncement, guessGuide } from './guessGuide';
import { preloadMeanings } from './meanings';
import { MeaningLine } from './screens/shared';

const KEY_ROWS = ['qwertyuiop', 'asdfghjkl', '+zxcvbnm-'];
const COUNT_FROM = 3;
// Enough time for the last letter of a long word to land. A tap, Enter or the
// first letter of the next word can move on immediately.
const SOLVED_PAUSE = 680;
const TOP_PAUSE = 1800;
const MISSED_PAUSE = 2600;
const SKIPPED_PAUSE = 2000;
const GO_FLASH = 650;
// Examples depend only on word length. They neither inspect nor change the puzzle.
const OPENERS: Record<number, string> = { 3: 'cat', 4: 'star', 5: 'train' };
/** How long the falling tower plays before the missed word is revealed. */
const COLLAPSE_MS = 1500;
/** When a bonus row lands, measured from when it starts rising. */
const BONUS_LAND_MS = 870;

export interface Progress {
  boards: Board[];
  guesses: string[];
  powers: PowerUp[];
  boost: Boost;
  /** Power-ups bought back with coins after their free use. */
  bought?: PowerUp[];
  /** Whether the word in progress is being played in hard mode (fixed when it starts). */
  hardBoard?: boolean;
  /** Active time and the current word's start on the same race clock. */
  elapsedMs?: number;
  boardStartedMs?: number;
  draft?: string;
  /** An interrupted give-up reveal must not turn into a second chance. */
  gaveUp?: boolean;
}

interface Props {
  gemDay?: number;
  rally?: RallyState | null;
  kind: Kind;
  seed: string;
  /** null = untimed (the daily tower). */
  minutes: Minutes | null;
  /** Floors to climb; reaching them ends the game. */
  goal?: number;
  /** A missed word ends the game. */
  oneShot?: boolean;
  resume?: Progress;
  onSave?: (progress: Progress) => void;
  onDone: (result: Result) => void;
  onQuit: () => void;
  /** First time power-ups appear, point them out. */
  showPowerTip?: boolean;
  onPowerTipSeen?: () => void;
  sound: boolean;
  onToggleSound: () => void;
  /** Coin balance, and spending it; onSpend returns false if there aren't enough. */
  coins: number;
  onSpend: (amount: number) => boolean;
  /** Index of today's ⭐ bonus floor (daily tower): solving it always drops a chest. */
  bonusFloor?: number;
  /** A daily tower or race. Ending uses the day's attempt. */
  daily?: boolean;
  /** A shield will save the streak if this daily tower ends early. */
  shieldReady?: boolean;
  /** Hard mode: revealed letters must be used. */
  hard?: boolean;
  /** Tower City level: its floor lengths, a guess cap ('tight'), and whether power-ups are off ('pure'). */
  lengths?: readonly number[];
  guessCap?: number;
  noPowers?: boolean;
  /** A label for the board info line, e.g. "Level 12". */
  levelLabel?: string;
  /** Time of day the climb starts at, 0 (morning) to 1 (night): Tower City districts each have their own. */
  skyFrom?: number;
  /** Tower City hot streak: letters swept off the keyboard on every floor, and the streak riding on this level. */
  headStart?: number;
  hotStreak?: number;
  /** A head start was bought for this level: part of headStart's sweep is its. */
  boosted?: boolean;
  /** One earned-coin continuation on eligible solo climbs. */
  allowContinue?: boolean;
  onAttempt?: () => void;
  /** Brand-new player: coach them through the first word. */
  coach?: boolean;
  onCoachDone?: () => void;
  /** A score to beat: your best for this race, or a friend's in a challenge. */
  personalGoal?: number;
  target?: { label: string; score: number; rival: boolean };
  opponent?: RaceOpponent;
  /** Local turn on a shared device. Both players get the same unassisted course. */
  duel?: boolean;
  towerStyle?: string;
  /** A Sky Climb: no top, a lucky chest every tier, and a height to beat: your best, or a friend's in a challenge. */
  endless?: { best: number; rival?: string };
}

type Outcome = 'solved' | 'top' | 'missed' | 'skipped' | 'fell';

export function Play(props: Props) {
  const { kind, seed, minutes, goal, oneShot, onDone, onQuit } = props;
  const duel = kind === 'race' && !!props.duel;
  const daily = !duel && props.daily;
  const noPowers = duel || props.noPowers;
  const hard = !duel && !!props.hard;
  const resume = duel ? undefined : props.resume;
  const onSave = duel ? undefined : props.onSave;
  const timed = minutes !== null;
  const total = (minutes ?? 0) * 60_000;
  const tower = kind === 'tower';

  // A replay stays fixed through pause/resume, purchases and changes to saved scores.
  const [opponent] = useState<RaceOpponent | null>(() => {
    if (!minutes || tower) return null;
    if (duel && props.opponent?.source !== 'friend') return racePace(minutes, seed);
    if (props.opponent) return props.opponent;
    if (props.target) {
      const { label, score, rival } = props.target;
      return { label, solved: score, source: rival ? 'friend' : 'best' };
    }
    return racePace(minutes, seed);
  });
  // A suspended Daily Race comes back with the board covered and the exact
  // time banked. Reopening during the count-in simply restarts that count.
  const [restored] = useState(() => timed ? Math.min(total, Math.max(
    0, Number(resume?.elapsedMs) || 0, Number(resume?.boards[resume.boards.length - 1]?.at) || 0,
  )) : 0);
  const [count, setCount] = useState(timed && !restored ? COUNT_FROM : 0);
  const [left, setLeft] = useState(total - restored);
  const [boards, setBoards] = useState<Board[]>(resume?.boards ?? []);
  // Restore a terminal board before the first paint. Nothing can be typed,
  // spent, or earned on a phantom floor while the game is reopening.
  const [outcome, setOutcome] = useState<Outcome | null>(() => tower ? climbReveal(boards, goal, oneShot) : null);
  const outcomeAt = useRef(0);
  // Only live falls animate. Never put invisible buttons over the falling tower.
  const [falling, setFalling] = useState(false);
  useEffect(() => {
    if (!falling) return;
    const timer = setTimeout(() => setFalling(false), COLLAPSE_MS);
    return () => clearTimeout(timer);
  }, [falling]);
  const [guesses, setGuesses] = useState<string[]>(resume?.guesses ?? []);
  const [powers, setPowers] = useState<PowerUp[]>(resume?.powers ?? []);
  const [boost, setBoost] = useState<Boost>(resume?.boost ?? NO_BOOST);
  const [bought, setBought] = useState<PowerUp[]>(resume?.bought ?? []);
  // Hard mode is fixed per word when it starts, so switching it mid-word changes nothing.
  const [boardHard, setBoardHard] = useState(resume?.hardBoard ?? hard);
  const [chest, setChest] = useState<(Chest & { id: number }) | null>(null);
  // The chest pops a beat after the solve; don't let it pop after the game has ended.
  const chestTimer = useRef(0);
  useEffect(() => () => clearTimeout(chestTimer.current), []);
  // Meanings are fetched in the background, ready for the first word that gets away.
  useEffect(() => {
    const t = setTimeout(preloadMeanings, 2500);
    return () => clearTimeout(t);
  }, []);
  const [draft, setDraft] = useState(() => {
    const saved = resume?.draft;
    if (outcome || typeof saved !== 'string' || !/^[a-z]+$/.test(saved)) return '';
    return saved.length <= nextWord(kind, seed, boards, props.lengths).length ? saved : '';
  });
  // A selected letter is ephemeral. The draft itself is the only text saved.
  const [editing, setEditing] = useState<number | null>(null);
  const [paused, setPaused] = useState(restored > 0 && restored < total);
  const pauseCard = useRef<HTMLDivElement>(null);
  useFocusTrap(pauseCard, paused);
  const [raceExit, setRaceExit] = useState<'finish' | 'quit' | 'daily' | null>(null);
  const [confirmGiveUp, setConfirmGiveUp] = useState(false);
  const [gaveUp, setGaveUp] = useState(outcome === 'fell' && !!resume?.gaveUp);
  const [nudge, setNudge] = useState<{ text: string; id: number } | null>(null);
  const [tip, setTip] = useState(!noPowers && !!props.showPowerTip && !props.coach);
  // The coach only covers the first word.
  const coaching = !duel && !!props.coach && boards.length === 0 && !outcome;
  const coachDoneRef = useRef(props.onCoachDone);
  coachDoneRef.current = props.onCoachDone;
  useEffect(() => {
    if (!duel && props.coach && boards.length > 0) {
      coachDoneRef.current?.();
      // Now there's room for the power-up tip.
      if (!noPowers && props.showPowerTip) setTip(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.coach, boards.length]);

  const solvedCount = boards.filter((b) => b.solved).length;
  const boardRef = useRef<HTMLDivElement>(null);
  const [bonusBanner, setBonusBanner] = useState<string | null>(null);
  // Sky Climb moments: a tier cleared, a best height passed.
  const [climbToast, setClimbToast] = useState<{ text: string; art: ArtName; id: number } | null>(null);
  useEffect(() => {
    if (!climbToast) return;
    const t = setTimeout(() => setClimbToast(null), 2200);
    return () => clearTimeout(t);
  }, [climbToast]);
  // One row left on a climb where a miss ends it: say so, once per word.
  const [lastCall, setLastCall] = useState(0);
  useEffect(() => {
    if (!lastCall) return;
    const t = setTimeout(() => setLastCall(0), 1700);
    return () => clearTimeout(t);
  }, [lastCall]);
  // A hot streak's head start announces itself as the level begins.
  const [hotToast, setHotToast] = useState(!!props.headStart && !resume);
  useEffect(() => {
    if (!hotToast) return;
    const whoosh = setTimeout(() => sfx.hot(), 500);
    const t = setTimeout(() => setHotToast(false), 2600);
    return () => {
      clearTimeout(whoosh);
      clearTimeout(t);
    };
  }, [hotToast]);
  const answer = outcome ? boards[boards.length - 1].word : nextWord(kind, seed, boards, props.lengths);
  // A level can cap guesses ('tight'); the Extra power-up still adds one.
  const baseRows = Math.min(props.guessCap ?? 99, baseGuesses(answer.length));
  const rows = baseRows + (boost.extra ? 1 : 0);
  const timeUp = timed && left <= 0;
  const running = count === 0 && !timeUp && !paused;
  const playable = running && !outcome;
  // Only the next board's *length* is needed for the prompt. Never preview a
  // letter, a missed word or a new turn on a shared device.
  const nextLength = props.lengths?.[solvedCount] ?? lengthFor(kind, solvedCount);

  // Fetch this length's dictionary, and the next one up, ahead of need.
  useEffect(() => {
    void loadLength(answer.length);
    if (tower) void loadLength(props.lengths ? props.lengths[Math.min(solvedCount + 1, props.lengths.length - 1)] : lengthFor(kind, solvedCount + 1));
  }, [answer.length, kind, tower, solvedCount]);

  // Active time is independent of the system clock. The HUD is only a display,
  // never the authority on which side of the last tick a guess landed.
  const [playClock] = useState(() => new PlayClock(restored));
  const elapsed = () => playClock.elapsed(performance.now());
  const boardStart = useRef(Math.max(0, Math.min(restored, Number(resume?.boardStartedMs) || 0)));
  const clockStarted = useRef(false);
  const finished = useRef(false);

  function expired(at: number) {
    if (finished.current) return true;
    if (!timed || at < total) return false;
    setLeft(0);
    return true;
  }

  // A row beyond six makes an entrance: it rises up from below, the board
  // jolts as it lands and a banner says what happened.
  function landBonusRow(delay: number, banner: string) {
    const t = setTimeout(() => {
      sfx.bonus();
      if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) boardRef.current?.animate(
        [
          { transform: 'translateY(0)' },
          { transform: 'translateY(6px) scale(1.02, 0.97)' },
          { transform: 'translateY(-4px) rotate(-0.6deg)' },
          { transform: 'translateY(2px) rotate(0.4deg)' },
          { transform: 'translateY(0)' },
        ],
        { duration: 420, easing: 'ease-out' },
      );
      setBonusBanner(banner);
    }, delay);
    return () => clearTimeout(t);
  }

  // Long words arrive with their seventh row a beat after the board is dealt.
  const freshLongWord = !outcome && guesses.length === 0 && baseRows > 6;
  // Changes when a new board is dealt (not when the last one ends).
  const dealt = boards.length + (outcome ? 0 : 1);
  useEffect(() => {
    if (!freshLongWord || count > 0 || paused || draft || boost.extra) return;
    return landBonusRow(BONUS_LAND_MS, `Long word: 7th guess unlocked!`);
    // Only when a new board is dealt (or the countdown ends), not on every keystroke.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dealt, count === 0, freshLongWord, boost.extra]);

  useEffect(() => {
    if (!bonusBanner) return;
    const t = setTimeout(() => setBonusBanner(null), 1800);
    return () => clearTimeout(t);
  }, [bonusBanner]);

  // 3 · 2 · 1
  useEffect(() => {
    if (count === 0 || paused) return;
    sfx.count();
    const t = setTimeout(() => setCount(count - 1), 750);
    return () => clearTimeout(t);
  }, [count, paused]);

  useLayoutEffect(() => {
    if (count !== 0 || paused) return;
    if (timed && !clockStarted.current) {
      clockStarted.current = true;
      sfx.go();
    }
    playClock.start(performance.now());
    if (!timed) return;
    const t = window.setInterval(() => setLeft(Math.max(0, total - elapsed())), 100);
    return () => clearInterval(t);
  }, [playClock, timed, total, count, paused]);

  function pause() {
    if (paused || finished.current) return;
    playClock.pause(performance.now());
    const at = elapsed();
    if (expired(at)) return;
    if (timed) setLeft(total - at);
    setPaused(true);
  }
  function unpause() {
    setRaceExit(null);
    setConfirmGiveUp(false);
    setPaused(false);
  }

  // A timed game pauses itself when you switch away (a call, another app).
  useEffect(() => {
    if (!timed) return;
    const onHide = () => {
      if (document.hidden) pauseRef.current();
    };
    onHide();
    document.addEventListener('visibilitychange', onHide);
    return () => document.removeEventListener('visibilitychange', onHide);
  }, [timed]);

  const secondsLeft = Math.ceil(left / 1000);
  const low = timed && count === 0 && secondsLeft <= 10;
  // Crossing the final mark is distinct from a temporary lead during a replay.
  const chase = opponent
    ? { score: opponent.solved, label: opponent.label, rival: opponent.source !== 'best' }
    : props.target;
  const passedTarget = !duel && !!chase && chase.score > 0 && solvedCount > chase.score;
  useEffect(() => {
    if (!passedTarget || !chase) return;
    sfx.chest('epic');
    setBonusBanner(chase.rival ? `You passed ${chase.label}!` : 'New personal best!');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [passedTarget]);

  // The final stretch of a timed game pays double coins.
  const frenzy = timed && count === 0 && secondsLeft <= FRENZY_SECONDS && secondsLeft > 0;
  useEffect(() => {
    if (!frenzy || duel || restored >= total - FRENZY_SECONDS * 1000) return;
    sfx.chest('rare');
  }, [frenzy, duel, restored, total]);
  useEffect(() => {
    if (low && !paused && secondsLeft <= 5 && secondsLeft > 0) sfx.tick(secondsLeft);
  }, [low, secondsLeft]);

  // A completed word is already in boards. Save a fresh next word except
  // when a fall may be reopened with its original rows and continue offer.
  const saveProgress = useRef(() => {});
  saveProgress.current = () => {
    if (finished.current || !onSave) return;
    const at = Math.min(total, elapsed());
    const clear = outcome && outcome !== 'fell';
    onSave({
      boards, powers, bought, guesses: clear ? [] : guesses, boost: clear ? NO_BOOST : boost, hardBoard: boardHard,
      draft: outcome ? '' : draft,
      ...(gaveUp && { gaveUp: true }),
      ...(timed && { elapsedMs: at, boardStartedMs: outcome ? at : boardStart.current }),
    });
  };
  // A climb can be put down between letters. Races keep their periodic saves
  // and pause/pagehide flushes, without an extra write on each timed keypress.
  const climbDraft = timed ? '' : draft;
  useEffect(() => {
    saveProgress.current();
  }, [boards, guesses, powers, bought, boost, outcome, boardHard, paused, climbDraft, gaveUp]);

  // The periodic snapshot covers an interrupted race. In any saved game,
  // flush a final letter even if the page unloads before the next paint.
  const saves = !!onSave;
  useEffect(() => {
    if (!saves) return;
    const save = () => saveProgress.current();
    const leaving = () => flushSync(save);
    const t = timed && daily && running ? window.setInterval(save, 5000) : undefined;
    window.addEventListener('pagehide', leaving);
    return () => {
      clearInterval(t);
      window.removeEventListener('pagehide', leaving);
    };
  }, [saves, timed, daily, running]);

  useEffect(() => {
    if (!chest) return;
    const t = setTimeout(() => setChest(null), 1900);
    return () => clearTimeout(t);
  }, [chest]);

  const finish = (unfinished?: string, how: { gaveUp?: boolean; endedEarly?: boolean } = {}) => {
    if (finished.current) return;
    finished.current = true;
    onDone({
      kind, seed, minutes, boards, unfinished, powers, gaveUp: gaveUp || how.gaveUp, endedEarly: how.endedEarly,
      ...(timed && { elapsedMs: Math.min(total, elapsed()) }),
    });
  };

  // Time's up: hand back every finished board, plus the word that was on screen.
  useEffect(() => {
    if (timeUp) finish(outcome ? undefined : answer);
  });

  // After a board ends, deal the next one — or end the game.
  const advance = (at: number, initial = '') => {
    // The automatic transition and a manual action can arrive on the same frame.
    // A stale callback must never reset a live board, its draft, or its start time.
    if (!outcome || !running || expired(at)) return;
    if (outcome === 'fell' && (falling || canContinue)) return;
    if (outcome === 'top' || outcome === 'fell') return finish();
    if (initial) {
      sfx.tap();
      setDraft(initial);
    }
    setNudge(null);
    setLastCall(0);
    setGuesses([]);
    setBoost(NO_BOOST);
    setOutcome(null);
    setBoardHard(hard);
    boardStart.current = at;
  };
  const dealNext = () => advance(elapsed());
  const dealRef = useRef(dealNext);
  dealRef.current = dealNext;

  // After a fall, a climb can carry on once with coins: the missed word
  // is forgiven and a fresh word of the same length comes up.
  // Worked out from the boards, so a saved and resumed climb can't continue twice.
  const revived = boards.some((b) => b.forgiven);
  const canContinue = outcome === 'fell' && !!props.allowContinue && props.coins >= CONTINUE_PRICE && !revived && !gaveUp;
  // A saved terminal board normally goes straight to results. Keep the choice
  // open if a first fall was interrupted before the player decided to continue.
  useLayoutEffect(() => {
    if (outcome === 'top' || (outcome === 'fell' && !canContinue)) finish();
    // Only on mount. A live win or loss still gets its full reveal.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function keepClimbing() {
    if (!canContinue || !props.onSpend(CONTINUE_PRICE)) return;
    setBoards((bs) => bs.map((b, i) => (i === bs.length - 1 ? { ...b, forgiven: true } : b)));
    setDraft('');
    setNudge(null);
    setGuesses([]);
    setBoost(NO_BOOST);
    setOutcome(null);
    boardStart.current = elapsed();
    sfx.power();
  }

  // Hold a finished board on screen for a beat. A reveal can be tapped away sooner.
  useEffect(() => {
    if (!outcome || paused) return;
    // With a continue on offer, the climb waits for the player's choice.
    if (canContinue) return;
    if (falling) return;
    // Keep the last tile of a longer word visible through its flip. Tapping or
    // typing still advances immediately, and the race clock never waits.
    const solvedHold = tower ? Math.max(SOLVED_PAUSE, 320 + 90 * (answer.length - 1)) : SOLVED_PAUSE;
    const hold = { solved: solvedHold, top: TOP_PAUSE, missed: MISSED_PAUSE, fell: MISSED_PAUSE, skipped: SKIPPED_PAUSE }[outcome];
    // Resume the celebration where it was paused, using active game time.
    const spent = timed || outcome === 'solved' ? elapsed() - outcomeAt.current : 0;
    const t = setTimeout(() => dealRef.current(), Math.max(0, hold - spent));
    return () => clearTimeout(t);
  }, [outcome, paused, falling, answer.length, tower, canContinue]);

  useEffect(() => {
    if (!nudge) return;
    const t = setTimeout(() => setNudge(null), 1300);
    return () => clearTimeout(t);
  }, [nudge]);

  function dismissTip() {
    if (!tip) return;
    setTip(false);
    props.onPowerTipSeen?.();
  }

  // Copy only text the player already submitted, never an answer. This needs
  // an empty draft, and submitting the new word still takes a separate GO.
  function reuse(guess: string, index?: number) {
    if (!guess || !playable || draft || expired(elapsed())) return;
    dismissTip();
    setNudge(null);
    sfx.tap();
    setDraft(guess);
    const firstMiss = scoreGuess(guess, answer).findIndex(m => m !== 'hit');
    setEditing(index ?? Math.max(0, firstMiss));
  }

  function press(key: string) {
    const at = elapsed();
    if (!running || expired(at)) return;
    if (key === 'arrowup') return reuse(guesses[guesses.length - 1]);
    dismissTip();
    if (outcome) {
      if (key === 'arrowleft' || key === 'arrowright') return;
      if (key === 'back') return;
      if (key === 'enter') return advance(at);
      // The same input both deals the word and fills its first tile. A top
      // floor, fall or handoff never takes type-ahead.
      if (outcome === 'solved' || timed) return advance(at, key);
      return;
    }
    if (key === 'arrowleft' || key === 'arrowright') {
      if (!draft) return;
      const index = (editing ?? draft.length) + (key === 'arrowleft' ? -1 : 1);
      setNudge(null);
      return setEditing(index >= draft.length ? null : Math.max(0, index));
    }
    if (key === 'enter') return submit(at);
    if (editing !== null) {
      setEditing(null);
      setNudge(null);
      if (key === 'back') sfx.erase();
      else sfx.tap(editing);
      return setDraft(word => word.slice(0, editing) + (key === 'back' ? '' : key) + word.slice(editing + 1));
    }
    if (key === 'back') {
      if (draft) sfx.erase();
      setNudge(null);
      return setDraft((word) => word.slice(0, -1));
    }
    if (draft.length < answer.length) {
      sfx.tap(draft.length);
      setNudge(null);
      setDraft((word) => word.length < answer.length ? word + key : word);
    }
  }

  function endBoard(solved: boolean, used: number, at = elapsed()) {
    if (expired(at)) return;
    outcomeAt.current = at;
    const now = Date.now();
    // A previous reward must not be mistaken for this word's prize.
    clearTimeout(chestTimer.current);
    setChest(null);
    setClimbToast(null);
    setBonusBanner(null);
    setHotToast(false);
    const board: Board = { word: answer, solved, guesses: used, ms: at - boardStart.current };
    if (boardHard) board.hard = true;
    if (timed) board.at = at;
    if (solved && !duel) {
      if (gemSolve(used, boost)) board.gem = true;
      // Back-to-back solves build a combo; any solve might drop a lucky chest.
      const combo = comboFor(runOf(boards) + 1);
      if (combo > 1) board.combo = combo;
      if (timed && total - at <= FRENZY_SECONDS * 1000) board.frenzy = true;
      const onBonus = props.bonusFloor !== undefined && solvedCount === props.bonusFloor;
      // Sky Climb: the top floor of every tier always drops a chest.
      const tierTop = !!props.endless && (solvedCount + 1) % TIER_FLOORS === 0;
      const found = rollChest(Math.random, used === 1 || onBonus || tierTop);
      if (found) {
        board.chest = found.coins;
        chestTimer.current = window.setTimeout(() => {
          setChest({ ...found, id: now });
          sfx.chest(found.rarity);
        }, 450);
      }
    }
    const next = [...boards, board];
    setBoards(next);
    setEditing(null);
    setDraft('');
    const climbed = next.filter((b) => b.solved).length;
    if (solved && !duel && props.personalGoal === climbed) {
      setClimbToast({ text: `Goal reached! Floor ${climbed}`, art: 'flag', id: now });
    }
    if (solved && goal && climbed >= goal) {
      sfx.top();
      return setOutcome('top');
    }
    if (solved) {
      sfx.solved(climbed - 1);
      if (props.endless) {
        const best = props.endless.best;
        if (climbed % TIER_FLOORS === 0) {
          setTimeout(() => sfx.top(), 250);
          setClimbToast({ text: `Tier ${climbed / TIER_FLOORS + 1}! Power-ups refilled`, art: 'skyclimb', id: now });
        } else if (best > 0 && climbed === best + 1) {
          setTimeout(() => sfx.bonus(), 250);
          const rival = props.endless.rival;
          setClimbToast({ text: rival ? `You passed ${rival}!` : `New best: ${climbed} floors!`, art: rival ? 'crown' : 'trophy', id: now });
        }
      }
      return setOutcome('solved');
    }
    if (oneShot) {
      sfx.fell();
      setFalling(!confirmGiveUp && !window.matchMedia('(prefers-reduced-motion: reduce)').matches);
      return setOutcome('fell');
    }
    sfx.missed();
    setOutcome(used < rows ? 'skipped' : 'missed');
  }

  function skip() {
    if (!playable) return;
    dismissTip();
    endBoard(false, guesses.length);
  }

  function submit(at: number) {
    const problem = guessProblem(draft, guesses, answer, boardHard);
    if (problem) {
      sfx.nope();
      return setNudge({ text: problem, id: Date.now() });
    }
    setNudge(null);
    props.onAttempt?.();
    const next = [...guesses, draft];
    setGuesses(next);
    setEditing(null);
    setDraft('');
    const solved = draft === answer;
    if (!solved && next.length < rows) return sfx.reveal(scoreGuess(draft, answer));
    endBoard(solved, next.length, at);
  }

  // A hot streak sweeps the commonest letters that aren't in the word, on every floor.
  const hotSwept = props.headStart ? lettersToSweep(answer, [], [], props.headStart) : [];
  // What each power-up would do right now; null when it can't help.
  const sweepable = lettersToSweep(answer, guesses, [...hotSwept, ...boost.swept]);
  const canUse: Record<PowerUp, boolean> = {
    letter: letterToReveal(answer, guesses, boost.revealed, () => 0) !== null,
    clean: sweepable.length > 0,
    extra: !boost.extra,
  };

  // One of each power-up per game; a Sky Climb refills them at every new tier.
  // A spent one can be bought back with coins, once per free use.
  const free = 1 + (props.endless ? Math.floor(solvedCount / TIER_FLOORS) : 0);
  const uses = (list: PowerUp[], id: PowerUp) => list.filter((x) => x === id).length;
  const powersLeft = (id: PowerUp) => free + uses(bought, id) - uses(powers, id);
  const canBuy = (id: PowerUp) => !noPowers && powersLeft(id) <= 0 && uses(bought, id) < free && props.coins >= POWER_PRICE;
  // The buttons bounce back in when a new tier refills them.
  const [refilled, setRefilled] = useState(false);
  const freeWas = useRef(free);
  useEffect(() => {
    if (free === freeWas.current) return;
    freeWas.current = free;
    setRefilled(true);
    const t = setTimeout(() => setRefilled(false), 1600);
    return () => clearTimeout(t);
  }, [free]);

  function applyPower(id: PowerUp) {
    dismissTip();
    if (noPowers || !playable || !canUse[id] || expired(elapsed())) return;
    if (powersLeft(id) <= 0) {
      if (!canBuy(id) || !props.onSpend(POWER_PRICE)) return;
      setBought([...bought, id]);
    }
    if (id === 'letter') {
      const spot = letterToReveal(answer, guesses, boost.revealed);
      if (spot === null) return;
      setBoost({ ...boost, revealed: [...boost.revealed, spot] });
      setNudge({ text: `Letter ${spot + 1} is ${answer[spot].toUpperCase()}`, id: Date.now() });
    } else if (id === 'clean') {
      setBoost({ ...boost, swept: [...boost.swept, ...sweepable] });
      setNudge({ text: `Swept ${sweepable.join(' ').toUpperCase()}`, id: Date.now() });
    } else {
      setBoost({ ...boost, extra: true });
      landBonusRow(280, 'Extra guess! One more row');
    }
    setPowers([...powers, id]);
    sfx.power();
  }

  // Give up the daily tower: the current word is revealed and the climb ends there.
  function giveUp() {
    setConfirmGiveUp(false);
    setPaused(false);
    setGaveUp(true);
    if (outcome) return finish(undefined, { gaveUp: true });
    endBoard(false, guesses.length);
  }

  // End a timed game early and go to the results.
  function endNow() {
    // Keep a shared device masked until the handoff view replaces this turn.
    if (!duel) setPaused(false);
    finish(outcome ? undefined : answer, { endedEarly: true });
  }

  const pauseRef = useRef(pause);
  pauseRef.current = pause;

  // A held Backspace repeats after a deliberate pause. Pointer capture keeps
  // the release reliable if a thumb drifts off the edge of the keyboard.
  const pressRef = useRef(press);
  pressRef.current = press;
  const eraseTimer = useRef(0);
  function stopErasing() {
    clearTimeout(eraseTimer.current);
  }
  function holdBackspace(button: HTMLButtonElement, id: number) {
    if (draft.length < 2 || !playable) return;
    button.setPointerCapture(id);
    let left = draft.length - 1;
    const repeat = () => {
      if (!button.hasPointerCapture(id)) return;
      pressRef.current('back');
      if (--left > 0) eraseTimer.current = window.setTimeout(repeat, 85);
    };
    eraseTimer.current = window.setTimeout(repeat, 380);
  }
  useEffect(() => stopErasing, [paused, dealt]);

  // Physical keyboard. The refs keep the listener pointed at the latest state.
  const pauseKeyRef = useRef(() => {});
  pauseKeyRef.current = () => raceExit ? setRaceExit(null) : paused ? unpause() : pause();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return;
      const key = e.key.toLowerCase();
      if (key === 'escape' && !e.repeat) return pauseKeyRef.current();
      // A held Enter on a focused button must not repeat a purchase, skip,
      // or select a newly focused button inside a confirmation dialog.
      if (key === 'enter' && e.repeat) return e.preventDefault();
      if (paused || (key === 'enter' && e.target instanceof HTMLButtonElement)) return;
      if (key !== 'enter' && key !== 'backspace' && key !== 'arrowleft' && key !== 'arrowright' && key !== 'arrowup' && !/^[a-z]$/.test(key)) return;
      e.preventDefault();
      if (e.repeat && key !== 'backspace') return;
      // Once typing resumes, Enter submits the word even after clicking a power-up.
      if (e.target instanceof HTMLButtonElement) e.target.blur();
      stopErasing();
      pressRef.current(key === 'backspace' ? 'back' : key);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [paused]);

  // Keyboard colours: what the guesses showed, plus what power-ups gave away.
  const keyMarks = letterMarks(guesses, answer);
  for (const l of [...hotSwept, ...boost.swept]) if (!keyMarks.has(l)) keyMarks.set(l, 'miss');
  for (const i of boost.revealed) keyMarks.set(answer[i], 'hit' as Mark);

  // Spots the player already knows (found by a guess, or shown by 💡) appear as
  // faint hints in the row being typed.
  const known = new Set(boost.revealed);
  for (const g of guesses) for (let i = 0; i < answer.length; i++) if (g[i] === answer[i]) known.add(i);

  const boardNumber = boards.length + (outcome ? 0 : 1);
  const lastBoard = boards[boards.length - 1];
  const raceHint = guesses.length
    ? `${rows - guesses.length} ${rows - guesses.length === 1 ? 'guess' : 'guesses'} left`
    : lastBoard?.solved && lastBoard.ms !== undefined
      ? `Last in ${(lastBoard.ms / 1000).toFixed(1)}s`
      : '5 letters';
  const run = runOf(boards);
  const comboNow = comboFor(run);
  const lostCombo = !duel && (outcome === 'missed' || outcome === 'skipped') && comboFor(runOf(boards.slice(0, -1))) > 1;
  // How high the climb is, 0 to 1, for the sky behind a tower.
  // A Sky Climb rises from morning toward the stars over its first four tiers.
  const climbed = goal
    ? Math.min(1, solvedCount / goal)
    : props.endless
      ? Math.min(1, solvedCount / (TIER_FLOORS * 4))
      : (solvedCount % TOWER_LENGTHS.length) / TOWER_LENGTHS.length;
  const skyFrom = props.skyFrom ?? 0;
  const altitude = tower ? skyFrom + (1 - skyFrom) * climbed : 0;
  const showGo = timed && count === 0 && total - left < GO_FLASH && !draft && !guesses.length && !boards.length;
  const showingTip = tip && playable && !showGo && !chest && !nudge && !lastCall && !hotToast && !bonusBanner && !climbToast;
  useEffect(() => {
    if (!showingTip) return;
    const timer = setTimeout(dismissTip, 4500);
    return () => clearTimeout(timer);
    // Keep the full reading time through clock ticks and periodic saves.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showingTip]);
  const label = tower ? (solvedCount === 1 ? 'floor' : 'floors') : 'solved';
  const floorNow = solvedCount + (outcome === 'solved' || outcome === 'top' ? 0 : 1);
  const level = Math.floor((floorNow - 1) / TOWER_LENGTHS.length) + 1;
  // Sky Climb: the meter shows the tier being climbed, seven floors at a time.
  const tier = tierOf(floorNow);
  const tierBase = (tier - 1) * TIER_FLOORS;
  const bestInTier = props.endless && props.endless.best > tierBase && props.endless.best <= tierBase + TIER_FLOORS ? props.endless.best - tierBase : 0;
  const revealing = outcome === 'missed' || outcome === 'skipped' || outcome === 'fell';
  // The last row on a climb that falls on a miss: the row glows and helpful power-ups pulse.
  const lastGuess = !!oneShot && !outcome && guesses.length === rows - 1 && rows > 1;
  useEffect(() => {
    if (lastGuess && !paused) setLastCall(Date.now());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastGuess, boardNumber]);
  // Tower City: the stars this climb is on course for if the word on screen is solved with the next guess,
  // so each wrong guess can knock one off.
  const onCourse = starsFor(outcome ? boards : [...boards, { word: answer, solved: true, guesses: guesses.length + 1 }], powers.length);

  const gem = outcome === 'solved' && !duel && props.gemDay && lastBoard.gem
    ? gemProgress(props.rally, props.gemDay, boards) : null;
  const chestPop = chest && !nudge && !outcome && !lastCall && !climbToast && !bonusBanner && !hotToast && (
    <div className={`chest-pop ${chest.rarity} compact`} key={chest.id} aria-live="polite">
        <Icon
          name={chest.rarity === 'jackpot' ? 'chest-jackpot' : chest.rarity === 'epic' ? 'chest-epic' : chest.rarity === 'rare' ? 'chest-rare' : 'chest'}
          className="chest-box"
        />
        <strong>{chest.rarity === 'jackpot' ? 'JACKPOT!' : chest.rarity === 'epic' ? 'Epic chest!' : chest.rarity === 'rare' ? 'Rare chest!' : 'Lucky chest!'}</strong>
        <span className="chest-coins">
          +{chest.coins} <Icon name="coin" />
        </span>
      </div>
  );
  const missedWord = revealing && !falling && (
    <>
      {outcome === 'fell' && <span className="reveal-title">{gaveUp ? 'You gave up' : 'The tower fell!'}</span>}
      {/* A fall just short of the top says so: the closest calls are the ones worth another go. */}
      {outcome === 'fell' && !gaveUp && goal && goal - solvedCount <= 2 && (
        <span className="so-close">{goal - solvedCount === 1 ? 'That was the final floor!' : 'One floor from the top!'}</span>
      )}
      <span className="reveal-label">{outcome === 'skipped' ? 'Skipped — the word was' : 'The word was'}</span>
      <span className="answer-tiles" style={{ '--len': answer.length } as CSSProperties} aria-label={answer}>
        {[...answer].map((letter, i) => (
          <i key={i} style={{ '--i': i } as CSSProperties}>
            {letter}
          </i>
        ))}
      </span>
      <MeaningLine word={answer} />
      {nearMiss(answer, guesses[guesses.length - 1]) && <span className="near-miss">One letter away!</span>}
      {lostCombo && (
        <span className="combo-lost">
          <Icon name="flame" /> Combo lost
        </span>
      )}
    </>
  );
  const covered = paused || (duel && timeUp);
  const example = coaching && !guesses.length && !props.headStart && !powers.length ? OPENERS[answer.length] : undefined;
  return (
    <main className={`screen play ${kind}${duel ? ' duel' : ''}${frenzy ? ' frenzy' : ''}${low ? ' final-seconds' : ''}`}>
      <h1 className="sr-only">{duel ? 'Pass and play race' : daily ? (tower ? 'Daily tower' : 'Daily race') : props.endless ? 'Sky Climb' : tower ? 'Word tower' : `${minutes}-minute race`}</h1>
      {tower && <Sky altitude={altitude} />}
      <PlayScenery tower={tower} height={tower ? solvedCount : 0} styleId={props.towerStyle} />
      <header className="hud" inert={paused}>
        <button className="icon-btn pause-btn" onClick={pause} aria-label="Pause" aria-haspopup="dialog">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M9 6v12M15 6v12" />
          </svg>
        </button>

        {timed ? (
          <>
            <div className="race-mode">
              <Icon name={frenzy ? 'bolt' : 'flag-checkered'} />
              <span>{duel ? 'Duel' : frenzy ? '2× coins' : daily ? 'Daily race' : opponent?.source === 'friend' || opponent?.source === 'player' ? 'Duel' : 'Race'}</span>
            </div>
            <div className={`clock${low ? ' low' : ''}`} role="timer" aria-label="Time left">
              {clock(left)}
            </div>
            <span className="sr-only" role="status">
              {secondsLeft === 10 ? 'Ten seconds left!' : secondsLeft === FRENZY_SECONDS && !duel ? 'Double coins for the last 30 seconds!' : ''}
            </span>
          </>
        ) : (
          <div className="hud-mid">
            {props.endless ? (
              <FloorMeter
                goal={TIER_FLOORS}
                solved={solvedCount - tierBase}
                styleId={props.towerStyle}
                offset={tierBase}
                landing={outcome === 'solved'}
                bonus={TIER_FLOORS - 1}
                rival={bestInTier ? { label: props.endless.rival ?? 'Your best', score: bestInTier } : undefined}
                lengths={props.lengths?.slice(tierBase, tierBase + TIER_FLOORS)}
              />
            ) : (
              <FloorMeter
                goal={goal ?? TOWER_LENGTHS.length}
                solved={solvedCount}
                styleId={props.towerStyle}
                landing={outcome === 'solved' || outcome === 'top'}
                bonus={props.bonusFloor}
                rival={props.target?.rival ? props.target : undefined}
                personalGoal={props.personalGoal}
                lengths={props.lengths}
              />
            )}
            {props.lengths && !props.endless && <StarMeter stars={onCourse} />}
          </div>
        )}

        <div className="solved-count" aria-label={`${solvedCount} ${label}`}>
          <span key={solvedCount} className={solvedCount ? 'bump' : ''}>
            {solvedCount}
          </span>
          <small>{label}</small>
          {boardHard && <em className="hard-tag">HARD</em>}
        </div>
      </header>

      {timed && (
        <div className="timebar">
          <i className={low ? 'low' : ''} style={{ transform: `scaleX(${left / total})` }} />
        </div>
      )}
      {opponent && <RaceTrack solved={solvedCount} opponent={opponent} elapsedMs={total - left} durationMs={total} paused={paused} />}

      <section className={`board-wrap${covered ? ' hidden' : ''}`} aria-hidden={covered} inert={covered}>
        <div className="play-status">
          <p className="board-info">
            {tower ? (
              <>
                {props.levelLabel && <>{props.levelLabel} · </>}
                Floor <b>{floorNow}</b>
                {goal ? ` of ${goal}` : props.endless ? ` · tier ${tier}` : level > 1 ? ` · level ${level}` : ''} · {answer.length} letters
                {props.personalGoal && floorNow === props.personalGoal && props.bonusFloor !== floorNow - 1 && !outcome && <em className="bonus-floor"> · <Icon name="flag" /> goal</em>}
                {props.endless && floorNow % TIER_FLOORS === 0 && !outcome && (
                  <em className="bonus-floor">
                    {' '}
                    · <Icon name="chest-star" label="Chest floor" />
                  </em>
                )}
                {props.bonusFloor === floorNow - 1 && !outcome && <em className="bonus-floor">
                    {' '}
                    · <Icon name="star" /> {props.personalGoal === floorNow ? 'bonus + goal' : 'bonus'}
                  </em>}
                {(rows !== 6) && <em> · {rows} guesses</em>}
              </>
            ) : (
              <>
                Word <b>{boardNumber}</b>
                {!outcome && <> · {raceHint}</>}
              </>
            )}
            {!duel && comboNow > 1 && (
              <span className={`combo c${Math.floor(comboNow)}`} key={comboNow} aria-label={`Combo times ${comboNow}`}>
                <Icon name="flame" /> ×{comboNow}
              </span>
            )}
          </p>
          {showingTip && (
            <div className="power-intro" role="note">
              <span>{POWER_UPS.map(p => <Icon key={p.id} name={p.art} />)}</span>
              One free use each per {props.endless ? 'tier' : 'game'}
            </div>
          )}

          {/* For screen readers: what the last guess revealed, letter by letter. */}
          <p className="sr-only" aria-live="polite">
            {guesses.length > 0 && !outcome
              ? `${guessAnnouncement(guesses[guesses.length - 1], scoreGuess(guesses[guesses.length - 1], answer))}. ${rows - guesses.length} ${rows - guesses.length === 1 ? 'guess' : 'guesses'} left.`
              : ''}
          </p>
          <div className="toast-slot" aria-live="assertive">
            {nudge && !outcome ? (
              <div className="toast" key={nudge.id}>{nudge.text}</div>
            ) : outcome === 'top' ? (
              <div className="toast good big">
                <Icon name="trophy" /> {props.personalGoal === solvedCount ? 'Goal reached!' : 'Top of the tower!'}
                {chest && <span className="top-prize"><Icon name="chest" /> +{chest.coins} <Icon name="coin" /></span>}
              </div>
            ) : climbToast ? (
              <div className="toast climb" key={climbToast.id}>
                <Icon name={climbToast.art} /> {climbToast.text}
              </div>
            ) : outcome === 'solved' ? (
              <div className="toast good">
                {timed ? `${((lastBoard.ms ?? 0) / 1000).toFixed(1)}s!` : praiseFor(guesses.length, answer.length)}
                {duel ? (
                  <> · {lastBoard.guesses} {lastBoard.guesses === 1 ? 'guess' : 'guesses'}</>
                ) : (
                  <>
                    <span className="xp-pop">+{xpForBoard(lastBoard)} XP</span>
                    <span className="coin-pop">+{coinsForBoard(lastBoard)} <Icon name="coin" /></span>
                  </>
                )}
              </div>
            ) : lastCall ? (
              <div className="toast last" key={lastCall}>
                Last guess!
              </div>
            ) : hotToast ? (
              <div className="toast hot">
                {props.hotStreak ? <Icon name="flame" /> : null}
                {props.boosted ? <Icon name="broom" /> : null} {props.hotStreak && props.boosted ? '' : props.hotStreak ? 'Hot streak! ' : 'Head start! '}
                {props.headStart} letters swept
              </div>
            ) : bonusBanner ? (
              <div className="toast bonus" key={bonusBanner}>
                <Icon name="bolt" /> {bonusBanner}
              </div>
            ) : playable && !draft && guesses.length > 0 && known.size === answer.length - 1 && !showingTip ? (
              <div className="toast reuse-tip">One left! Tap a guess to edit.</div>
            ) : null}
          </div>
          {chestPop}
        </div>

        <div
          className="board"
          ref={boardRef}
          key={boardNumber}
          style={{ '--len': answer.length, '--rows': rows } as CSSProperties}
          role="group"
          aria-label={`Word ${boardNumber}, ${answer.length} letters`}
        >
          {Array.from({ length: rows }, (_, r) => {
            const guess = guesses[r];
            const isDraft = r === guesses.length && !outcome;
            const letters = guess ?? (isDraft ? draft : '');
            const marks = guess ? scoreGuess(guess, answer) : null;
            const won = (outcome === 'solved' || outcome === 'top') && r === guesses.length - 1;
            return (
              <div
                role="group"
                aria-label={guess ? `Guess ${r + 1}: ${guess.toUpperCase()}` : isDraft ? `Typing: ${draft.toUpperCase() || 'empty'}` : undefined}
                className={`row${won ? ' won' : ''}${isDraft && lastGuess ? ' last' : ''}${isDraft && nudge && !nudge.text.startsWith('Letter') ? ' shake' : ''}${r === baseRows ? ' bonus' : ''}${r >= 6 && !letters && !(isDraft && nudge) ? ` rising${r === baseRows ? ' fast' : ''}` : ''}`}
                key={isDraft && nudge ? `shake-${nudge.id}` : r}
              >
                {Array.from({ length: answer.length }, (_, i) => {
                  const ghost = isDraft && !letters[i] && known.has(i) ? answer[i] : '';
                  const cls = marks ? marks[i] : letters[i] ? 'filled' : ghost ? 'ghost' : isDraft ? 'open' : '';
                  if (isDraft && letters[i]) return (
                    <button key={i} type="button" className={`tile filled${editing === i ? ' editing' : ''}`}
                      aria-label={`Replace ${letters[i].toUpperCase()} at position ${i + 1}`}
                      aria-pressed={editing === i} onClick={e => {
                        if (!playable || expired(elapsed())) return;
                        e.currentTarget.blur();
                        setNudge(null);
                        setEditing(editing === i ? null : i);
                      }}>{letters[i]}</button>
                  );
                  return (
                    <div key={i} className={`tile ${cls}${isDraft && editing === null && i === letters.length ? ' cursor' : ''}`} style={{ '--i': i } as CSSProperties}>
                      {letters[i] || ghost}
                    </div>
                  );
                })}
                {guess && playable && !draft && (
                  <button className="reuse-guess" aria-label={`Reuse ${guess.toUpperCase()} and edit a letter`}
                    aria-keyshortcuts={r === guesses.length - 1 ? 'ArrowUp' : undefined}
                    onClick={e => {
                      const rect = e.currentTarget.getBoundingClientRect();
                      const pos = Math.floor((e.clientX - rect.left) * guess.length / rect.width);
                      e.currentTarget.blur();
                      reuse(guess, e.detail && pos >= 0 && pos < guess.length ? pos : undefined);
                    }} />
                )}
              </div>
            );
          })}
          {(outcome === 'solved' || outcome === 'top') && <Burst big={outcome === 'top'} />}
          {outcome === 'solved' && (
            <button
              type="button" className={`advance-board${guesses.length > rows / 2 ? ' above' : ''}`}
              onClick={dealNext} aria-keyshortcuts="Enter"
            >
              {gem?.justFound && <b className="gem-catch"><Icon name="gem" /> Gem {gem.count}/{GEM_GOAL}</b>}
              <span>
                {tower ? `Next · ${nextLength} letters` : 'Next word'}
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l6 6-6 6M13 6l6 6-6 6" /></svg>
              </span>
            </button>
          )}
        </div>

        {falling && <Collapse floors={boards.filter(b => b.solved).slice(-6).map(b => b.word)} missed={answer} />}

        {missedWord && (canContinue ? (
          <div className="reveal fell has-offer" role="group" aria-label="Climb options" aria-live="polite">
            {missedWord}
            <div className="continue-offer">
              <button className="btn primary" onClick={keepClimbing}>
                Keep climbing · <Icon name="coin" /> {CONTINUE_PRICE}
              </button>
              <small>{props.lengths && !props.endless ? 'Once per climb · −1 star (min 1)' : 'Once per climb'}</small>
              <button className="finish-climb" onClick={() => finish()}>See results</button>
            </div>
          </div>
        ) : (
          <button className={`reveal${outcome === 'fell' ? ' fell' : ''}`} onClick={dealNext} aria-live="assertive">
            {missedWord}
            <span className="reveal-hint">{outcome === 'fell' ? 'Tap to see your tower' : 'Tap or type to keep going'}</span>
          </button>
        ))}

        {(count > 0 || showGo) && (
          <div className="countdown" aria-live="assertive">
            <div className="start-lights" aria-hidden="true">
              {[3, 2, 1].map((n) => <i key={n} className={!count ? 'green' : n >= count ? 'lit' : ''} />)}
            </div>
            <span key={count} className={count === 0 ? 'go' : ''}>
              {count || 'GO!'}
            </span>
          </div>
        )}
      </section>

      <div className={`subbar${oneShot ? ' solo' : ''}`} inert={covered}>
        {duel && <span className="duel-rule">Fewer guesses break a tie</span>}
        <div className={`powers${refilled ? ' refill' : ''}`} role="group" aria-label={`Power-ups, one of each per ${props.endless ? 'tier' : 'game'}`} hidden={noPowers}>
          {POWER_UPS.map((p) => {
            const used = powersLeft(p.id) <= 0;
            const gone = used && (noPowers || uses(bought, p.id) >= free);
            const forSale = used && !gone;
            return (
              <button
                key={p.id}
                className={`power${gone ? ' spent' : ''}${forSale ? ' for-sale' : ''}${lastGuess && !used && canUse[p.id] ? ' suggest' : ''}`}
                onClick={() => applyPower(p.id)}
                disabled={noPowers || gone || !playable || !canUse[p.id] || (forSale && !canBuy(p.id))}
                aria-label={`${forSale ? `${POWER_PRICE} coins for another ` : ''}${p.name}: ${p.help}${gone ? ' (used)' : ''}`}
                title={p.help}
              >
                <Icon name={p.art} className="power-icon" />
                <span className="power-name">
                  {forSale ? (
                    <>
                      <Icon name="coin" />
                      {POWER_PRICE}
                    </>
                  ) : (
                    p.name
                  )}
                </span>
              </button>
            );
          })}
        </div>
        {!oneShot && (
          <button className="skip" onClick={skip} disabled={!playable}>
            Skip
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 6l6 6-6 6M13 6l6 6-6 6" />
            </svg>
          </button>
        )}
      </div>

      {coaching && (
        <div className="coach" role="note" aria-live="polite" aria-hidden={covered} inert={covered}>
          <Icon name={guesses.length >= 2 ? 'buddy-cheer' : 'buddy'} className="coach-buddy" key={Math.min(guesses.length, 2)} />
          <span className="coach-text">
            {draft.length === answer.length && !guesses.length ? (
              <span className="coach-opener">
                <b>{editing !== null ? 'Choose a new letter.' : 'Ready? Press GO.'}</b>
                <span>{editing !== null ? 'Or tap it again to cancel.' : 'Tap a tile to change a letter.'}</span>
              </span>
            ) : example ? (
              <span className="coach-opener">
                <b>Find the hidden word.</b>
                <span>Type {answer.length} letters, then <span className="coach-go">GO</span>.</span>
              </span>
            ) : guesses.length === 0 ? (
              <>
                <b>Find the hidden word.</b>
                <span>Type a {answer.length}-letter word and press <span className="coach-go">GO</span>.</span>
              </>
            ) : (
              <ClueExamples guess={guesses[guesses.length - 1]} answer={answer} />
            )}
          </span>
          {example && !draft && (
            <button type="button" className="example-word" disabled={!playable}
              aria-label={`Try ${example.toUpperCase()} without submitting`}
              onClick={() => {
                if (!playable || expired(elapsed())) return;
                setNudge(null);
                sfx.tap();
                setDraft(example);
              }}>
              Try {example.toUpperCase()}
            </button>
          )}
        </div>
      )}

      <div className="keyboard" inert={covered || outcome === 'fell'}>
        {KEY_ROWS.map((row) => (
          <div className="key-row" key={row}>
            {[...row].map((k) => {
              const key = k === '+' ? 'enter' : k === '-' ? 'back' : k;
              return (
                <button
                  key={key}
                  className={`key ${key.length > 1 ? `wide ${key}${key === 'enter' && draft.length === answer.length ? ' ready' : ''}` : `letter ${keyMarks.get(key) ?? ''}${hotSwept.includes(key) ? ' hot' : ''}`}`}
                  data-k={key.length === 1 ? key : undefined}
                  aria-label={key === 'back' ? 'Backspace' : key === 'enter' ? (timed && revealing ? 'Next' : 'Go') :
                    key + (keyMarks.has(key) ? ', ' + ({hit: 'right spot', near: 'wrong spot', miss: 'ruled out'})[keyMarks.get(key)!] : '')}
                  onClick={(e) => { if (e.detail === 0) press(key); }}
                  onLostPointerCapture={key === 'back' ? stopErasing : undefined}
                  onPointerDown={(e) => {
                    if (e.button !== 0) return;
                    e.preventDefault();
                    stopErasing();
                    if (key === 'back') holdBackspace(e.currentTarget, e.pointerId);
                    press(key);
                  }}
                >
                  {key === 'enter' ? (
                    timed && revealing ? <span className="next-key">Next</span> : 'GO'
                  ) : key === 'back' ? (
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M9 5h11v14H9l-6-7zM12 9.5l5 5M17 9.5l-5 5" />
                    </svg>
                  ) : (
                    key
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </div>
      {paused && (
        <div className="pause-sheet" role="dialog" aria-modal="true" aria-labelledby="pause-title">
          <div className="pause-card" ref={pauseCard}>
            {raceExit ? (
              <>
                <h2 id="pause-title">{raceExit === 'daily' ? 'End today’s race?' : raceExit === 'finish' ? 'End this turn?' : 'Exit the duel?'}</h2>
                <p className="muted">
                  {raceExit === 'daily'
                    ? `You have ${clock(left)} left. Ending now locks in your score of ${solvedCount} and uses today’s only race.`
                    : raceExit === 'finish'
                    ? `You'll finish with ${solvedCount} ${solvedCount === 1 ? 'word' : 'words'} solved and give up the remaining ${clock(left)}.`
                    : 'Both turns will be lost. You can start a fresh duel from Race.'}
                </p>
                <button key="cancel" className="btn primary" onClick={unpause} autoFocus>Keep playing</button>
                <button className="btn secondary" onClick={raceExit === 'quit' ? onQuit : endNow}>
                  {raceExit === 'daily' ? 'End daily race' : raceExit === 'finish' ? 'End turn' : 'Exit duel'}
                </button>
              </>
            ) : confirmGiveUp ? (
              <>
                <h2 id="pause-title">{daily ? "Give up today's tower?" : 'End this climb?'}</h2>
                <p className="muted">
                  Your climb ends at floor {solvedCount + 1}
                  {goal ? ` of ${goal}` : ''} and you'll see the word.
                  {daily
                    ? props.shieldReady
                      ? ' A shield will be used to keep your streak.'
                      : ' Your streak resets — a new tower goes up tomorrow.'
                    : props.hotStreak
                      ? ` Your hot streak of ${props.hotStreak} ends.`
                      : ''}
                </p>
                <button key="resume-climb" className="btn primary" onClick={unpause} autoFocus>Keep climbing</button>
                <button className="btn secondary" onClick={giveUp}>Give up</button>
              </>
            ) : (
              <>
                <h2 id="pause-title">Paused</h2>
                <p className="muted">
                  {timed
                    ? daily
                      ? `Clock stopped at ${clock(left)}. Save your race and finish it any time today.`
                      : `Clock stopped at ${clock(left)}. The board stays hidden until you're back.`
                    : daily
                      ? 'Your climb is saved after every guess. Come back any time today.'
                      : onSave
                        ? 'No clock, and your climb is saved. Come back to it any time.'
                        : props.hotStreak
                          ? `No clock on this climb. Leaving ends your hot streak of ${props.hotStreak}.`
                          : 'No clock on this climb. Take your time.'}
                </p>
                {tower && (
                  <div className="paused-clues" role="note" aria-label="Tile guide">
                    <span><i className="tile hit">A</i> stays</span>
                    <span><i className="tile near">B</i> moves</span>
                    <span><i className="tile miss">C</i> absent</span>
                  </div>
                )}
                <button className="btn primary big" onClick={unpause} autoFocus>
                  Resume
                </button>
                {duel ? (
                  <>
                    <button className="btn secondary" onClick={() => setRaceExit('finish')}>End turn</button>
                    <button className="btn link" onClick={() => setRaceExit('quit')}>Exit duel</button>
                  </>
                ) : timed && daily && onSave ? (
                  <>
                    <button className="btn secondary" onClick={onQuit}>Save &amp; leave</button>
                    <button className="btn link danger-link" onClick={() => setRaceExit('daily')}>End race &amp; see results</button>
                  </>
                ) : timed ? (
                  <>
                    <button className="btn secondary" onClick={endNow}>End game &amp; see results</button>
                    <button className="btn link" onClick={onQuit}>Quit without saving</button>
                  </>
                ) : (
                  <>
                    {onSave ? (
                      <button className="btn secondary" onClick={onQuit}>
                        Save &amp; leave
                      </button>
                    ) : (
                      <button className="btn secondary" onClick={() => setConfirmGiveUp(true)}>
                        End climb &amp; see results
                      </button>
                    )}
                    {onSave && oneShot && !outcome && (
                      <button className="btn link danger-link" onClick={() => setConfirmGiveUp(true)}>
                        {daily ? "Give up today's tower" : 'End climb & see results'}
                      </button>
                    )}
                    {!onSave && (
                      <button className="btn link" onClick={onQuit}>
                        Quit without saving
                      </button>
                    )}
                  </>
                )}
                <button className="sound-row" onClick={props.onToggleSound} aria-pressed={props.sound}>
                  <span>Sound</span>
                  <i className={props.sound ? 'on' : ''} aria-hidden="true" />
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </main>
  );
}

function ClueExamples({ guess, answer }: { guess: string; answer: string }) {
  const clues = guessGuide(guess, scoreGuess(guess, answer));
  return (
    <>
      {clues.map(({ letters, mark, hint }) => (
        <span key={mark}>
          {[...letters].map(letter => <i className={`tile ${mark}`} key={letter}>{letter}</i>)}
          {hint}
        </span>
      ))}
    </>
  );
}

interface FloorMeterProps {
  goal: number;
  solved: number;
  bonus?: number;
  personalGoal?: number;
  rival?: { label: string; score: number };
  lengths?: readonly number[];
  styleId?: string;
  offset?: number;
  landing?: boolean;
}

/** The same bricks and order that the player will see on their finished tower. */
function FloorMeter({ goal, solved, bonus, rival, personalGoal, lengths, styleId, offset = 0, landing }: FloorMeterProps) {
  const theme = styleOf(styleId);
  const floors = Array.from({ length: goal }, (_, i) => {
    const n = i + 1;
    const style = {
      '--floor': theme.bricks[(offset + i) % theme.bricks.length],
      '--edge': theme.lips[(offset + i) % theme.lips.length],
      '--w': lengths?.[i] ?? TOWER_LENGTHS[i % TOWER_LENGTHS.length],
      '--i': i,
    } as CSSProperties;
    const phase = i < solved ? 'built' : i === solved ? 'now' : 'waiting';
    const step = phase + (landing && n === solved ? ' landing' : '');
    const target = rival?.score === n || personalGoal === n;
    return { n, step, style, target, star: i === bonus };
  });
  const label = [
    `${solved} of ${goal} floors`,
    personalGoal && (solved >= personalGoal ? 'goal reached' : `goal on floor ${personalGoal}`),
    rival && `${rival.label} reached floor ${offset + rival.score}`,
    bonus !== undefined && `bonus on floor ${offset + bonus + 1}`,
  ].filter(Boolean).join(', ');
  return (
    <div className="floor-meter" role="img" aria-label={label}>
      <span className="mini-stack" aria-hidden="true">
        {floors.map(({ n, step, style }) => <b key={n} className={step} style={style} />)}
        <Icon name={solved === goal ? 'crown' : 'flag'} className="mini-peak" />
      </span>
      <span className="floor-steps" aria-hidden="true">
        {floors.map(({ n, step, style, target, star }) => (
          <i
            key={n}
            className={`${step}${star ? ' star' : ''}${target ? ' rival' : ''}`}
            title={`Floor ${n + offset} · ${lengths?.[n - 1] ?? TOWER_LENGTHS[n - 1]} letters${star ? ' · bonus' : ''}${target ? ' · goal' : ''}`}
            style={style}
          >
            {n <= solved ? <Check /> : n}
          </i>
        ))}
      </span>
    </div>
  );
}

/** A level's stars as the climb goes: each one drops out as it's lost. */
function StarMeter({ stars }: { stars: number }) {
  return (
    <span className="star-meter" role="img" aria-label={`On course for ${stars} ${stars === 1 ? 'star' : 'stars'}`}>
      {[1, 2, 3].map((n) => (
        <Icon key={n} name={n <= stars ? 'star' : 'star-empty'} className={n <= stars ? 'on' : 'lost'} />
      ))}
    </span>
  );
}

const COLLAPSE_COLORS = ['mint', 'sun', 'orange', 'pink', 'violet', 'sky', 'mint', 'sun'];

/**
 * The tower falls: the floors you built, stacked with their words and the word
 * that beat you on top, get knocked, wobble, and tumble down in a heap.
 */
function Collapse({ floors, missed }: { floors: string[]; missed: string }) {
  const stack = [...floors, missed];
  useEffect(() => {
    // The crash lands as the floors hit the ground.
    const t = setTimeout(() => sfx.crash(), 720);
    return () => clearTimeout(t);
  }, []);
  return (
    <div className="collapse" aria-hidden="true">
      <div className="collapse-stack">
        {stack
          .map((word, i) => {
            const top = i === stack.length - 1;
            // Higher floors fall first and further, alternating sides.
            const side = i % 2 ? 1 : -1;
            // Floors count from the ground: the higher up, the further it falls.
            const height = i + 1;
            return (
              <div
                key={i}
                className={`cfloor ${top ? 'missed' : COLLAPSE_COLORS[i % COLLAPSE_COLORS.length]}`}
                style={
                  {
                    // Land in a heap: each floor drops to the ground, skewed to one side.
                    '--dx': `${side * (12 + height * 16)}px`,
                    '--fall': `calc(${height - 1} * (var(--cf-h) + 0.2rem) - ${Math.min(height - 1, 3) * 0.35}rem)`,
                    '--rot': `${side * Math.min(80, 8 + height * 11)}deg`,
                    '--delay': `${0.47 + (stack.length - 1 - i) * 0.05}s`,
                  } as CSSProperties
                }
              >
                {[...word].map((letter, j) => (
                  <i key={j} style={{ '--j': j, '--s': j % 2 ? 1 : -1 } as CSSProperties}>
                    {letter}
                  </i>
                ))}
              </div>
            );
          })
          .reverse()}
      </div>
      <span className="collapse-ground" />
      <span className="collapse-dust" />
    </div>
  );
}

const SPARKS = ['#2be0ae', '#ffd84d', '#ff5fa2', '#ffffff', '#7fd4ff', '#ffab2e'];

/** A pop of sparks from the board on a solve. */
function Burst({ big }: { big: boolean }) {
  const n = big ? 28 : 14;
  return (
    <div className={`burst${big ? ' big' : ''}`} aria-hidden="true">
      {Array.from({ length: n }, (_, i) => {
        const angle = (i / n) * Math.PI * 2;
        const dist = (big ? 9 : 6) + (i % 3) * 1.5;
        return (
          <i
            key={i}
            style={
              {
                '--x': `${Math.cos(angle) * dist}rem`,
                '--y': `${Math.sin(angle) * dist}rem`,
                background: SPARKS[i % SPARKS.length],
              } as CSSProperties
            }
          />
        );
      })}
    </div>
  );
}

const clamp01 = (n: number) => Math.max(0, Math.min(1, n));

/**
 * The sky behind a tower: day at the bottom, sunset halfway, a starry night
 * near the top. Layers cross-fade as you climb.
 */
function Sky({ altitude }: { altitude: number }) {
  const dusk = Math.max(0, 1 - Math.abs(altitude - 0.5) * 2.2);
  const night = clamp01((altitude - 0.55) * 2.4);
  // The sun warms to orange as you near halfway, then sets (never a faint ghost of itself on a
  // floor you might spend a while on); the moon comes up a floor or two later.
  const setting = clamp01((altitude - 0.2) / 0.25);
  const sun = clamp01((0.53 - altitude) / 0.08);
  const moon = clamp01((altitude - 0.62) / 0.1);
  return (
    <div className="skybox" aria-hidden="true">
      <i className="sky-dusk" style={{ opacity: dusk }} />
      <i className="sky-night" style={{ opacity: night }} />
      <i className="sky-stars" style={{ opacity: night }} />
      <i
        className="sky-sun"
        style={{
          opacity: sun,
          transform: `translateY(${(1 - sun) * 6}vh)`,
          '--set': setting,
        } as CSSProperties}
      >
        <Icon name="sun" />
        <Icon name="sun-set" className="set" />
      </i>
      <i className="sky-moon" style={{ opacity: moon, transform: `translateY(${(1 - moon) * 5}vh)` }}>
        <Icon name="moon" />
      </i>
      <i className="sky-cloud one" style={{ opacity: Math.max(0, 1 - altitude * 1.6) }} />
      <i className="sky-cloud two" style={{ opacity: Math.max(0, 0.8 - altitude * 1.6) }} />
    </div>
  );
}
