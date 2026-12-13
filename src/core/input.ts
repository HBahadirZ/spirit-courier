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

/**
 * Standard-mapping gamepad: A jump/dodge, X interact, Y project/parry,
 * B back, Start pause, d-pad or left stick to move. Shoulders mirror X and Y
 * so parry and dodge can sit under different hands.
 */
const PAD_BUTTONS: [number, Action][] = [
  [0, 'jump'], [1, 'back'], [2, 'interact'], [3, 'project'],
  [4, 'project'], [5, 'interact'], [9, 'pause'], [8, 'pause'],
  [12, 'up'], [13, 'down'], [14, 'left'], [15, 'right'],
];
const STICK_DEAD = 0.45;

export class Input {
  private held = new Set<Action>();
  /** actions currently held by the gamepad (kept apart so keyboard keyup never cancels them) */
  private padHeld = new Set<Action>();
  /** true while the controller is the device used most recently */
  padActive = false;
  /** actions held by on-screen touch buttons */
  private touchHeld = new Set<Action>();
  /** true once an on-screen touch button has been used */
  touchActive = false;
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
      this.padActive = false; // prompts follow whichever device was used last
      this.held.add(action);
      this.pressedQueue.push({ action, time: performance.now() });
    });
    target.addEventListener('keyup', (e) => {
      const action = BINDINGS[e.code];
      if (action) this.held.delete(action);
    });
    target.addEventListener('blur', () => { this.held.clear(); this.touchHeld.clear(); this.pressedQueue.length = 0; });
  }

  /** Call once at the start of each simulation step. */
  beginStep(): void {
    this.pollPad();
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
    return this.held.has(a) || this.padHeld.has(a) || this.touchHeld.has(a);
  }

  /** On-screen button pressed: same edge and timestamp path as a key. */
  virtualDown(a: Action): void {
    this.touchActive = true;
    if (this.touchHeld.has(a)) return;
    this.touchHeld.add(a);
    this.pressedQueue.push({ action: a, time: performance.now() });
  }

  virtualUp(a: Action): void {
    this.touchHeld.delete(a);
  }

  /** Controller rumble on the pads in use; silently does nothing where unsupported or no pad has been used. */
  rumble(weak: number, strong: number, ms: number): void {
    if (!this.padActive || typeof navigator === 'undefined' || !navigator.getGamepads) return;
    for (const pad of navigator.getGamepads()) {
      const act = (pad as (Gamepad & { vibrationActuator?: { playEffect?: (t: string, p: object) => Promise<unknown> } }) | null)?.vibrationActuator;
      act?.playEffect?.('dual-rumble', { duration: ms, weakMagnitude: weak, strongMagnitude: strong })?.catch(() => undefined);
    }
  }

  private pollPad(): void {
    const pads = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : [];
    const now = new Set<Action>();
    for (const pad of pads) {
      if (!pad || !pad.connected) continue;
      for (const [i, a] of PAD_BUTTONS) if (pad.buttons[i]?.pressed) now.add(a);
      const ax = pad.axes[0] ?? 0, ay = pad.axes[1] ?? 0;
      if (ax < -STICK_DEAD) now.add('left');
      if (ax > STICK_DEAD) now.add('right');
      if (ay < -STICK_DEAD) now.add('up');
      if (ay > STICK_DEAD) now.add('down');
    }
    const t = performance.now();
    for (const a of now) {
      if (!this.padHeld.has(a)) {
        this.pressedQueue.push({ action: a, time: t });
        this.padActive = true;
      }
    }
    this.padHeld = now;
  }

  wasPressed(a: Action): boolean {
    return this.pressedThisStep.has(a);
  }

  axisX(): number {
    return (this.isHeld('right') ? 1 : 0) - (this.isHeld('left') ? 1 : 0);
  }
}
