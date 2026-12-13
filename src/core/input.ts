/**
 * Keyboard state with edge detection. Key-down timestamps use performance.now()
 * so combat can compare presses against hit markers independent of frame rate.
 */
export type Action = 'left' | 'right' | 'up' | 'down' | 'jump' | 'interact' | 'project' | 'pause';

const BINDINGS: Record<string, Action> = {
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
  KeyW: 'up', ArrowUp: 'up',
  KeyS: 'down', ArrowDown: 'down',
  Space: 'jump',
  KeyE: 'interact',
  KeyQ: 'project',
  Escape: 'pause',
};

export class Input {
  private held = new Set<Action>();
  private pressedQueue: { action: Action; time: number }[] = [];
  private pressedThisStep = new Set<Action>();

  constructor(target: Window = window) {
    target.addEventListener('keydown', (e) => {
      const action = BINDINGS[e.code];
      if (!action) return;
      e.preventDefault();
      if (e.repeat) return; // hold/repeat never counts as a new press
      this.held.add(action);
      this.pressedQueue.push({ action, time: performance.now() });
    });
    target.addEventListener('keyup', (e) => {
      const action = BINDINGS[e.code];
      if (action) this.held.delete(action);
    });
    target.addEventListener('blur', () => this.held.clear());
  }

  /** Call once at the start of each simulation step. */
  beginStep(): void {
    this.pressedThisStep.clear();
    for (const p of this.pressedQueue) this.pressedThisStep.add(p.action);
    this.pressedQueue.length = 0;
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
