import './ui/style.css';
import { GameLoop } from './core/loop';
import { Input } from './core/input';
import { Stage } from './render/stage';
import { Hud } from './ui/hud';
import { Game } from './game';
import { RIBBONBANK } from './content/palettes';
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
    begin: () => {
      const b = [...document.querySelectorAll<HTMLButtonElement>('.overlay button')].find((x) => /Begin|New/.test(x.textContent ?? ''));
      b?.click();
      (document.activeElement as HTMLElement | null)?.blur();
    },
  });
}
