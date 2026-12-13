/**
 * Keyboard state with edge detection. Key-down timestamps use performance.now()
 * so combat can compare presses against hit markers independent of frame rate.
 */
export type Action = 'left' | 'right' | 'up' | 'down' | 'jump' | 'interact' | 'project' | 'pause' | 'confirm' | 'back';

const BINDINGS: Record<string, Action> = {
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
  KeyW: 'up', ArrowUp: 'up',
  KeyS: 'down', ArrowDown: 'down',
  Space: 'jump',
  KeyE: 'interact',
  KeyQ: 'project',
  Escape: 'pause',
  KeyP: 'pause',
  Enter: 'confirm',
  Backspace: 'back',
};

export class Input {
  private held = new Set<Action>();
  private pressedQueue: { action: Action; time: number }[] = [];
  private pressedThisStep = new Set<Action>();
  private stampsThisStep: { action: Action; time: number }[] = [];

  constructor(target: Window = window) {
    target.addEventListener('keydown', (e) => {
      const action = BINDINGS[e.code];
      if (!action) return;
      // let focused overlay buttons handle Enter/Space natively
      if ((e.target as HTMLElement | null)?.tagName === 'BUTTON' && (e.code === 'Enter' || e.code === 'Space')) return;
      e.preventDefault();
      if (e.repeat) return; // hold/repeat never counts as a new press
      this.held.add(action);
      this.pressedQueue.push({ action, time: performance.now() });
    });
    target.addEventListener('keyup', (e) => {
      const action = BINDINGS[e.code];
      if (action) this.held.delete(action);
    });
    target.addEventListener('blur', () => { this.held.clear(); this.pressedQueue.length = 0; });
  }

  /** Call once at the start of each simulation step. */
  beginStep(): void {
    this.pressedThisStep.clear();
    this.stampsThisStep = this.pressedQueue.slice();
    for (const p of this.pressedQueue) this.pressedThisStep.add(p.action);
    this.pressedQueue.length = 0;
  }

  /** Presses consumed this step with their wall-clock (performance.now) stamps. */
  stamps(): readonly { action: Action; time: number }[] {
    return this.stampsThisStep;
  }

  /** Drop queued presses (after pause, focus loss or a menu). */
  flush(): void {
    this.pressedQueue.length = 0;
    this.pressedThisStep.clear();
    this.stampsThisStep = [];
  }

  isHeld(a: Action): boolean {
    return this.held.has(a);
  }

  wasPressed(a: Action): boolean {
    return this.pressedThisStep.has(a);
  }

  axisX(): number {
    return (this.isHeld('right') ? 1 : 0) - (this.isHeld('left') ? 1 : 0);
  }
}
