// Tiny synthesized sound effects — no audio files to load.
let ctx: AudioContext | null = null;
let enabled = true;

let haptics = true;

export function setSoundEnabled(on: boolean) {
  enabled = on;
}

export function setHapticsEnabled(on: boolean) {
  haptics = on;
}

function tone(freq: number, at: number, length: number, volume: number, type: OscillatorType = 'sine') {
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const start = ctx.currentTime + at;
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  osc.connect(gain).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + length);
}

/** The one audio context, made (and woken) on demand; null where there's no audio. */
export function audioContext(create = true): AudioContext | null {
  try {
    if (!ctx && create) {
      // iPhone: play as a game should, mixing with the player's own music and quiet on silent.
      const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
      if (session) session.type = 'ambient';
      ctx = new AudioContext();
    }
    if (ctx && create && ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function play(notes: [freq: number, at: number, length: number, volume: number, type?: OscillatorType][]) {
  if (!enabled) return;
  try {
    if (!audioContext()) return;
    for (const note of notes) tone(...note);
  } catch {
    // No audio available; the game is fine without it.
  }
}

// The native app swaps in real haptics (navigator.vibrate does nothing on iOS).
let buzzImpl = (ms: number | number[]) => navigator.vibrate?.(ms);
export function setBuzzImpl(impl: (ms: number | number[]) => void) {
  buzzImpl = impl as typeof buzzImpl;
}

const buzz = (ms: number | number[]) => {
  if (haptics) buzzImpl(ms);
};

export const sfx = {
  /** A soft blip for interface buttons; tabs also give a light tick. */
  ui: (feel = false) => {
    play([[760, 0, 0.035, 0.022], [1020, 0.025, 0.045, 0.016]]);
    if (feel) buzz(3);
  },
  /** A quiet upward run over the word. Backspace has its own lower note. */
  tap: (index = 0) => {
    const pitch = [440, 494, 523, 587, 659, 740, 784, 880, 988, 1047][index] ?? 520;
    play([[pitch, 0, 0.055, 0.038, 'triangle']]);
    buzz(4);
  },
  erase: () => {
    play([[294, 0, 0.045, 0.032, 'triangle']]);
    buzz(3);
  },
  guess: () => play([[330, 0, 0.09, 0.07, 'triangle'], [392, 0.07, 0.1, 0.07, 'triangle']]),
  nope: () => {
    play([[150, 0, 0.16, 0.09, 'square']]);
    buzz(40);
  },
  /** Rises a step with every floor, so a tall tower sounds like one. */
  solved: (floor = 0) => {
    const f = 2 ** ((floor % 12) / 12);
    play([[523 * f, 0, 0.12, 0.1], [659 * f, 0.08, 0.12, 0.1], [784 * f, 0.16, 0.12, 0.1], [1047 * f, 0.24, 0.28, 0.1]]);
    buzz([20, 40, 20]);
  },
  /** A bonus row landing: a low thunk and a bright ping. */
  bonus: () => {
    play([[110, 0, 0.18, 0.14, 'sine'], [80, 0.02, 0.22, 0.1, 'triangle'], [1568, 0.06, 0.25, 0.06, 'triangle'], [2093, 0.12, 0.3, 0.05, 'triangle']]);
    buzz([10, 30, 50]);
  },
  /** One star landing on a cleared level; each one rings higher. */
  star: (n: number) => {
    const f = [1047, 1319, 1568][n - 1] ?? 1568;
    play([[f, 0, 0.18, 0.09], [f * 2, 0.05, 0.25, 0.05, 'triangle']]);
    buzz(25);
  },
  /** A badge unlocked: a sparkly arpeggio. */
  badge: () => {
    play([1319, 1568, 1976, 2637].map((f, i) => [f, i * 0.07, 0.3, 0.06, 'triangle'] as [number, number, number, number, OscillatorType]));
    buzz([15, 30, 15]);
  },
  /** Tiles flipping over: one tick each, pitched by how good the letter was. */
  reveal: (marks: string[]) =>
    play(marks.map((m, i) => [m === 'hit' ? 880 : m === 'near' ? 660 : 330, i * 0.07, 0.07, 0.05, 'triangle'] as [number, number, number, number, OscillatorType])),
  levelUp: () => {
    play([523, 659, 784, 1047, 1319].map((f, i) => [f, i * 0.09, 0.25, 0.09] as [number, number, number, number]));
    buzz([20, 40, 20, 40, 60]);
  },
  /** A chest popping open: bigger chests ring longer and higher. */
  chest: (rarity: string) => {
    const tunes: Record<string, number[]> = { common: [988, 1319], rare: [988, 1319, 1568], epic: [988, 1319, 1568, 1976], jackpot: [784, 988, 1319, 1568, 1976, 2637, 3136] };
    play((tunes[rarity] ?? [988]).map((f, i) => [f, i * 0.07, 0.22, 0.07, 'triangle'] as [number, number, number, number, OscillatorType]));
    buzz(rarity === 'jackpot' ? [30, 40, 30, 40, 30, 40, 120] : [15, 30, 15]);
  },
  /** Coins counting up: a quick bright tick. */
  /** A coin chime; `feel` adds a light tap (left off for fast roll-ups). */
  coin: (feel = true) => {
    play([[1760, 0, 0.05, 0.04, 'square'], [2349, 0.04, 0.06, 0.04, 'square']]);
    if (feel) buzz(4);
  },
  /** The wheel clicking past a peg. */
  spin: () => play([[600, 0, 0.03, 0.03, 'square']]),
  /** A level unlocking on the map: the lock clicks open, then a bright chime. */
  unlock: () => {
    play([[1400, 0, 0.03, 0.05, 'square'], [900, 0.04, 0.04, 0.04, 'square'], [1319, 0.12, 0.2, 0.08], [1976, 0.2, 0.35, 0.06, 'triangle']]);
    buzz([10, 30, 25]);
  },
  /** A hot streak catching: a quick rising whoosh and a crackle on top. */
  hot: () => {
    play([
      ...[196, 262, 349, 466, 622].map((f, i) => [f, i * 0.035, 0.12, 0.05, 'sawtooth'] as [number, number, number, number, OscillatorType]),
      [1245, 0.2, 0.18, 0.05, 'triangle'],
      [1661, 0.26, 0.26, 0.045, 'triangle'],
    ]);
    buzz([10, 20, 30]);
  },
  power: () => {
    play([[600, 0, 0.08, 0.07, 'triangle'], [900, 0.06, 0.08, 0.07, 'triangle'], [1350, 0.12, 0.16, 0.07, 'triangle']]);
    buzz(15);
  },
  top: () => {
    const notes: [number, number, number, number][] = [523, 659, 784, 1047, 784, 1047, 1319].map((f, i) => [f, i * 0.11, 0.22, 0.1]);
    play(notes);
    buzz([30, 60, 30, 60, 90]);
  },
  fell: () => {
    play([[392, 0, 0.2, 0.09, 'triangle'], [330, 0.18, 0.2, 0.09, 'triangle'], [262, 0.36, 0.2, 0.09, 'triangle'], [196, 0.54, 0.5, 0.09, 'triangle']]);
    buzz([60, 40, 120]);
  },
  /** The tower hitting the ground: low thuds and a rattle of falling tiles. */
  crash: () => {
    play([
      [90, 0, 0.35, 0.16, 'sine'],
      [70, 0.05, 0.4, 0.12, 'triangle'],
      [140, 0.12, 0.15, 0.06, 'square'],
      [620, 0.18, 0.05, 0.04, 'square'],
      [880, 0.24, 0.05, 0.035, 'square'],
      [520, 0.31, 0.05, 0.03, 'square'],
      [760, 0.38, 0.05, 0.025, 'square'],
      [60, 0.3, 0.45, 0.1, 'sine'],
    ]);
    buzz([80, 40, 60, 30, 40]);
  },
  missed: () => play([[330, 0, 0.18, 0.08, 'triangle'], [247, 0.16, 0.3, 0.08, 'triangle']]),
  count: () => play([[440, 0, 0.14, 0.085], [880, 0, 0.08, 0.03, 'triangle']]),
  go: () => {
    play([[880, 0, 0.3, 0.09], [1320, 0.065, 0.21, 0.05, 'triangle']]);
    buzz(18);
  },
  tick: (secondsLeft: number) => {
    play([[secondsLeft <= 3 ? 1047 : 784, 0, 0.075, 0.052, 'triangle']]);
    if (secondsLeft <= 3) buzz(8);
  },
  finish: () => {
    play([[784, 0, 0.14, 0.1], [659, 0.14, 0.14, 0.1], [523, 0.28, 0.14, 0.1], [784, 0.42, 0.5, 0.1]]);
    buzz(120);
  },
};
