/**
 * Fixed-timestep simulation loop with bounded catch-up and render interpolation.
 * Simulation pauses when the tab is hidden so reactive-defense timing is never
 * resolved while the player cannot see the game (GDD GD-16/GD-17).
 */
export const SIM_HZ = 60;
export const SIM_DT = 1 / SIM_HZ;
const MAX_STEPS_PER_FRAME = 5;

export interface LoopHooks {
  /** Advance game state by exactly SIM_DT seconds. `simTimeMs` is monotonic sim time. */
  update(dt: number, simTimeMs: number): void;
  /** Draw; `alpha` in [0,1) is the fraction toward the next sim step. */
  render(alpha: number, frameDt: number): void;
}

export class GameLoop {
  private accumulator = 0;
  private last = 0;
  private running = false;
  private simTimeMs = 0;
  private rafId = 0;

  constructor(private hooks: LoopHooks) {
    document.addEventListener('visibilitychange', () => {
      // Drop accumulated time so returning to the tab doesn't fast-forward.
      this.last = performance.now();
      this.accumulator = 0;
    });
  }

  get simTime(): number {
    return this.simTimeMs;
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    this.rafId = requestAnimationFrame(this.tick);
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.rafId);
  }

  private tick = (now: number): void => {
    if (!this.running) return;
    const frameDt = Math.min((now - this.last) / 1000, 0.25);
    this.last = now;

    if (!document.hidden) {
      this.accumulator += frameDt;
      let steps = 0;
      while (this.accumulator >= SIM_DT && steps < MAX_STEPS_PER_FRAME) {
        this.simTimeMs += SIM_DT * 1000;
        this.hooks.update(SIM_DT, this.simTimeMs);
        this.accumulator -= SIM_DT;
        steps++;
      }
      if (steps === MAX_STEPS_PER_FRAME) this.accumulator = 0;
    }

    this.hooks.render(this.accumulator / SIM_DT, frameDt);
    this.rafId = requestAnimationFrame(this.tick);
  };
}
