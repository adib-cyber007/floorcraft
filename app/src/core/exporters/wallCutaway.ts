import type * as THREE from 'three';

/** Marks groups that the 3D view shortens vertically so walls do not block the camera. */
export const WALL_CUTAWAY_DATA = { wallCutaway: true };

/** Runs a synchronous render with every wall at full height, then restores the current view. */
export function withFullHeightWalls(root: THREE.Object3D, render: () => void) {
  const restore: Array<[THREE.Object3D, number]> = [];
  root.traverse((o) => {
    if (!o.userData.wallCutaway) return;
    restore.push([o, o.scale.y]);
    o.scale.y = 1;
  });
  try {
    render();
  } finally {
    for (const [o, y] of restore) o.scale.y = y;
  }
}

/** Copies the model with full-height walls and without the transform gizmo. */
export function cloneForExport<T extends THREE.Object3D>(source: T): T {
  const copy = source.clone(false);
  if (source.userData.wallCutaway) copy.scale.y = 1;
  for (const child of source.children) {
    if ('isTransformControls' in child) continue;
    copy.add(cloneForExport(child));
  }
  copy.updateMatrixWorld(true);
  return copy;
}
