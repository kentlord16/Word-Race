import type { Result } from './game';
import type { Saved } from './store';

// A compact share-card silhouette. No answers, player names, guesses or links.
export interface TowerPrint {
  widths: number[];
  fallen?: number;
  goal?: number;
  daily?: number;
  past?: number;
  level?: number;
  stars?: number;
  endless?: boolean;
  aided: boolean;
  continued: boolean;
}

export function printOf(r: Result): TowerPrint {
  return {
    widths: r.boards.filter(b => b.solved).map(b => b.word.length),
    fallen: r.boards.find(b => !b.solved && !b.forgiven)?.word.length,
    goal: r.endless ? undefined : r.floors?.length, daily: r.daily, past: r.past, level: r.level,
    stars: r.stars, endless: !!r.endless, aided: !!r.powers.length,
    continued: r.boards.some(b => b.forgiven),
  };
}

const width = (w: number) => Number.isInteger(w) && w >= 3 && w <= 10;
export function readPrint(p?: TowerPrint): TowerPrint | undefined {
  if (!p || !Array.isArray(p.widths) || !p.widths.every(width) ||
      (p.fallen !== undefined && !width(p.fallen)) ||
      (p.goal !== undefined && (!Number.isInteger(p.goal) || p.goal < 1 || p.goal > 20)) ||
      [p.daily, p.past, p.level, p.stars].some(n => n !== undefined && (!Number.isSafeInteger(n) || n < 0))) return;
  return p;
}

export function previewTower(saved: Pick<Saved, 'towerPrint' | 'dailyTower'>) {
  const daily = saved.dailyTower;
  const previous = readPrint(saved.towerPrint) ?? (daily?.done && Array.isArray(daily.boards) &&
    daily.boards.every(b => b && typeof b.word === 'string') && Array.isArray(daily.powers)
    ? readPrint(printOf({ ...daily, kind: 'tower', daily: daily.day, seed: '', minutes: null })) : undefined);
  const p: TowerPrint = previous ?? { widths: [3, 4, 5, 6, 7, 8, 9], aided: false, continued: false };
  const result: Result = {
    kind: 'tower', seed: '', minutes: null, daily: p.daily, past: p.past,
    level: p.level, stars: p.stars, endless: p.endless,
    floors: p.goal ? Array<number>(p.goal).fill(3) : undefined,
    powers: p.aided ? ['letter'] : [],
    boards: p.widths.map(w => ({ word: ' '.repeat(w), solved: true, guesses: 1 })),
  };
  if (p.continued) result.boards.push({ word: '', forgiven: true, solved: false, guesses: 0 });
  if (p.fallen) result.boards.push({ word: ' '.repeat(p.fallen), solved: false, guesses: 0 });
  return { result, sample: !previous };
}
