import { checkedSplits, paceAt, type RaceOpponent } from './racePace';

const WINDOW_MS = 10_000;

interface Cue {
  value: string;
  caption: 'target' | 'to catch' | 'to lead' | 'to pass' | 'ahead' | 'level';
  /** A stable phrase for the live region, never a ticking second clock. */
  spoken: string;
  window?: number;
}

/** Measure the gap in completed solves. A lead is provisional until time runs out. */
export function paceFeedback(solved: number, opponent: RaceOpponent, elapsedMs: number, durationMs: number) {
  const goal = opponent.solved;
  const splits = checkedSplits(opponent.splits, goal, durationMs);
  const moving = !!splits?.length;
  const elapsed = Math.min(durationMs, Math.max(0, elapsedMs));
  const position = paceAt(opponent, elapsed, durationMs);
  const other = Math.floor(position);
  const gap = solved - other;
  const next = splits?.[other];
  const left = next === undefined ? 0 : next - elapsed;
  let cue: Cue;

  // Only show a short chase window while tied. Leave the final countdown to the main timer.
  if (gap === 0 && elapsed > 0 && durationMs - elapsed > WINDOW_MS && left > 0 && left <= WINDOW_MS) {
    cue = {
      value: `${Math.ceil(left / 1000)}s`, caption: 'to lead', window: left / WINDOW_MS,
      spoken: 'Tied. Ten seconds or less to lead.',
    };
  } else if (!solved && goal && (!moving || !other)) {
    cue = { value: String(goal), caption: 'target', spoken: '' };
  } else if (gap > 0) {
    cue = { value: String(gap), caption: 'ahead', spoken: `${gap} ahead.` };
  } else if (gap < 0) {
    cue = { value: String(-gap), caption: 'to catch', spoken: `${-gap} to catch up.` };
  } else if (elapsed === durationMs) {
    cue = { value: String(solved), caption: 'level', spoken: 'Level on words.' };
  } else if (other === goal) {
    cue = { value: '1', caption: 'to pass', spoken: 'One more word to pass the final score.' };
  } else {
    cue = { value: '1', caption: 'to lead', spoken: 'Level on words. One more to lead.' };
  }

  const description = moving
    ? `You solved ${solved}. ${opponent.label} solved ${other} of ${goal}.`
    : `You solved ${solved}. ${opponent.label} finished with ${goal}.`;
  return { moving, other, position, cue, description: cue.spoken ? `${description} ${cue.spoken}` : description };
}

/** One checkpoint per word on typical races. Thin the markers on crowded tracks. */
export function wordMarkers(solved: number, goal: number) {
  const distance = Math.max(solved, goal, 1);
  const step = Math.ceil(distance / 9);
  const marks: number[] = [];
  for (let i = step; i < distance; i += step) {
    if (i !== goal) marks.push(i); // The finish line already marks the target after a pass.
  }
  return marks;
}
