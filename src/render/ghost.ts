import { Mesh, MeshBasicMaterial, type Object3D } from 'three';

/** Make every mesh translucent and drawn above the world (spirit layer). */
export function ghostify(root: Object3D, opacity: number, renderOrder = 20): void {
  root.traverse((o) => {
    if (o instanceof Mesh) {
      const m = o.material as MeshBasicMaterial;
      m.transparent = true;
      m.opacity = opacity;
      m.depthTest = false;
      m.depthWrite = false;
      o.renderOrder = renderOrder;
    }
  });
}

/** Set opacity on an already-transparent group (fades, purification). */
export function setOpacity(root: Object3D, opacity: number): void {
  root.traverse((o) => {
    if (o instanceof Mesh) {
      const m = o.material as MeshBasicMaterial;
      if (!m.transparent) { m.transparent = true; m.depthWrite = false; }
      m.opacity = opacity;
    }
  });
}
