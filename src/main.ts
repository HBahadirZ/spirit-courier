import './ui/style.css';
import { GameLoop } from './core/loop';
import { Input } from './core/input';
import { Stage } from './render/stage';
import { Hud } from './ui/hud';
import { TouchControls } from './ui/touch';
import { Game } from './game';
import { RIBBONBANK } from './content/palettes';
import { chapterById } from './content/chapters';
import { sfx } from './audio/sfx';

// audio: fetch now, start on the first press (browsers require a gesture)
sfx.preload(import.meta.env.BASE_URL);
for (const ev of ['pointerdown', 'keydown', 'touchstart'] as const) {
  window.addEventListener(ev, () => sfx.unlock(), { capture: true });
}

const canvas = document.getElementById('game') as HTMLCanvasElement;
const stage = new Stage(canvas, RIBBONBANK.sky);
const input = new Input();
const hud = new Hud();
new TouchControls(input, document.body, () => { hud.touchMode = true; });
const game = new Game(stage, input, hud);

const loop = new GameLoop({
  update: (dt, simMs) => game.update(dt, simMs),
  render: (alpha, frameDt) => game.render(alpha, frameDt),
});
loop.start();

// Dev-only inspection hook; removed from production builds by Vite.
if (import.meta.env.DEV) {
  // Deterministic test harness: stop the loop and step the simulation by hand.
  let simT = 0;
  const key = (type: string, code: string) => window.dispatchEvent(new KeyboardEvent(type, { code }));
  const step = (n = 1) => {
    for (let i = 0; i < n; i++) { simT += 1000 / 60; game.update(1 / 60, simT); game.render(0, 1 / 60); }
  };
  Object.assign(window as object, {
    __game: game, __loop: loop, __input: input,
    __manual: () => { loop.stop(); simT = loop.simTime; },
    step,
    down: (c: string) => key('keydown', c),
    up: (c: string) => key('keyup', c),
    tap: (c: string) => { key('keydown', c); step(1); key('keyup', c); },
    /** Close-up still of point (x, y): camera offset (dx, dy, dz) from it. Call after __manual(). */
    shot: (x: number, y: number, dx: number, dy: number, dz: number, fov = 30) => {
      const st = (game as unknown as { stage: { camera: import('three').PerspectiveCamera; renderer: import('three').WebGLRenderer; scene: import('three').Scene } }).stage;
      const c = st.camera;
      c.position.set(x + dx, y + dy, dz);
      c.fov = fov;
      c.updateProjectionMatrix();
      c.lookAt(x, y, 0);
      st.renderer.render(st.scene, c);
    },
    /** Jump to chapter `ch` at x with a fresh save state (dev only). */
    /** Jump to a chapter at x; fights already behind x count as resolved unless `resolved` is given. */
    goto: (ch: string, x: number, unlocks: string[] = [], resolved?: string[]) => {
      const g = game as unknown as { loadChapter(p: unknown): void; mode: string };
      const def = chapterById(ch);
      const behind = resolved ?? (def?.encounters ?? []).filter((e) => e.triggerX < x - 2).map((e) => e.id);
      g.loadChapter({ version: 1, chapter: ch, spawnX: x, spawnY: 0, hp: 100, maxHp: 100, energy: 6, maxEnergy: 6, unlocks, flags: [], resolved: behind, memories: [] });
      g.mode = 'explore';
      hud.hideOverlay();
    },
    /** Run each capture function and tile the frames into one overlay image (click to hide). */
    grid: (shots: (() => void)[], cols = 3) => {
      const gl = stage.renderer.domElement;
      const W = gl.width / 2, H = gl.height / 2;
      const n = shots.length, c = Math.min(n, cols);
      const cv = document.createElement('canvas');
      cv.width = W * c; cv.height = H * Math.ceil(n / c);
      const cx = cv.getContext('2d')!;
      shots.forEach((f, i) => { f(); cx.drawImage(gl, (i % c) * W, Math.floor(i / c) * H, W, H); });
      let el = document.getElementById('__sheet') as HTMLImageElement | null;
      if (!el) {
        el = document.createElement('img');
        el.id = '__sheet';
        el.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;object-fit:contain;background:#222;z-index:99999';
        el.onclick = () => { el!.style.display = 'none'; };
        document.body.appendChild(el);
      }
      el.src = cv.toDataURL();
      el.style.display = 'block';
    },
    begin: () => {
      const b = [...document.querySelectorAll<HTMLButtonElement>('.overlay button')].find((x) => /Begin|New/.test(x.textContent ?? ''));
      b?.click();
      (document.activeElement as HTMLElement | null)?.blur();
    },
  });
}
