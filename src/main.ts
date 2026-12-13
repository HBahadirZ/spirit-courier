import './ui/style.css';
import { GameLoop } from './core/loop';
import { Input } from './core/input';
import { Stage } from './render/stage';
import { Hud } from './ui/hud';
import { Game } from './game';
import { RIBBONBANK } from './content/palettes';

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
if (import.meta.env.DEV) Object.assign(window as object, { __game: game, __loop: loop, __input: input });
