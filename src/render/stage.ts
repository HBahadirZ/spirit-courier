import { Color, Mesh, MeshBasicMaterial, PerspectiveCamera, PlaneGeometry, Scene, Vector3, WebGLRenderer } from 'three';

const MAX_DPR = 1.5;

/** Renderer, scene and perspective camera; keeps the canvas filling the window. */
export class Stage {
  readonly renderer: WebGLRenderer;
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(40, 1, 0.1, 600);

  /** Pale wash over the physical world while projected; spirit objects draw above it. */
  readonly spiritVeil: Mesh;

  constructor(canvas: HTMLCanvasElement, sky: string) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true });
    this.scene.background = new Color(sky);
    this.spiritVeil = new Mesh(
      new PlaneGeometry(4, 4),
      new MeshBasicMaterial({ color: '#C9D6EE', transparent: true, opacity: 0.4, depthTest: false, depthWrite: false }),
    );
    this.spiritVeil.position.set(0, 0, -0.2);
    this.spiritVeil.renderOrder = 15;
    this.spiritVeil.visible = false;
    this.camera.add(this.spiritVeil);
    this.scene.add(this.camera);
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  setSky(sky: string): void {
    (this.scene.background as Color).set(sky);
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

  /** World point → CSS pixel position. */
  toScreen(x: number, y: number, z = 0): { x: number; y: number } {
    const v = new Vector3(x, y, z).project(this.camera);
    return { x: (v.x * 0.5 + 0.5) * window.innerWidth, y: (-v.y * 0.5 + 0.5) * window.innerHeight };
  }

  render(): void {
    this.renderer.render(this.scene, this.camera);
  }
}
