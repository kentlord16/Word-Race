import { type Result, unit } from './game';
import { type RaceOpponent, racePace, raceSplits, checkedSplits } from './racePace';

/** A snapshot only of the players who chose to post a Daily Race result. */
export interface RaceField {
  rank: number;
  total: number;
}

export function clockText(ms: number) {
  const seconds = Math.floor(ms / 1000);
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
}

/** A countdown should still read 0:01 with a fraction of a second to play. */
export function countdownText(ms: number) {
  return clockText(Math.ceil(Math.max(0, ms) / 1000) * 1000);
}

/** Keep shared cards anonymous by default. A challenge can contain another player's nickname. */
const PUBLIC_NAMES = { friend: 'Friend', player: 'Rival', best: 'Prior best', pace: 'Pace car' };

export function raceChart(result: Result, opponent?: RaceOpponent, field?: RaceField) {
  const minutes = result.minutes ?? 3;
  const duration = minutes * 60_000;
  const rival = opponent ?? racePace(minutes, result.seed);
  const solved = result.boards.filter(b => b.solved);
  const times = solved.map(b => b.ms).filter((t): t is number => t !== undefined && t > 0 && Number.isFinite(t));
  const fastest = times.length && times.length === solved.length ? Math.min(...times) : 0;
  const stop = result.endedEarly
    ? result.elapsedMs && result.elapsedMs > 0 && result.elapsedMs <= duration ? result.elapsedMs : 0
    : duration;
  // Never reconstruct splits from per-board times. Those exclude gaps between words.
  const splits = stop ? checkedSplits(raceSplits(result), solved.length, stop) : undefined;
  const other = checkedSplits(rival.splits, rival.solved, duration);
  const rank = result.daily && !result.endedEarly && field && Number.isSafeInteger(field.rank) && Number.isSafeInteger(field.total)
    && field.rank >= 1 && field.rank <= field.total
    ? field.total === 1 ? 'First score posted' : `#${field.rank.toLocaleString('en-US')} of ${field.total.toLocaleString('en-US')} posted scores`
    : '';
  return {
    duration, stop, solved: solved.length, splits, rival, other, rank,
    publicName: rival.source === 'player' && rank ? 'Top rival' : PUBLIC_NAMES[rival.source],
    pace: stop ? `${(solved.length * 60_000 / stop).toFixed(1)} words/min` : '',
    fastest: fastest ? fastest < 100 ? '<0.1s' : `${(fastest / 1000).toFixed(1)}s` : '',
  };
}

export type RaceChart = ReturnType<typeof raceChart>;

/** A solve is a discrete event. Don't give either racer points between solves. */
export function raceFrame(chart: RaceChart, at: number) {
  const elapsed = Math.max(0, Math.min(at, chart.duration));
  const count = (times: number[] | undefined, total: number) => {
    if (!times) return total;
    const next = times.findIndex(t => t > elapsed);
    return next < 0 ? total : next;
  };
  const you = count(chart.splits, chart.solved);
  const rival = count(chart.other, chart.rival.solved);
  return { elapsed, you, rival, clock: clockText(elapsed) };
}

export type RaceFrame = ReturnType<typeof raceFrame>;

/** Used by the clipboard fallback too. No answers or other people's names leave the game. */
export function raceSummary(result: Result, opponent?: RaceOpponent, field?: RaceField) {
  const chart = raceChart(result, opponent, field);
  const other = { pace: 'the pace car', friend: 'a friend', best: 'my prior best', player: chart.rank ? 'the top rival' : 'my rival' }[chart.rival.source];
  return [
    `${unit('race', chart.solved)} vs. ${chart.rival.solved} for ${other}`,
    result.endedEarly && (chart.stop ? `Stopped at ${clockText(chart.stop)}` : 'Ended early'),
    chart.pace,
    chart.fastest && `Fastest ${chart.fastest}`,
    splitGap(chart),
    chart.rank,
  ].filter(Boolean).join(' · ');
}

/** Show the current lead. Compare split times only when both scores match. */
export function splitGap(chart: RaceChart, elapsed = chart.duration) {
  const { splits, other } = chart;
  if (!splits || !other) return '';
  const { you, rival } = raceFrame(chart, elapsed);
  if (you !== rival) return unit('race', Math.abs(you - rival)) + (you > rival ? ' ahead' : ' behind');
  const n = you;
  if (!n) return '';
  const delta = splits[n - 1] - other[n - 1];
  const amount = Math.abs(delta) < 100 ? '<0.1' : (Math.abs(delta) / 1000).toFixed(1);
  return 'Solve ' + n + ' · ' + (delta === 0 ? 'same time' : amount + 's ' + (delta < 0 ? 'earlier' : 'later'));
}
