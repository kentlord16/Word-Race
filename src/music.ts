// A soft, endless music bed, synthesized on the fly (no audio files): warm chords, a low
// bass and a sparse kalimba melody wandering a pentatonic scale, in a little reverb.
// It sits well under the sound effects and never repeats exactly.
import { audioContext } from './sound';

const BPM = 80;
const EIGHTH = 60 / BPM / 2;
/** Each chord holds for two bars (16 eighths); four chords make a 24-second cycle. */
const CHORD_STEPS = 16;

// F major, as MIDI notes: Fmaj7, Dm7, Bbmaj7, Csus4. Bass roots sit two octaves down.
const CHORDS = [
  { pad: [53, 57, 60, 64], bass: 41, tones: [5, 9, 0, 4] },
  { pad: [50, 57, 60, 65], bass: 38, tones: [2, 5, 9, 0] },
  { pad: [46, 53, 57, 62], bass: 34, tones: [10, 2, 5, 9] },
  { pad: [48, 55, 60, 65], bass: 36, tones: [0, 5, 7] },
];
// F major pentatonic, from F5 up to A6: the melody's notes.
const SCALE = [65, 67, 69, 72, 74, 77, 79, 81, 84, 86];

/** Overall loudness: the sound effects peak near 0.1, so the bed stays well below. */
export const MUSIC_VOLUME = 0.55;

const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

export interface Bus {
  input: GainNode;
  out: GainNode;
}

/** The music's mixer: a lowpassed, gently compressed bus with a synthetic reverb. */
export function makeBus(ctx: BaseAudioContext, destination: AudioNode): Bus {
  const input = ctx.createGain();
  const out = ctx.createGain();
  out.gain.value = 0;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -24;
  comp.ratio.value = 3;
  // Reverb: two seconds of decaying stereo noise.
  const verb = ctx.createConvolver();
  const len = Math.floor(ctx.sampleRate * 2.2);
  const ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = ir.getChannelData(ch);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3;
  }
  verb.buffer = ir;
  const wet = ctx.createGain();
  wet.gain.value = 0.32;
  const dry = ctx.createGain();
  dry.gain.value = 0.8;
  input.connect(dry).connect(comp);
  input.connect(verb).connect(wet).connect(comp);
  comp.connect(out).connect(destination);
  return { input, out };
}

/** A melody that walks the scale: mostly small steps, chord tones on strong beats. */
export class Tune {
  private at = 4;
  constructor(private rand: () => number = Math.random) {}

  /** The melody note for this eighth, or null for a rest. */
  next(step: number): number | null {
    const inBar = step % 8;
    const bar = Math.floor(step / 8);
    // Breathe: every fourth bar leaves its second half empty.
    if (bar % 4 === 3 && inBar >= 4) return null;
    const chance = inBar === 0 ? 0.55 : inBar % 2 === 0 ? 0.38 : 0.16;
    if (this.rand() > chance) return null;
    const r = this.rand();
    const move = r < 0.3 ? -1 : r < 0.6 ? 1 : r < 0.75 ? -2 : r < 0.9 ? 2 : 0;
    this.at = Math.max(0, Math.min(SCALE.length - 1, this.at + move));
    // Drift back toward the middle of the range.
    if (this.at > 7 && this.rand() < 0.4) this.at -= 2;
    if (this.at < 1 && this.rand() < 0.4) this.at += 2;
    // On the strong beats, lean onto the nearest chord tone.
    const tones = CHORDS[Math.floor(step / CHORD_STEPS) % CHORDS.length].tones;
    if (inBar % 4 === 0 && !tones.includes(SCALE[this.at] % 12)) {
      const up = Math.min(SCALE.length - 1, this.at + 1);
      if (tones.includes(SCALE[up] % 12)) this.at = up;
      else if (this.at > 0 && tones.includes(SCALE[this.at - 1] % 12)) this.at -= 1;
    }
    return SCALE[this.at];
  }
}

function pad(ctx: BaseAudioContext, bus: Bus, midi: number, at: number, length: number) {
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 900;
  filter.Q.value = 0.4;
  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, at);
  env.gain.linearRampToValueAtTime(0.022, at + 1.2);
  env.gain.setValueAtTime(0.022, at + length - 0.2);
  env.gain.exponentialRampToValueAtTime(0.0001, at + length + 1.6);
  filter.connect(env).connect(bus.input);
  for (const cents of [-5, 5]) {
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.value = hz(midi);
    osc.detune.value = cents;
    osc.connect(filter);
    osc.start(at);
    osc.stop(at + length + 1.7);
  }
}

function bass(ctx: BaseAudioContext, bus: Bus, midi: number, at: number, volume: number) {
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.value = hz(midi);
  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, at);
  env.gain.linearRampToValueAtTime(volume, at + 0.03);
  env.gain.exponentialRampToValueAtTime(0.0001, at + EIGHTH * 5);
  osc.connect(env).connect(bus.input);
  osc.start(at);
  osc.stop(at + EIGHTH * 5 + 0.05);
}

/** A kalimba-ish pluck: a sine with a quiet, quickly fading overtone. */
function pluck(ctx: BaseAudioContext, bus: Bus, midi: number, at: number, volume: number) {
  for (const [mult, vol, decay] of [
    [1, volume, 1.3],
    [3.01, volume * 0.18, 0.25],
  ] as const) {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = hz(midi) * mult;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, at);
    env.gain.linearRampToValueAtTime(vol, at + 0.01);
    env.gain.exponentialRampToValueAtTime(0.0001, at + decay);
    osc.connect(env).connect(bus.input);
    osc.start(at);
    osc.stop(at + decay + 0.05);
  }
}

/** Everything that sounds on one eighth note. */
export function playStep(ctx: BaseAudioContext, bus: Bus, tune: Tune, step: number, at: number, rand: () => number = Math.random) {
  const chord = CHORDS[Math.floor(step / CHORD_STEPS) % CHORDS.length];
  const inChord = step % CHORD_STEPS;
  if (inChord === 0) for (const n of chord.pad) pad(ctx, bus, n, at, EIGHTH * CHORD_STEPS);
  if (inChord % 8 === 0) bass(ctx, bus, chord.bass, at, 0.07);
  else if (inChord % 8 === 5 && rand() < 0.5) bass(ctx, bus, chord.bass + 7, at, 0.035);
  const note = tune.next(step);
  if (note !== null) pluck(ctx, bus, note, at, 0.028 + rand() * 0.02);
}

// --- The live player ---

let wanted = false;
/** Browsers only let audio start from a tap or a key press. */
let unlocked = false;
let hidden = false;
let held = 0;
let bus: Bus | null = null;
let timer: ReturnType<typeof setInterval> | null = null;
let step = 0;
let nextAt = 0;
let tune = new Tune();

function startNow() {
  const ctx = audioContext();
  if (!ctx || timer) return;
  bus ??= makeBus(ctx, ctx.destination);
  const now = ctx.currentTime;
  bus.out.gain.cancelScheduledValues(now);
  bus.out.gain.setValueAtTime(bus.out.gain.value, now);
  bus.out.gain.linearRampToValueAtTime(MUSIC_VOLUME, now + 2.5);
  step = 0;
  tune = new Tune();
  nextAt = now + 0.15;
  const tick = () => {
    // Schedule a little ahead so timers running late never stutter the music.
    while (nextAt < ctx.currentTime + 0.5) {
      playStep(ctx, bus!, tune, step, nextAt);
      nextAt += EIGHTH;
      step++;
    }
  };
  tick();
  timer = setInterval(tick, 150);
}

function stopNow() {
  if (!timer) return;
  clearInterval(timer);
  timer = null;
  const ctx = audioContext(false);
  if (ctx && bus) {
    const now = ctx.currentTime;
    bus.out.gain.cancelScheduledValues(now);
    bus.out.gain.setValueAtTime(bus.out.gain.value, now);
    bus.out.gain.linearRampToValueAtTime(0, now + 0.4);
  }
}

function update() {
  if (wanted && unlocked && !hidden && held === 0) startNow();
  else stopNow();
}

/** Turn the music on or off (it waits for the player's first tap: browsers insist). */
export function setMusicEnabled(on: boolean) {
  wanted = on;
  update();
}

/** Hush the music while something else has the speakers (an ad), and bring it back after. */
export async function withoutMusic<T>(run: () => Promise<T>): Promise<T> {
  held++;
  update();
  try {
    return await run();
  } finally {
    held--;
    update();
  }
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    hidden = document.visibilityState === 'hidden';
    update();
  });
  // Audio can only start from a tap or a key: try again on each until it's going.
  const kick = () => {
    unlocked = true;
    if (!wanted) return;
    if (timer) audioContext();
    else update();
  };
  window.addEventListener('pointerdown', kick, true);
  window.addEventListener('keydown', kick, true);
}
