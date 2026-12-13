import { Color, PerspectiveCamera, Scene, WebGLRenderer } from 'three';

const MAX_DPR = 1.5;

/** Renderer, scene and perspective camera; keeps the canvas filling the window. */
export class Stage {
  readonly renderer: WebGLRenderer;
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(40, 1, 0.1, 600);

  constructor(canvas: HTMLCanvasElement, sky: string) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true });
    this.scene.background = new Color(sky);
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  resize(): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, MAX_DPR));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  /** Half-width of the visible region at a given world depth z (camera looks down -Z). */
  halfWidthAt(z: number): number {
    const dist = this.camera.position.z - z;
    const halfH = Math.tan((this.camera.fov * Math.PI) / 360) * dist;
    return halfH * this.camera.aspect;
  }

  render(): void {
    this.renderer.render(this.scene, this.camera);
  }
}
