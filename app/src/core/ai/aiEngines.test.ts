import { describe, expect, it } from 'vitest';
import { detectRooms, uid } from '../geometry/planar';
import { createStudioProject } from '../schema/templates';
import { interpretCopilotPrompt } from './copilotEngine';
import { extractWallSegmentsFromMask } from './floorPlanVectorizer';
import { generateSmartRoomLayout } from './smartFurnish';
import type { Wall, WallNode } from '../schema/types';

describe('Phase 6B AI Spatial Engines', () => {
  it('vectorizes a binary architectural floor plan bitmap into walls that form closed rooms', () => {
    const w = 240;
    const h = 180;
    const mask = new Uint8Array(w * h);
    const fillRect = (x0: number, y0: number, x1: number, y1: number) => {
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          mask[y * w + x] = 1;
        }
      }
    };
    // Outer rectangle (30..210 x 30..150) + interior vertical wall at x=120
    fillRect(30, 30, 210, 36);
    fillRect(30, 144, 210, 150);
    fillRect(30, 30, 36, 150);
    fillRect(204, 30, 210, 150);
    fillRect(117, 30, 123, 150);

    const res = extractWallSegmentsFromMask(mask, w, h, {
      luminanceThreshold: 140,
      targetWidthMeters: 9,
      snapToleranceMeters: 0.35,
    });
    expect(res.walls.length).toBeGreaterThanOrEqual(4);

    // Feed recovered walls into planar room detection
    const nodes: WallNode[] = [];
    const getOrAdd = (x: number, y: number) => {
      const ex = nodes.find((n) => Math.hypot(n.x - x, n.y - y) < 0.35);
      if (ex) return ex.id;
      const id = uid('n');
      nodes.push({ id, x, y });
      return id;
    };
    const walls: Wall[] = [];
    for (const seg of res.walls) {
      const a = getOrAdd(seg.start.x, seg.start.y);
      const b = getOrAdd(seg.end.x, seg.end.y);
      if (a !== b) {
        walls.push({
          id: uid('w'),
          startNodeId: a,
          endNodeId: b,
          curveOffset: 0,
          thickness: seg.thickness,
          height: 2.8,
          frontMaterial: { materialId: 'paint-white' },
          backMaterial: { materialId: 'paint-white' },
          openings: [],
        });
      }
    }
    const rooms = detectRooms(nodes, walls);
    expect(rooms.length).toBeGreaterThanOrEqual(1);
  });

  it('auto furnishes rooms across functions and curated styles', () => {
    const project = createStudioProject('space_test');
    const room = project.floors[0].rooms[0];
    const layout = generateSmartRoomLayout(room, 'living', 'midcentury');
    expect(layout.items.length).toBeGreaterThanOrEqual(4);
    expect(layout.floorMaterial.materialId).toBe('wood-herringbone');
  });

  it('interprets natural language copilot design commands cleanly', () => {
    const project = createStudioProject('space_test');
    const floor = project.floors[0];

    const r1 = interpretCopilotPrompt('Furnish Bedroom Alcove in Warm Midcentury style', project, floor);
    expect(r1.actions.some((a) => a.type === 'furnish-room')).toBe(true);

    const r2 = interpretCopilotPrompt('Change Bathroom floor to Carrara marble and switch to golden hour', project, floor);
    expect(r2.actions.some((a) => a.type === 'set-room-floor' && a.materialId === 'stone-marble')).toBe(true);
    expect(r2.actions.some((a) => a.type === 'set-environment')).toBe(true);

    const r3 = interpretCopilotPrompt('Analyze my floor plan', project, floor);
    expect(r3.message).toContain('Modern Loft Studio');
  });
});
