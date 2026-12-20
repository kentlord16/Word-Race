import { clockText, type RaceChart, type RaceFrame } from './raceChart';

export const MINT = '#43f5c0';
export const GOLD = '#ffda58';
export const CHART_WIDTH = 900;
export const CHART_HEIGHT = 318;
export const PLOT_LEFT = 72;
export const PLOT_RIGHT = 840;
const TOP = 27;
const BOTTOM = 246;
const INK = '#201055';

/**
 * Draw once at social-card resolution. The results screen displays this same
 * graphic, with a scrubber and live totals in the surrounding HTML.
 */
export function paintRaceChart(ctx: CanvasRenderingContext2D, chart: RaceChart, frame: RaceFrame) {
  const { duration, stop, splits, solved, other, rival } = chart;
  const { elapsed } = frame;
  const max = Math.max(1, solved, rival.solved);
  const gap = Math.ceil(max / 4);
  const top = gap * Math.ceil(max / gap);
  const x = (at: number) => PLOT_LEFT + (PLOT_RIGHT - PLOT_LEFT) * at / duration;
  const y = (score: number) => BOTTOM - (BOTTOM - TOP) * score / top;
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.textBaseline = 'middle';
  ctx.font = '550 37px "Fredoka Variable", ui-rounded, system-ui, sans-serif';

  function line(ax: number, ay: number, bx: number, by: number, color: string, width: number) {
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }

  function marker(cx: number, cy: number, own: boolean, big: boolean) {
    const r = big ? 17 : 10;
    ctx.beginPath();
    if (own) ctx.arc(cx, cy, r, 0, 2 * Math.PI);
    else {
      ctx.moveTo(cx, cy - r * 1.15);
      ctx.lineTo(cx + r * 1.15, cy);
      ctx.lineTo(cx, cy + r * 1.15);
      ctx.lineTo(cx - r * 1.15, cy);
      ctx.closePath();
    }
    ctx.fillStyle = big ? (own ? MINT : GOLD) : INK;
    ctx.strokeStyle = big ? INK : (own ? MINT : GOLD);
    ctx.lineWidth = big ? 6 : 5;
    ctx.fill();
    ctx.stroke();
  }

  // A legacy or incomplete save with no trustworthy timings can still show
  // total distance. The top lane is always the player, just as in the legend.
  if (!splits) {
    [solved, rival.solved].forEach((score, i) => {
      const cy = i ? 205 : 82;
      const end = PLOT_LEFT + (PLOT_RIGHT - PLOT_LEFT) * score / max;
      line(PLOT_LEFT, cy, PLOT_RIGHT, cy, '#ffffff20', 21);
      ctx.setLineDash(i ? [16, 25] : []);
      line(PLOT_LEFT, cy, end, cy, i ? GOLD : MINT, 15);
      ctx.setLineDash([]);
      marker(end, cy, !i, true);
    });
    ctx.restore();
    return;
  }

  // Reading time horizontally leaves room for both 3-minute and 5-minute races.
  ctx.fillStyle = '#e0d9ff';
  ctx.textAlign = 'right';
  for (let n = 0; n <= top; n += gap) {
    line(PLOT_LEFT, y(n), PLOT_RIGHT, y(n), '#ffffff30', 2);
    ctx.fillText(String(n), PLOT_LEFT - 20, y(n), 52);
  }
  ctx.textAlign = 'center';
  for (let t = 0; t <= duration; t += 60_000) {
    line(x(t), TOP, x(t), BOTTOM, '#ffffff24', 2);
    ctx.fillText(clockText(t), x(t), 294);
  }

  function trace(times: number[] | undefined, own: boolean, count: number, end: number) {
    const endX = times ? x(Math.min(elapsed, end)) : PLOT_RIGHT;
    const path = new Path2D();
    path.moveTo(PLOT_LEFT, times ? BOTTOM : y(count));
    if (times) {
      for (let i = 0; i < count; i++) {
        path.lineTo(x(times[i]), y(i));
        path.lineTo(x(times[i]), y(i + 1));
      }
    }
    path.lineTo(endX, y(count));
    if (own) {
      const area = new Path2D(path);
      area.lineTo(endX, BOTTOM);
      const fade = ctx.createLinearGradient(0, TOP, 0, BOTTOM);
      fade.addColorStop(0, '#27f6cd52');
      fade.addColorStop(1, '#27f6cd08');
      ctx.fillStyle = fade;
      ctx.fill(area);
    }
    ctx.strokeStyle = own ? MINT : GOLD;
    ctx.lineWidth = own ? 12 : 7;
    ctx.setLineDash(own ? [] : [12, 17]);
    ctx.stroke(path);
    ctx.setLineDash([]);
    if (times && times.length < 21) {
      for (let i = 0; i < count; i++) marker(x(times[i]), y(i + 1), own, false);
    }
    marker(endX, y(count), own, true);
  }

  if (elapsed < duration) line(x(elapsed), TOP, x(elapsed), BOTTOM, '#ffffff91', 4);
  trace(splits, true, frame.you, stop);
  // If the other player shared only a total, show their finish as a fixed
  // reference line. No intermediate times are inferred for either racer.
  trace(other, false, frame.rival, duration);
  if (frame.you === frame.rival && elapsed <= stop && (other || elapsed === duration)) {
    // At a dead heat, show both colours inside the shared finish marker.
    ctx.beginPath();
    ctx.arc(x(elapsed), y(frame.you), 8, 0, 2 * Math.PI);
    ctx.fillStyle = MINT;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.stroke();
  }
  ctx.restore();
}
