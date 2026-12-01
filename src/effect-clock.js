// A shared timeline keeps preview, thumbnails and captured frames in sync.
// Sampling before a speed/pause change prevents animation jumps.
export class EffectClock {
  constructor(speed = 1, paused = false) {
    this.speed = speed; this.paused = paused; this.elapsed = 0; this.last = null;
  }
  sample(now = performance.now()) {
    if (this.last !== null && !this.paused) this.elapsed += Math.max(0, now - this.last) / 1000 * this.speed;
    this.last = now;
    return this.elapsed;
  }
  configure(speed, paused, now = performance.now()) {
    this.sample(now);
    this.speed = speed; this.paused = paused;
  }
}
