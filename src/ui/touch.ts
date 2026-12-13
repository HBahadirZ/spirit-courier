import type { Action, Input } from '../core/input';

/**
 * On-screen controls for phones and tablets. Nothing is shown until the first
 * touch, so mouse and keyboard players never see them. Each button holds its
 * action while pressed (pointer capture keeps it held if the thumb slides).
 */
interface Btn { action: Action; label: string; cls: string }

const MOVE: Btn[] = [
  { action: 'up', label: '▲', cls: 'tb-up' },
  { action: 'left', label: '◀', cls: 'tb-left' },
  { action: 'right', label: '▶', cls: 'tb-right' },
  { action: 'down', label: '▼', cls: 'tb-down' },
];
const ACTS: Btn[] = [
  { action: 'project', label: 'Spirit\nparry', cls: 'tb-project' },
  { action: 'interact', label: 'Act', cls: 'tb-interact' },
  { action: 'jump', label: 'Jump\ndodge', cls: 'tb-jump' },
];

export class TouchControls {
  private root: HTMLDivElement;

  constructor(private input: Input, parent: HTMLElement, private onReveal: () => void = () => undefined) {
    this.root = document.createElement('div');
    this.root.className = 'touch';
    parent.appendChild(this.root);
    const move = this.group('touch-move');
    for (const b of MOVE) this.button(move, b);
    const acts = this.group('touch-acts');
    for (const b of ACTS) this.button(acts, b);
    const hint = document.createElement('div');
    hint.className = 'rotate-hint';
    hint.textContent = 'Turn your phone sideways to play';
    this.root.appendChild(hint);
    const pause = this.group('touch-pause');
    this.button(pause, { action: 'pause', label: 'II', cls: 'tb-pause' });
    const reveal = (e: Event) => {
      if (e.type === 'pointerdown' && (e as PointerEvent).pointerType !== 'touch') return;
      if (!this.root.classList.contains('on')) this.onReveal();
      this.root.classList.add('on');
    };
    window.addEventListener('touchstart', reveal, { passive: true });
    window.addEventListener('pointerdown', reveal, { passive: true });
  }

  private group(cls: string): HTMLDivElement {
    const g = document.createElement('div');
    g.className = cls;
    this.root.appendChild(g);
    return g;
  }

  private button(parent: HTMLElement, b: Btn): void {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = `tb ${b.cls}`;
    el.textContent = b.label;
    el.setAttribute('aria-label', b.label.replace('\n', ' '));
    el.tabIndex = -1;
    const up = (e: PointerEvent) => {
      el.classList.remove('down');
      this.input.virtualUp(b.action);
      try { if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId); } catch { /* already released */ }
    };
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      try { el.setPointerCapture(e.pointerId); } catch { /* capture is a nicety; the press still counts */ }
      el.classList.add('down');
      this.input.virtualDown(b.action);
    });
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    parent.appendChild(el);
  }
}
