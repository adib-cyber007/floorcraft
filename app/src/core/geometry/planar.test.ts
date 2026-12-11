import { describe, expect, it } from 'vitest';
import {
  buildRoomShapeVertices,
  detectRooms,
  evaluateWallPoint,
  pointInPolygon,
  signedPolygonArea,
  tessellateWallCenterline,
  wallArcLength,
} from './planar';
import { formatArea, formatLength } from './units';
import type { Wall, WallNode } from '../schema/types';

function wall(id: string, a: string, b: string, curveOffset = 0): Wall {
  return {
    id,
    startNodeId: a,
    endNodeId: b,
    curveOffset,
    thickness: 0.16,
    height: 2.8,
    frontMaterial: { materialId: 'paint-white' },
    backMaterial: { materialId: 'paint-white' },
    openings: [],
  };
}

describe('planar CAD geometry', () => {
  it('detects a single rectangular room with exact area and perimeter', () => {
    const nodes: WallNode[] = [
      { id: 'n0', x: 0, y: 0 },
      { id: 'n1', x: 5, y: 0 },
      { id: 'n2', x: 5, y: 4 },
      { id: 'n3', x: 0, y: 4 },
    ];
    const walls = [wall('w0', 'n0', 'n1'), wall('w1', 'n1', 'n2'), wall('w2', 'n2', 'n3'), wall('w3', 'n3', 'n0')];
    const rooms = detectRooms(nodes, walls);
    expect(rooms).toHaveLength(1);
    expect(rooms[0].area).toBeCloseTo(20, 2);
    expect(rooms[0].perimeter).toBeCloseTo(18, 2);
    expect(pointInPolygon({ x: 2.5, y: 2 }, rooms[0].polygon)).toBe(true);
    expect(pointInPolygon({ x: 6, y: 2 }, rooms[0].polygon)).toBe(false);
  });

  it('detects two adjacent rooms separated by a partition wall and preserves room metadata', () => {
    const nodes: WallNode[] = [
      { id: 'n0', x: 0, y: 0 },
      { id: 'n1', x: 4, y: 0 },
      { id: 'n2', x: 7, y: 0 },
      { id: 'n3', x: 7, y: 4 },
      { id: 'n4', x: 4, y: 4 },
      { id: 'n5', x: 0, y: 4 },
    ];
    const walls = [
      wall('w0', 'n0', 'n1'),
      wall('w1', 'n1', 'n2'),
      wall('w2', 'n2', 'n3'),
      wall('w3', 'n3', 'n4'),
      wall('w4', 'n4', 'n5'),
      wall('w5', 'n5', 'n0'),
      wall('w6', 'n1', 'n4'),
    ];
    const first = detectRooms(nodes, walls);
    expect(first).toHaveLength(2);
    const areas = first.map((r) => r.area).sort((a, b) => a - b);
    expect(areas[0]).toBeCloseTo(12, 2);
    expect(areas[1]).toBeCloseTo(16, 2);

    first[0].name = 'Kitchen';
    const second = detectRooms(nodes, walls, first);
    expect(second.some((r) => r.name === 'Kitchen')).toBe(true);
  });

  it('evaluates curved walls with midpoint reaching exact curveOffset', () => {
    const start = { x: 0, y: 0 };
    const end = { x: 4, y: 0 };
    const mid = evaluateWallPoint(start, end, 0.75, 0.5);
    expect(mid.x).toBeCloseTo(2, 4);
    expect(mid.y).toBeCloseTo(0.75, 4);
    expect(wallArcLength(start, end, 0.75)).toBeGreaterThan(4);
    expect(tessellateWallCenterline(start, end, 0.75, 12)).toHaveLength(13);
  });

  it('builds positive-area preset room polygons', () => {
    for (const preset of ['rectangle', 'l-shape', 't-shape', 'octagon'] as const) {
      const verts = buildRoomShapeVertices(preset, 0, 0, 5, 4);
      expect(signedPolygonArea(verts)).toBeGreaterThan(5);
    }
  });

  it('formats metric and imperial lengths and areas cleanly', () => {
    expect(formatLength(2.5, 'metric')).toBe('2.50 m');
    expect(formatLength(0.45, 'metric')).toBe('45 cm');
    expect(formatLength(3.048, 'imperial')).toBe("10'");
    expect(formatArea(20, 'metric')).toBe('20.0 m²');
    expect(formatArea(20, 'imperial')).toBe('215 sq ft');
  });
});
