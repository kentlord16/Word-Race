/** Active play time in whole milliseconds. Inputs and the HUD sample the same
 * clock, even when a slow frame or a suspended tab delays the next paint. */
export class PlayClock {
  private banked: number;
  private since: number | null = null;

  constructor(elapsedMs = 0) {
    this.banked = elapsedMs;
  }

  start(now: number) {
    this.since ??= now;
  }

  private sample(now: number) {
    return this.banked + (this.since === null ? 0 : Math.max(0, now - this.since));
  }

  pause(now: number) {
    this.banked = this.sample(now);
    this.since = null;
  }

  elapsed(now: number) {
    return Math.floor(this.sample(now));
  }
}
