// A picture of a result for sharing: the tower as coloured bricks (no letters,
// so a friend playing the same words isn't spoiled), or the race's progress chart.
import { type Result, DAILY_FLOORS, TIER_FLOORS, goalOf, scoreOf, tierOf, unit } from './game';
import { matchingDailies, type DailyPair } from './sharing';
import { ART } from './art';
import { CHART_WIDTH, GOLD, MINT, paintRaceChart } from './paintRaceChart';
import { clockText, raceChart, raceFrame, splitGap, type RaceChart, type RaceField } from './raceChart';
import type { RaceOpponent } from './racePace';

import { drawFrame } from './frames';

interface Palette {
  id?: string;
  bricks: string[];
  lips: string[];
}
type Picture = HTMLImageElement | null;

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

function text(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, color: string, weight = 700, limit = W - 110) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y, limit);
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
  if (!img) return;
  const scale = size / Math.max(img.width, img.height);
  const w = img.width * scale, h = img.height * scale;
  ctx.drawImage(img, cx - w / 2, cy - h / 2, w, h);
}

function shine(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  ctx.fillStyle = 'rgba(255,255,255,.26)';
  roundRect(ctx, x + 10, y + 5, w - 20, Math.min(9, h / 6), 4);
  ctx.fill();
}

/** A skyline below the tower, kept in silhouette so the windows and score stay clear. */
function skyline(ctx: CanvasRenderingContext2D, baseY: number) {
  const haze = ctx.createRadialGradient(W / 2, baseY, 0, W / 2, baseY, 680);
  haze.addColorStop(0, '#ffc06d88');
  haze.addColorStop(.7, '#fd74c04f');
  haze.addColorStop(1, '#fd74c000');
  ctx.fillStyle = haze;
  ctx.fillRect(0, baseY - 680, W, 680);
  for (let i = 0; i < 18; i++) {
    const x = i * 62 - 14;
    const h = 125 + i * 109 % 235;
    ctx.fillStyle = '#442198';
    roundRect(ctx, x, baseY - h, 70, h + 28, 8);
    ctx.fill();
    for (let k = 0; k < 3; k++) {
      for (let j = 0; j < (h - 45) / 25; j++) {
        ctx.fillStyle = (i + 2 * j + k) % 5 === 0 ? '#ffd6877a' : '#be9fff38';
        ctx.fillRect(x + 10 + 17 * k, baseY - h + j * 25 + 15, 9, 12);
      }
    }
  }
  const ground = ctx.createLinearGradient(0, baseY - 130, 0, baseY + 32);
  ground.addColorStop(0, '#411faf00');
  ground.addColorStop(1, '#411faf');
  ctx.fillStyle = ground;
  ctx.fillRect(0, baseY - 130, W, 162);
}

function drawRace(
  ctx: CanvasRenderingContext2D,
  chart: RaceChart,
  car: HTMLImageElement | null,
  flag: HTMLImageElement | null,
  bolt: HTMLImageElement | null,
  watch: HTMLImageElement | null,
) {
  const subtitle = chart.rank || splitGap(chart);
  const panelY = subtitle ? 497 : 528;

  // A motion trail under the car and a checkered flag flank the score.
  for (let j = 0; j < 3; j++) {
    ctx.fillStyle = ['#ffdf66', '#ffffffbb', '#ff78af'][j];
    roundRect(ctx, 25 + j * 40, 305 + j * 23, 142 - j * 30, 10, 5);
    ctx.fill();
  }
  drawArt(ctx, car, 226, 326, 251);
  drawArt(ctx, flag, W - 217, 319, 196);

  drawRacePanel(ctx, chart, bolt, watch, panelY);
  if (subtitle) text(ctx, subtitle, W / 2, panelY + 641, 48, GOLD, 650);
}

function drawRacePanel(ctx: CanvasRenderingContext2D, chart: RaceChart, bolt: Picture, watch: Picture, panelY: number) {
  const panelHeight = 576;
  const panel = ctx.createLinearGradient(0, panelY, W, panelY + panelHeight);
  panel.addColorStop(0, '#381c92');
  panel.addColorStop(1, '#201055');
  roundRect(ctx, 57, panelY, W - 114, panelHeight, 60);
  ctx.fillStyle = panel;
  ctx.shadowColor = '#27117180';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 16;
  ctx.fill();
  ctx.shadowBlur = ctx.shadowOffsetY = 0;
  ctx.strokeStyle = '#ffffff50';
  ctx.lineWidth = 4;
  ctx.stroke();

  const legend = (x: number, label: string, own: boolean) => {
    const color = own ? MINT : GOLD;
    const y = panelY + 67;
    ctx.fillStyle = color;
    ctx.beginPath();
    if (own) ctx.arc(x, y, 14, 0, 2 * Math.PI);
    else {
      ctx.moveTo(x, y - 17);
      ctx.lineTo(x + 17, y);
      ctx.lineTo(x, y + 17);
      ctx.lineTo(x - 17, y);
    }
    ctx.fill();
    ctx.font = `650 47px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(label, x + 33, y, 363);
  };
  legend(133, `Me  ${chart.solved}`, true);
  legend(582, `${chart.publicName}${chart.other ? '' : ' total'}  ${chart.rival.solved}`, false);
  ctx.save();
  ctx.translate((W - CHART_WIDTH) / 2, panelY + 119);
  paintRaceChart(ctx, chart, raceFrame(chart, chart.duration));
  ctx.restore();

  ctx.fillStyle = '#ffffff2b';
  ctx.fillRect(118, panelY + 462, W - 236, 3);
  const metrics = [
    { icon: bolt, value: chart.pace },
    { icon: watch, value: chart.fastest && `Fastest ${chart.fastest}` },
  ].filter(m => m.value);
  metrics.forEach(({ icon, value }, i) => {
    const x = W / 2 + (metrics.length === 1 ? 0 : i ? 213 : -213);
    drawArt(ctx, icon, x - 171, panelY + 518, 62);
    text(ctx, value, x + 25, panelY + 518, 41, '#ffffff', 600, 322);
  });
  if (!metrics.length) text(ctx, 'Final word totals', W / 2, panelY + 518, 41, '#ffffff', 600);
}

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

interface TowerArt {
  flag: Picture;
  tree: Picture;
  brix: Picture;
}

function drawTower(ctx: CanvasRenderingContext2D, result: Result, palette: Palette, { flag, tree, brix }: TowerArt) {
  const { bricks: BRICKS, lips: LIPS } = palette;
  const { solved } = scoreOf(result);
  const goal = goalOf(result);
  const endless = result.endless;
  const stars = result.level && solved >= goal ? (result.stars ?? 0) : 0;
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
      shine(ctx, x, y, w, floorH);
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
}

function drawTitle(ctx: CanvasRenderingContext2D, title: string, palette: Palette, startX: number, y: number, tile: number, gap: number) {
  [...title].forEach((ch, i) => {
    const x = startX + i * (tile + gap);
    ctx.fillStyle = palette.lips[i % palette.lips.length];
    roundRect(ctx, x, y + tile * .13, tile, tile, tile * .24);
    ctx.fill();
    ctx.fillStyle = palette.bricks[i % palette.bricks.length];
    roundRect(ctx, x, y, tile, tile, tile * .24);
    ctx.fill();
    shine(ctx, x, y, tile, tile);
    text(ctx, ch, x + tile / 2, y + tile * .52, tile * .65, '#1d0f52');
  });
}

/** Both dailies share one skyline. The road below the tower leads into the race chart. */
function drawRecap(
  ctx: CanvasRenderingContext2D,
  pair: DailyPair,
  palette: Palette,
  towerArt: TowerArt,
  race: RaceChart,
  { car, checkered, bolt, watch, flame }: { car: Picture; checkered: Picture; bolt: Picture; watch: Picture; flame: Picture },
  name = '',
  streak = 0,
) {
  const { solved } = scoreOf(pair.tower);
  const base = 516;
  skyline(ctx, base + 11);
  const logo = { bricks: DEFAULT_BRICKS, lips: DEFAULT_LIPS };
  drawTitle(ctx, 'WORD', logo, 54, 48, 63, 9);
  drawTitle(ctx, 'TOWER', logo, 365, 48, 63, 9);
  roundRect(ctx, 757, 48, 268, 73, 36);
  ctx.fillStyle = '#331875';
  ctx.fill();
  text(ctx, `Daily #${pair.tower.daily}`, 891, 85, 47, GOLD, 650, 230);

  ctx.save();
  ctx.translate(272, base);
  ctx.scale(.575, .575);
  ctx.translate(-W / 2, -1130);
  drawTower(ctx, pair.tower, palette, towerArt);
  ctx.restore();

  const center = 784;
  roundRect(ctx, 541, 170, 486, 321, 52);
  ctx.fillStyle = '#221466d9';
  ctx.fill();
  ctx.strokeStyle = '#ffffff50';
  ctx.lineWidth = 4;
  ctx.stroke();
  text(ctx, 'Daily Tower', center, 224, 52, '#fff', 650);
  text(ctx, `${solved}/${DAILY_FLOORS}`, center - 61, 327, 121, MINT);
  text(ctx, 'floors', center + 114, 350, 45, '#fff', 550);
  const used = pair.tower.powers.length;
  const detail = streak > 1 ? `${streak}-day streak` : used ? `${used} power-up${used > 1 ? 's' : ''} used` : 'No power-ups';
  const showFlame = streak > 1 && flame;
  if (showFlame) drawArt(ctx, flame, center - 169, 434, 60);
  text(ctx, detail, center + (showFlame ? 25 : 0), 434, 42, GOLD, 600, showFlame ? 316 : 405);

  const road = ctx.createLinearGradient(0, 550, W, 649);
  road.addColorStop(0, '#35197a');
  road.addColorStop(.5, '#4824ad');
  road.addColorStop(1, '#35197a');
  ctx.fillStyle = road;
  ctx.fillRect(0, 546, W, 102);
  ctx.fillStyle = '#d6bfff';
  ctx.fillRect(0, 546, W, 5);
  ctx.fillRect(0, 643, W, 5);
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = [GOLD, '#fff', '#ff78af'][i];
    roundRect(ctx, -8, 576 + 16 * i, 94 - i * 12, 7, 3);
    ctx.fill();
  }
  drawArt(ctx, car, 133, 595, 175);
  drawArt(ctx, checkered, 975, 594, 122);
  const stop = race.stop ? `stopped at ${clockText(race.stop)}` : 'ended early';
  const time = pair.race.endedEarly ? ` · ${stop}` : ` in ${pair.race.minutes} min`;
  text(ctx, `Daily Race · ${unit('race', race.solved)}${time}`, 564, 597, 49, '#fff', 650, 666);

  drawRacePanel(ctx, race, bolt, watch, 672);
  const subtitle = race.rank || splitGap(race);
  if (name) text(ctx, `by ${name}`, subtitle ? 235 : W / 2, 1298, 42, '#fff', 550, subtitle ? 356 : W - 110);
  if (subtitle) text(ctx, subtitle, name ? 729 : W / 2, 1298, 44, GOLD, 650, name ? 585 : W - 110);
}

/** Draw the card; resolves to a PNG blob, or null if the browser can't. */
export async function shareCard(
  result: Result,
  opts: {
    streak?: number;
    hot?: number;
    name?: string;
    palette?: Palette;
    dailyPair?: DailyPair;
    opponent?: RaceOpponent;
    field?: RaceField;
  } = {},
): Promise<Blob | null> {
  const pair = matchingDailies(result, opts.dailyPair) ? opts.dailyPair : undefined;
  const palette: Palette = pair?.towerStyle ?? opts.palette ?? { bricks: DEFAULT_BRICKS, lips: DEFAULT_LIPS };
  try {
    await document.fonts?.load(`700 64px ${FONT}`);
  } catch {
    // Fall back to the system font.
  }
  // Brix, the builder, stands by the tower: cheering at the top, glum if it fell.
  // (A Sky Climb has no top: a full tier is worth a cheer.)
  const climb = pair?.tower ?? result;
  const built = scoreOf(climb).solved;
  const brixArt = built >= (climb.endless ? TIER_FLOORS : goalOf(climb)) ? 'buddy-cheer' : 'buddy-sad';
  const tower = result.kind === 'tower';
  const race = pair
    ? raceChart(pair.race, pair.opponent ?? opts.opponent, pair.field ?? opts.field)
    : tower ? null : raceChart(result, opts.opponent, opts.field);
  const [flag, tree, brix, flame, star, starEmpty] = tower || pair ? await Promise.all(['flag', 'tree', brixArt, 'flame', 'star', 'star-empty'].map(art)) : [];
  const [car, checkered, bolt, watch] = !race ? [] : await Promise.all(['racer', 'flag-checkered', 'bolt', 'stopwatch'].map(art));
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const { solved } = scoreOf(result);

  // The same sky as the game, with a dark top and footer under the lettering.
  const scene = await art(tower || pair ? 'sky' : 'circuit');
  if (scene) {
    const scale = Math.max(W / scene.width, H / scene.height);
    const w = scene.width * scale, h = scene.height * scale;
    ctx.drawImage(scene, (W - w) / 2, (H - h) / 2, w, h);
  }
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, scene ? '#29116876' : '#603edb');
  bg.addColorStop(0.32, scene ? '#371786dc' : '#6233ea');
  if (scene) bg.addColorStop(0.66, '#3511715c');
  bg.addColorStop(1, '#210b6a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  for (let i = 0; i < (scene ? 22 : 76); i++) {
    const x = (i * 263) % W;
    const y = (i * 151) % 980;
    ctx.beginPath();
    ctx.arc(x, y, 1.5 + (i % 3), 0, Math.PI * 2);
    ctx.fill();
  }

  if (pair && race) {
    drawRecap(ctx, pair, palette, { flag, tree, brix }, race, { car, checkered, bolt, watch, flame }, opts.name?.trim(), pair.streak ?? opts.streak);
    drawFrame(ctx, W, H, palette.id);
    return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  }

  // Title tiles.
  const title = tower ? 'TOWER' : 'RACE';
  drawTitle(ctx, title, palette, W / 2 - (title.length * 106 - 14) / 2, 80, 92, 14);
  const endless = !!result.endless;
  text(
    ctx,
    result.level ? `Level ${result.level}` : result.daily ? `Daily #${result.daily}` : result.past ? `Daily #${result.past} · catch-up` : endless ? 'Sky Climb' : tower ? 'Anytime climb' : result.minutes === 5 ? 'Marathon' : 'Sprint',
    W / 2,
    232,
    44,
    '#ffd84d',
    600,
  );

  // The score.
  const goal = endless ? Infinity : goalOf(result);
  const big = tower && !endless ? `${solved}/${goal}` : String(solved);
  ctx.shadowColor = '#27095b69';
  ctx.shadowOffsetY = 10;
  text(ctx, big, W / 2, 340, 150, '#43f5c0', 700, tower ? 620 : 370);
  ctx.shadowOffsetY = 0;
  const line = endless
    ? `${solved === 1 ? 'floor' : 'floors'} high · tier ${tierOf(solved + 1)}`
    : tower
    ? solved >= goal
      ? result.powers.length === 0
        ? 'Flawless climb!'
        : 'Reached the top!'
      : solved === 1 ? 'floor climbed' : 'floors climbed'
    : result.endedEarly
      ? `${solved === 1 ? 'word' : 'words'} · stopped${race?.stop ? ` at ${clockText(race.stop)}` : ' early'}`
      : `${solved === 1 ? 'word' : 'words'} in ${result.minutes} minutes`;
  // A cleared level shows its stars, the middle one raised, like on the results screen.
  const stars = result.level && solved >= goal ? (result.stars ?? 0) : 0;
  if (stars) {
    [-1, 0, 1].forEach((k) => drawArt(ctx, k + 2 <= stars ? star : starEmpty, W / 2 + k * 122, 488 - (k ? 0 : 16), k ? 104 : 126));
  } else {
    text(ctx, line, W / 2, 440, 50, '#ffffff', 600);
  }

  if (tower) {
    if (!scene) skyline(ctx, 1130);
    drawTower(ctx, result, palette, { flag, tree, brix });
  } else if (race) {
    drawRace(ctx, race, car, checkered, bolt, watch);
  }

  // Footer.
  // A daily streak, or a Tower City hot streak, gets the flame.
  const flameText = opts.streak && opts.streak > 1 ? `${opts.streak}-day streak` : opts.hot && opts.hot > 1 ? `${opts.hot} levels in a row` : '';
  const streak = !!flameText;
  const footer = [flameText, 'Word Tower', opts.name?.trim() ? `by ${opts.name.trim()}` : ''].filter(Boolean).join('  ·  ');
  ctx.font = `600 40px ${FONT}`;
  const icon = streak && flame ? 56 : 0;
  const width = Math.min(W - 110, ctx.measureText(footer).width + icon);
  if (icon) drawArt(ctx, flame, W / 2 - width / 2 + icon / 2 - 6, 1216, icon);
  text(ctx, footer, W / 2 + icon / 2, 1220, 40, '#ffffff', 600, W - 110 - icon);
  const ask = !tower ? 'Same words, same clock. Beat me!'
    : endless ? 'Same words. How high can you go?'
    : result.level || result.boards.some(b => b.forgiven) ? 'Can you beat it?'
    : result.daily || result.past || solved >= goal ? 'Same words. Can you reach the top?'
    : 'Same words. Can you climb higher?';
  text(ctx, ask, W / 2, 1285, 38, 'rgba(255,255,255,0.75)', 500);

  drawFrame(ctx, W, H, palette.id);
  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), 'image/png'));
}
