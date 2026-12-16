// Daily missions: three small goals a day, the same for everyone, each paying
// coins when claimed, plus a bonus for clearing all three.
import { type Result, goalOf, scoreOf } from './game';
import type { ArtName } from './art';

export interface MissionDef {
  id: string;
  icon: string;
  /** The rendered icon shown in the app. */
  art: ArtName;
  /** Goals to choose from, easiest first. */
  goals: number[];
  text: (goal: number) => string;
  /** What one game adds toward the goal. */
  measure: (r: Result) => number;
  /** 'sum' adds each game's amount; 'max' keeps the best single game. */
  mode: 'sum' | 'max';
}

const solved = (r: Result) => r.boards.filter((b) => b.solved);

export const MISSIONS: MissionDef[] = [
  { id: 'words', art: 'star', icon: '📝', goals: [8, 12, 18], mode: 'sum', text: (n) => `Solve ${n} words`, measure: (r) => solved(r).length },
  {
    id: 'combo',
    art: 'flame',
    icon: '🔥',
    goals: [2, 3],
    mode: 'max',
    text: (n) => `Hit a ×${n} combo`,
    measure: (r) => Math.max(0, ...solved(r).map((b) => b.combo ?? 1)),
  },
  {
    id: 'long',
    art: 'tiles',
    icon: '📏',
    goals: [1, 2],
    mode: 'sum',
    text: (n) => (n === 1 ? 'Solve a word of 7+ letters' : `Solve ${n} words of 7+ letters`),
    measure: (r) => solved(r).filter((b) => b.word.length >= 7).length,
  },
  {
    id: 'chests',
    art: 'chest',
    icon: '🎁',
    goals: [1, 2],
    mode: 'sum',
    text: (n) => (n === 1 ? 'Open a lucky chest' : `Open ${n} lucky chests`),
    measure: (r) => r.boards.filter((b) => b.chest).length,
  },
  {
    id: 'quick',
    art: 'bolt',
    icon: '⚡',
    goals: [2, 4],
    mode: 'sum',
    text: (n) => `Solve ${n} words in 2 guesses or fewer`,
    measure: (r) => solved(r).filter((b) => b.guesses <= 2).length,
  },
  {
    id: 'pure',
    art: 'medal',
    icon: '💪',
    goals: [1],
    mode: 'sum',
    text: () => 'Solve 4+ words in a game with no power-ups',
    measure: (r) => (solved(r).length >= 4 && r.powers.length === 0 ? 1 : 0),
  },
  {
    id: 'race',
    art: 'trophy',
    icon: '🏁',
    goals: [5, 7],
    mode: 'max',
    text: (n) => `Solve ${n} words in one race`,
    measure: (r) => (r.kind === 'race' ? scoreOf(r).solved : 0),
  },
  {
    id: 'floor',
    art: 'tower',
    icon: '🏗️',
    goals: [4, 6],
    mode: 'max',
    text: (n) => `Climb ${n} floors in one tower`,
    measure: (r) => (r.kind === 'tower' ? scoreOf(r).solved : 0),
  },
  {
    id: 'levels',
    art: 'city',
    icon: '🏙️',
    goals: [1, 2],
    mode: 'sum',
    text: (n) => (n === 1 ? 'Clear a Tower City level' : `Clear ${n} Tower City levels`),
    measure: (r) => (r.level && scoreOf(r).solved >= goalOf(r) ? 1 : 0),
  },
  {
    id: 'three-stars',
    art: 'sparkle',
    icon: '✨',
    goals: [1],
    mode: 'sum',
    text: () => 'Earn 3 stars on a Tower City level',
    measure: (r) => (r.level && (r.stars ?? 0) >= 3 ? 1 : 0),
  },
];

export const MISSIONS_PER_DAY = 3;
export const ALL_DONE_BONUS = 100;

export interface DayMission {
  id: string;
  goal: number;
  reward: number;
}

function rng(seed: number) {
  let a = seed * 2654435761;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Today's three missions: picked by the day number, so everyone gets the same ones. */
export function missionsFor(day: number): DayMission[] {
  const random = rng(day + 7919);
  const pool = [...MISSIONS];
  const picked: DayMission[] = [];
  while (picked.length < MISSIONS_PER_DAY) {
    const def = pool.splice(Math.floor(random() * pool.length), 1)[0];
    const tier = Math.floor(random() * def.goals.length);
    picked.push({ id: def.id, goal: def.goals[tier], reward: 40 + 30 * tier });
  }
  return picked;
}

export const defOf = (id: string) => MISSIONS.find((m) => m.id === id)!;

export interface MissionState {
  day: number;
  progress: number[];
  claimed: boolean[];
  bonusClaimed: boolean;
}

export const freshMissions = (day: number): MissionState => ({
  day,
  progress: Array(MISSIONS_PER_DAY).fill(0),
  claimed: Array(MISSIONS_PER_DAY).fill(false),
  bonusClaimed: false,
});

/** Fold a finished game into today's missions; returns the new state and which missions it completed. */
export function addToMissions(state: MissionState, result: Result): [MissionState, number[]] {
  const list = missionsFor(state.day);
  const completed: number[] = [];
  const progress = list.map((m, i) => {
    const def = defOf(m.id);
    const before = state.progress[i] ?? 0;
    const amount = def.measure(result);
    const after = def.mode === 'sum' ? before + amount : Math.max(before, amount);
    if (before < m.goal && after >= m.goal) completed.push(i);
    return Math.min(after, m.goal);
  });
  return [{ ...state, progress }, completed];
}

export const isDone = (state: MissionState, i: number) => state.progress[i] >= missionsFor(state.day)[i].goal;
export const allClaimed = (state: MissionState) => state.claimed.every(Boolean);
