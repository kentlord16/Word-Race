import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { type Result, unit } from '../game';
import { Icon, PlayMark } from '../Icon';
import { CHART_HEIGHT, CHART_WIDTH, PLOT_LEFT, PLOT_RIGHT, paintRaceChart } from '../paintRaceChart';
import { clockText, raceChart, raceFrame, splitGap, type RaceField } from '../raceChart';
import type { RaceOpponent } from '../racePace';
import './RaceFinish.css';

interface RaceFinishProps {
  result: Result;
  opponent?: RaceOpponent;
  field?: RaceField;
  /** Pass & play shows both names and both sets of stats side by side. */
  playerLabel?: string;
  chartLabel?: string;
}

/** The full race is visible immediately. Tap Watch or drag through the plot to revisit a lead change. */
export function RaceFinish({ result, opponent, field, playerLabel, chartLabel }: RaceFinishProps) {
  const chart = useMemo(() => raceChart(result, opponent, field), [result, opponent, field]);
  const { duration, rival, rank } = chart;
  const pace = !playerLabel && chart.pace;
  const fastest = !playerLabel && chart.fastest;
  const canWatch = !!chart.splits && !!(chart.solved || chart.other?.length);
  const [cursor, seek] = useState(duration);
  const [start, play] = useState<number | null>(null);
  const frame = useMemo(() => raceFrame(chart, cursor), [chart, cursor]);
  const canvas = useRef<HTMLCanvasElement>(null);
  const gap = splitGap(chart, cursor);
  // The graph spans the full event even when the player left before the finish.
  const stopped = result.endedEarly && cursor === duration
    ? chart.stop ? 'Stopped at ' + clockText(chart.stop) : 'Ended early'
    : '';
  const caption = stopped || (chart.splits && chart.other && canWatch ? gap || 'Waiting for the first solve' : '');
  const label = rival.label || chart.publicName;
  const goal = chart.other === undefined;
  const watching = start !== null;

  useEffect(() => {
    if (start === null) return;
    const since = performance.now();
    let next: number;
    // Six seconds for the whole race. Motion begins only on an explicit request.
    const advance = (now: number) => {
      const at = Math.min(duration, start + Math.max(0, now - since) * duration / 6000);
      seek(at);
      if (at >= duration) play(null);
      else next = requestAnimationFrame(advance);
    };
    next = requestAnimationFrame(advance);
    return () => cancelAnimationFrame(next);
  }, [duration, start]);

  useLayoutEffect(() => {
    const ctx = canvas.current?.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, CHART_WIDTH, CHART_HEIGHT);
    paintRaceChart(ctx, chart, frame);
  }, [chart, frame]);

  return (
    <section className="race-finish" aria-label={chartLabel ?? (chart.splits ? 'Words solved over time' : 'Final words solved')}>
      <div className="rf-key">
        <span><i /><bdi>{playerLabel || 'You'}</bdi> <b>{frame.you}</b></span>
        {canWatch && cursor < duration && !watching ? (
          <button className="rf-end" type="button" aria-label={`At ${frame.clock}. Jump to finish at ${clockText(duration)}`}
            onClick={() => seek(duration)}>
            {frame.clock}<svg viewBox="0 0 14 14" aria-hidden="true"><path d="M1 1l8 6-8 6ZM10 1h3v12h-3z" /></svg>
          </button>
        ) : <strong>{chart.splits ? frame.clock : 'Total'}</strong>}
        <span><i /><bdi>{label}</bdi>{goal && rival.source !== 'best' && <small>final</small>} <b>{frame.rival}</b></span>
      </div>
      <div className="rf-track">
        <canvas ref={canvas} width={CHART_WIDTH} height={CHART_HEIGHT} aria-hidden="true" />
        {canWatch && (
          <input
            type="range" min="0" max={duration} step="1000" value={Math.floor(cursor / 1000) * 1000}
            aria-label="Race replay, elapsed time"
            aria-valuetext={`${frame.clock}. ${playerLabel || 'You'}, ${unit('race', frame.you)}. ${label}${goal ? ' final score' : ''}, ${unit('race', frame.rival)}.`}
            style={{ left: `${100 * PLOT_LEFT / CHART_WIDTH}%`, width: `${100 * (PLOT_RIGHT - PLOT_LEFT) / CHART_WIDTH}%` }}
            onChange={event => { play(null); seek(event.currentTarget.valueAsNumber); }}
          />
        )}
      </div>
      {(pace || fastest || canWatch) && (
        <div className="rf-stats">
          {playerLabel && <span className="rf-player-gap">
            {gap ? <><bdi>{playerLabel}</bdi> · {gap}</> : 'Race replay'}
          </span>}
          {pace && <span><Icon name="bolt" />{pace}</span>}
          {fastest && <span><Icon name="stopwatch" />Fastest {fastest}</span>}
          {canWatch && (
            <button type="button" aria-label={watching ? 'Pause race replay' : 'Watch race replay'}
              onClick={() => {
                if (watching) return play(null);
                const from = cursor === duration ? 0 : cursor;
                seek(from);
                play(from);
              }}>
              {watching ? <i /> : <PlayMark />}{watching ? 'Pause' : 'Watch'}
            </button>
          )}
        </div>
      )}
      {!playerLabel && caption && <p className="rf-gap">{caption}</p>}
      {rank && <p className="rf-rank"><Icon name="flag-checkered" />{rank}</p>}
    </section>
  );
}
