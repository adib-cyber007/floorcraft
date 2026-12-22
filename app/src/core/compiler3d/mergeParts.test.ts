import { createElement as h, Fragment } from 'react';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { mergeParts } from './mergeParts';

const wood = new THREE.MeshStandardMaterial();
const metal = new THREE.MeshStandardMaterial();
const box = (props: object, ...children: React.ReactNode[]) =>
  h('mesh', props as never, h('boxGeometry', { args: [1, 1, 1] } as never), ...children);

describe('mergeParts', () => {
  it('makes one mesh per material and keeps every part in place', () => {
    const { parts } = mergeParts(
      h('group', { position: [10, 0, 0], rotation: [0, Math.PI / 2, 0] } as never,
        box({ material: wood, position: [2, 0, 0], castShadow: true }),
        h(Fragment, null, box({ material: wood, receiveShadow: true }), box({ material: metal }))
      )
    );
    expect(parts).toHaveLength(2);
    const [woodPart, metalPart] = parts;
    expect(woodPart).toMatchObject({ material: wood, castShadow: true, receiveShadow: true });
    expect(metalPart.castShadow).toBe(false);
    woodPart.geometry.computeBoundingBox();
    const { min, max } = woodPart.geometry.boundingBox!;
    // The first box sits at local x=2, which the group's quarter turn moves to z=-2.
    [9.5, -0.5, -2.5].forEach((v, i) => expect(min.getComponent(i)).toBeCloseTo(v));
    [10.5, 0.5, 0.5].forEach((v, i) => expect(max.getComponent(i)).toBeCloseTo(v));
  });

  it('merges inline materials with equal settings and keeps lights', () => {
    const red = () => h('meshStandardMaterial', { color: '#ff0000' } as never);
    const { parts, lights } = mergeParts([
      h(Fragment, { key: 1 }, box({}, red()), box({}, red())),
      h('pointLight', { key: 2 } as never),
    ]);
    expect(parts).toHaveLength(1);
    expect(lights).toHaveLength(1);
  });

  it('keeps see-through parts separate so they can be sorted by depth', () => {
    const glass = new THREE.MeshStandardMaterial({ transparent: true });
    const { parts } = mergeParts([
      box({ key: 1, material: glass, position: [0, 0, -1] }),
      box({ key: 2, material: glass, position: [0, 0, 1] }),
    ]);
    expect(parts.map((p) => new THREE.Vector3().setFromMatrixPosition(p.matrix).z)).toEqual([-1, 1]);
  });

  it('rejects elements it would otherwise drop', () => {
    expect(() => mergeParts(h('sprite' as never))).toThrow('<sprite>');
  });
});
