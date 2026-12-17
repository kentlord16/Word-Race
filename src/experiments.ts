// A/B tests for soft launch. Each install lands in one arm of each experiment, the same arm every
// launch (hashed from its install id), and every analytics event carries the arms (see `armsOf`).
// To end a test, leave one arm in its list: everyone gets it.

export const EXPERIMENTS = {
  /** A brand-new player's first game: today's daily tower (3 to 9 letters, one miss ends it), or
   *  Tower City level 1 (three short floors: a quick first win). Read it on day-1 and day-7 retention. */
  first_game: ['daily', 'city'],
} as const satisfies Record<string, readonly string[]>;

export type Experiment = keyof typeof EXPERIMENTS;
export type Arm<E extends Experiment> = (typeof EXPERIMENTS)[E][number];

/** FNV-1a: a small, stable string hash. */
function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** QA can pin an arm on a device: localStorage `word-tower-arm:<experiment>` = arm. */
function pinned<E extends Experiment>(name: E): Arm<E> | null {
  try {
    const v = localStorage.getItem(`word-tower-arm:${name}`);
    return (EXPERIMENTS[name] as readonly string[]).includes(v ?? '') ? (v as Arm<E>) : null;
  } catch {
    return null;
  }
}

/** This install's arm of an experiment. */
export function armOf<E extends Experiment>(installId: string, name: E): Arm<E> {
  const arms = EXPERIMENTS[name] as readonly Arm<E>[];
  return pinned(name) ?? arms[hash(`${name}:${installId}`) % arms.length];
}

/** Every experiment's arm, as analytics properties (`exp_first_game: 'city'`). */
export function armsOf(installId: string): Record<string, string> {
  return Object.fromEntries((Object.keys(EXPERIMENTS) as Experiment[]).map((name) => [`exp_${name}`, armOf(installId, name)]));
}
