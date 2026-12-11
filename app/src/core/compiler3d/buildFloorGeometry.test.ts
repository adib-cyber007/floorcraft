import { describe, expect, it } from 'vitest';
import {
  compileFloorWalls,
  compileRoofGeometry,
  compileRoomSlabGeometry,
  compileWallGeometry,
} from './buildFloorGeometry';
import { createStudioProject } from '../schema/templates';
import type { Wall } from '../schema/types';

describe('deterministic 3D floor compiler', () => {
  it('compiles a straight wall with a door and window into multi-group cutout geometry', () => {
    const wall: Wall = {
      id: 'w_test',
      startNodeId: 'a',
      endNodeId: 'b',
      curveOffset: 0,
      thickness: 0.2,
      height: 2.8,
      frontMaterial: { materialId: 'paint-white' },
      backMaterial: { materialId: 'tile-subway' },
      openings: [
        {
          id: 'op_door',
          kind: 'door',
          t: 0.25,
          width: 0.9,
          height: 2.1,
          sillHeight: 0,
          swing: 'left',
          flip: false,
          openAngle: 30,
          frameColor: '#222222',
        },
        {
          id: 'op_win',
          kind: 'window',
          t: 0.72,
          width: 1.4,
          height: 1.2,
          sillHeight: 0.9,
          swing: 'left',
          flip: false,
          openAngle: 0,
          frameColor: '#222222',
        },
      ],
    };

    const compiled = compileWallGeometry(wall, { x: 0, y: 0 }, { x: 6, y: 0 });
    expect(compiled.openings).toHaveLength(2);
    expect(compiled.geometry.getAttribute('position').count).toBeGreaterThan(40);
    expect(compiled.geometry.groups.some((g) => g.materialIndex === 0)).toBe(true);
    expect(compiled.geometry.groups.some((g) => g.materialIndex === 1)).toBe(true);
    expect(compiled.geometry.groups.some((g) => g.materialIndex === 2)).toBe(true);
  });

  it('compiles a curved wall into smooth multi-segment 3D mesh', () => {
    const wall: Wall = {
      id: 'w_curve',
      startNodeId: 'a',
      endNodeId: 'b',
      curveOffset: 0.6,
      thickness: 0.18,
      height: 2.8,
      frontMaterial: { materialId: 'wood-slat' },
      backMaterial: { materialId: 'paint-white' },
      openings: [],
    };
    const compiled = compileWallGeometry(wall, { x: 0, y: 0 }, { x: 0, y: 5 });
    expect(compiled.geometry.getAttribute('position').count).toBeGreaterThan(200);
    expect(compiled.frontMaterialId).toBe('wood-slat');
  });

  it('compiles the entire Modern Loft Studio template into walls, room slabs, and roof', () => {
    const project = createStudioProject('space_test');
    const floor = project.floors[0];
    const walls = compileFloorWalls(floor);
    expect(walls.length).toBe(floor.walls.length);
    expect(floor.rooms.length).toBe(3);

    for (const r of floor.rooms) {
      const slab = compileRoomSlabGeometry(r, r.floorElevation);
      expect(slab).not.toBeNull();
      expect(slab!.getAttribute('position').count).toBeGreaterThanOrEqual(6);
    }

    const roof = compileRoofGeometry(floor);
    expect(roof).not.toBeNull();
    expect(roof!.getAttribute('position').count).toBeGreaterThanOrEqual(18);
  });
});
