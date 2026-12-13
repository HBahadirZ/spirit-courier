import './ui/style.css';
import { GameLoop } from './core/loop';
import { Input } from './core/input';
import { Stage } from './render/stage';
import { Backdrop } from './world/backdrop';
import { Courier } from './player/courier';
import { RIBBONBANK } from './content/palettes';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const pal = RIBBONBANK;

const stage = new Stage(canvas, pal.sky);
const input = new Input();
const backdrop = new Backdrop(stage, pal);
const courier = new Courier(pal.ink);
stage.scene.add(backdrop.root, courier.view);

// Exploration camera (GDD GD-14): (x + lookAhead, 2, 12) looking at (x + lookAhead, 1.5, 0)
const LOOK_AHEAD = 1.5;
const CAMERA_DAMP = 4;
let camX = 0;

const loop = new GameLoop({
  update(dt) {
    input.beginStep();
    courier.update(dt, input);
  },
  render(alpha, frameDt) {
    courier.syncView(alpha);
    const targetX = courier.view.position.x + courier.facing * LOOK_AHEAD;
    camX += (targetX - camX) * (1 - Math.exp(-CAMERA_DAMP * frameDt));
    stage.camera.position.set(camX, 2.6, 12);
    stage.camera.lookAt(camX, 1.8, 0);
    backdrop.update(camX);
    stage.render();
  },
});

loop.start();
