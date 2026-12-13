import { Mesh, MeshBasicMaterial, type Object3D } from 'three';

/** Per-mesh opacity factor (spirit's faint second contour uses 0.4). */
const alphaK = (o: Object3D): number => (o.userData.alphaK as number | undefined) ?? 1;

/**
 * Make every mesh translucent and drawn above the world (spirit layer).
 * Ink hulls draw one step earlier so the fills cover their insides.
 */
export function ghostify(root: Object3D, opacity: number, renderOrder = 20): void {
  root.traverse((o) => {
    if (o instanceof Mesh) {
      const m = o.material as MeshBasicMaterial;
      m.transparent = true;
      m.opacity = opacity * alphaK(o);
      m.depthTest = false;
      m.depthWrite = false;
      o.renderOrder = o.userData.hull ? renderOrder - 1 : renderOrder;
    }
  });
}

/** Set opacity on an already-transparent group (fades, purification). */
export function setOpacity(root: Object3D, opacity: number): void {
  root.traverse((o) => {
    if (o instanceof Mesh) {
      const m = o.material as MeshBasicMaterial;
      if (!m.transparent) { m.transparent = true; m.depthWrite = false; }
      m.opacity = opacity * alphaK(o);
    }
  });
}
