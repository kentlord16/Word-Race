// A picture of a result for sharing: the tower as coloured bricks (no letters,
// so a friend playing the same words isn't spoiled), or a race's row of squares.
import { type Result, TIER_FLOORS, goalOf, scoreOf, tierOf } from './game';
import { ART } from './art';

const W = 1080;
const H = 1350;
const DEFAULT_BRICKS = ['#2be0ae', '#ffd84d', '#ffab2e', '#ff5fa2', '#b99cff', '#7fd4ff'];
const DEFAULT_LIPS = ['#12a57b', '#d9a900', '#d97f00', '#c42f74', '#7d5ae0', '#3a9bd0'];
const FONT = '"Fredoka Variable", ui-rounded, system-ui, sans-serif';

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, color: string, weight = 700) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}

/** One of the rendered icons, loaded for drawing; null if it can't load. */
function art(name: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = ART[name];
  });
}

function drawArt(ctx: CanvasRenderingContext2D, img: HTMLImageElement | null, cx: number, cy: number, size: number) {
  if (img) ctx.drawImage(img, cx - size / 2, cy - size / 2, size, size);
}

/** Draw the card; resolves to a PNG blob, or null if the browser can't. */
/** The floor that fell: red, tilted, glowing, with two jagged cracks and blank windows. */
function drawFallen(ctx: CanvasRenderingContext2D, cx: number, cy: number, w: number, h: number, letters: number) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((-8 * Math.PI) / 180);
  ctx.shadowColor = 'rgba(255, 77, 109, 0.6)';
  ctx.shadowBlur = 36;
  ctx.fillStyle = '#a81e3c';
  roundRect(ctx, -w / 2, -h / 2 + 8, w, h, 16);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ff4d6d';
  roundRect(ctx, -w / 2, -h / 2, w, h, 16);
  ctx.fill();
  const ww = 38;
  const wg = 10;
  const wx = -(letters * (ww + wg) - wg) / 2;
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  for (let k = 0; k < letters; k++) {
    roundRect(ctx, wx + k * (ww + wg), -h / 2 + 14, ww, h - 28, 7);
    ctx.fill();
  }
  const cracks: [number, number][][] = [
    [[-30, -h / 2], [-46, -12], [-28, 2], [-52, 18], [-38, h / 2]],
    [[120, -h / 2], [136, -14], [118, 0], [140, 16]],
  ];
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  for (const [color, width, dx] of [['rgba(255,255,255,0.55)', 4, 3], ['rgba(30,0,20,0.8)', 5, 0]] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    for (const pts of cracks) {
      ctx.beginPath();
      pts.forEach(([px, py], k) => (k ? ctx.lineTo(px + dx, py + 1) : ctx.moveTo(px + dx, py + 1)));
      ctx.stroke();
    }
  }
  ctx.restore();
}

export async function shareCard(
  result: Result,
  opts: { streak?: number; hot?: number; name?: string; palette?: { bricks: string[]; lips: string[] } } = {},
): Promise<Blob | null> {
  const BRICKS = opts.palette?.bricks ?? DEFAULT_BRICKS;
  const LIPS = opts.palette?.lips ?? DEFAULT_LIPS;
  try {
    await document.fonts?.load(`700 64px ${FONT}`);
  } catch {
    // Fall back to the system font.
  }
  // Brix, the builder, stands by the tower: cheering at the top, glum if it fell.
  // (A Sky Climb has no top: a full tier is worth a cheer.)
  const built = result.boards.filter((b) => b.solved).length;
  const brixArt = built >= (result.endless ? TIER_FLOORS : goalOf(result)) ? 'buddy-cheer' : 'buddy-sad';
  const [flag, tree, brix, flame, car, star, starEmpty] = await Promise.all(['flag', 'tree', brixArt, 'flame', 'racecar', 'star', 'star-empty'].map(art));
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const tower = result.kind === 'tower';
  const { solved } = scoreOf(result);

  // Background: the game's violet, a little starfield.
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#9363ff');
  bg.addColorStop(0.45, '#6233ea');
  bg.addColorStop(1, '#3b1aa3');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  for (let i = 0; i < 40; i++) {
    const x = (i * 263) % W;
    const y = (i * 151) % 520;
    ctx.beginPath();
    ctx.arc(x, y, 1.5 + (i % 3), 0, Math.PI * 2);
    ctx.fill();
  }

  // Title tiles.
  const title = tower ? 'TOWER' : 'RACE';
  const tile = 92;
  const gap = 14;
  const startX = W / 2 - (title.length * (tile + gap) - gap) / 2;
  [...title].forEach((ch, i) => {
    const x = startX + i * (tile + gap);
    ctx.fillStyle = LIPS[i % LIPS.length];
    roundRect(ctx, x, 92, tile, tile, 22);
    ctx.fill();
    ctx.fillStyle = BRICKS[i % BRICKS.length];
    roundRect(ctx, x, 80, tile, tile, 22);
    ctx.fill();
    text(ctx, ch, x + tile / 2, 128, 60, '#1d0f52');
  });
  const endless = !!result.endless;
  text(
    ctx,
    result.level ? `Level ${result.level}` : result.daily ? `Daily #${result.daily}` : endless ? 'Sky Climb' : tower ? 'Word Tower' : 'Word Tower · Race',
    W / 2,
    232,
    44,
    '#ffd84d',
    600,
  );

  // The score.
  const goal = endless ? Infinity : goalOf(result);
  const big = tower && !endless ? `${solved}/${goal}` : String(solved);
  text(ctx, big, W / 2, 340, 150, '#2be0ae');
  const line = endless
    ? `${solved === 1 ? 'floor' : 'floors'} high · tier ${tierOf(solved + 1)}`
    : tower
    ? solved >= goal
      ? result.powers.length === 0
        ? 'Flawless climb!'
        : 'Reached the top!'
      : `floors climbed`
    : `${solved === 1 ? 'word' : 'words'} in ${result.minutes} minutes`;
  // A cleared level shows its stars, the middle one raised, like on the results screen.
  const stars = result.level && solved >= goal ? (result.stars ?? 0) : 0;
  if (stars) {
    [-1, 0, 1].forEach((k) => drawArt(ctx, k + 2 <= stars ? star : starEmpty, W / 2 + k * 122, 488 - (k ? 0 : 16), k ? 104 : 126));
  } else {
    text(ctx, line, W / 2, 440, 50, '#ffffff', 600);
  }

  if (tower) {
    // The tower: one brick per floor, bottom up; unreached floors as outlines.
    const baseY = 1130;
    // A Sky Climb shows its top eight floors and the one it fell on.
    const solvedBoards = result.boards.filter((b) => b.solved).slice(endless ? -8 : 0);
    // The word that beat you: drawn cracked and tipping, like on the results screen.
    const fell = solved < goal ? result.boards.find((b) => !b.solved && !b.forgiven) : undefined;
    const slots = endless ? solvedBoards.length + (fell ? 1 : 0) : goal;
    // Floors get a little thinner on a tall tower so its flag stays clear of the stars or the line above.
    const step = Math.min(74, (baseY - (stars ? 560 : 480) - 110) / Math.max(7, slots));
    const floorH = step - 10;
    for (let i = 0; i < slots; i++) {
      const y = baseY - (i + 1) * step;
      const w = 560;
      const x = W / 2 - w / 2 + (i % 2 ? 18 : -18);
      if (i < solvedBoards.length) {
        ctx.fillStyle = LIPS[i % LIPS.length];
        roundRect(ctx, x, y + 8, w, floorH, 16);
        ctx.fill();
        ctx.fillStyle = BRICKS[i % BRICKS.length];
        roundRect(ctx, x, y, w, floorH, 16);
        ctx.fill();
        // Windows: one per letter, blank so the word stays a secret.
        const n = solvedBoards[i].word.length;
        const ww = 38;
        const wg = 10;
        const wx = W / 2 - (n * (ww + wg) - wg) / 2 + (i % 2 ? 18 : -18);
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        for (let k = 0; k < n; k++) {
          roundRect(ctx, wx + k * (ww + wg), y + 14, ww, floorH - 28, 7);
          ctx.fill();
        }
      } else if (fell && i === solvedBoards.length) {
        drawFallen(ctx, x + w / 2 + 34, y + floorH / 2 - 14, w, floorH, fell.word.length);
      } else {
        ctx.strokeStyle = 'rgba(255,255,255,0.3)';
        ctx.lineWidth = 4;
        roundRect(ctx, x, y, w, floorH, 16);
        ctx.stroke();
      }
    }
    if (solved >= goal) drawArt(ctx, flag, W / 2 + 20, baseY - goal * step - 52, 110);
    // Ground.
    ctx.fillStyle = '#146b3d';
    roundRect(ctx, 150, baseY + 12, W - 300, 34, 14);
    ctx.fill();
    ctx.fillStyle = '#3ddc84';
    roundRect(ctx, 150, baseY, W - 300, 34, 14);
    ctx.fill();
    drawArt(ctx, tree, 190, baseY - 48, 110);
    drawArt(ctx, brix, W - 172, baseY - 58, 132);
  } else {
    // A race: a square per word, solved in mint.
    const shown = result.boards.slice(0, 30);
    const size = 92;
    const g = 16;
    const perRow = 6;
    const rows = Math.ceil(shown.length / perRow) || 1;
    const top = 760 - (rows * (size + g)) / 2;
    shown.forEach((b, i) => {
      const r = Math.floor(i / perRow);
      const c = i % perRow;
      const inRow = Math.min(perRow, shown.length - r * perRow);
      const x = W / 2 - (inRow * (size + g) - g) / 2 + c * (size + g);
      const y = top + r * (size + g);
      ctx.fillStyle = b.solved ? '#12a57b' : 'rgba(10,0,40,0.35)';
      roundRect(ctx, x, y + 8, size, size, 20);
      ctx.fill();
      ctx.fillStyle = b.solved ? '#2be0ae' : 'rgba(22,8,78,0.55)';
      roundRect(ctx, x, y, size, size, 20);
      ctx.fill();
    });
    drawArt(ctx, car, W / 2, top + rows * (size + g) + 110, 210);
  }

  // Footer.
  // A daily streak, or a Tower City hot streak, gets the flame.
  const flameText = opts.streak && opts.streak > 1 ? `${opts.streak}-day streak` : opts.hot && opts.hot > 1 ? `${opts.hot} levels in a row` : '';
  const streak = !!flameText;
  const footer = [flameText, opts.name ? `by ${opts.name}` : ''].filter(Boolean).join('  ·  ');
  if (footer) {
    ctx.font = `600 40px ${FONT}`;
    const icon = streak && flame ? 56 : 0;
    const width = ctx.measureText(footer).width + icon;
    if (icon) drawArt(ctx, flame, W / 2 - width / 2 + icon / 2 - 6, 1216, icon);
    text(ctx, footer, W / 2 + icon / 2, 1220, 40, '#ffffff', 600);
  }
  const ask = !tower ? 'Same words, same clock. Beat me!' : endless ? 'Same words. How high can you go?' : result.level ? 'Can you beat it?' : result.daily ? 'Same words. Can you reach the top?' : 'Same words. Can you climb higher?';
  text(ctx, ask, W / 2, 1285, 38, 'rgba(255,255,255,0.75)', 500);

  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), 'image/png'));
}
