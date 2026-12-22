import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { cloneForExport, WALL_CUTAWAY_DATA, withFullHeightWalls } from './wallCutaway';

function sceneWithLoweredWall() {
  const root = new THREE.Group();
  const wall = new THREE.Group();
  wall.userData = WALL_CUTAWAY_DATA;
  wall.scale.y = 0.16;
  wall.add(new THREE.Mesh(new THREE.BoxGeometry(4, 2.8, 0.2)));
  const lamp = new THREE.Group();
  lamp.scale.y = 0.5;
  root.add(wall, lamp);
  return { root, wall };
}

describe('wall cutaway exports', () => {
  it('exports full-height walls without touching the live view or other scales', () => {
    const { root, wall } = sceneWithLoweredWall();
    const copy = cloneForExport(root);
    const size = new THREE.Box3().setFromObject(copy.children[0]).getSize(new THREE.Vector3());
    expect(size.y).toBeCloseTo(2.8);
    expect(copy.children[1].scale.y).toBe(0.5);
    expect(wall.scale.y).toBe(0.16);
  });

  it('leaves the transform gizmo out of the exported model', () => {
    const { root } = sceneWithLoweredWall();
    root.add(Object.assign(new THREE.Object3D(), { isTransformControls: true }));
    expect(cloneForExport(root).children).toHaveLength(2);
  });

  it('restores lowered walls even when rendering fails', () => {
    const { root, wall } = sceneWithLoweredWall();
    expect(() =>
      withFullHeightWalls(root, () => {
        expect(wall.scale.y).toBe(1);
        throw new Error('context lost');
      })
    ).toThrow('context lost');
    expect(wall.scale.y).toBe(0.16);
  });
});
