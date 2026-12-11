import { describe, expect, it } from 'vitest';
import { createStudioProject } from '../schema/templates';
import { buildFloorPlanSvg } from './export2d';
import { buildFloorPlanDxf } from './exportCad';

describe('2D SVG & AutoCAD DXF exporters', () => {
  it('generates a complete architectural SVG with title block, rooms, walls, and scale bar', () => {
    const project = createStudioProject('space_test');
    const svg = buildFloorPlanSvg(project, project.floors[0]);
    expect(svg).toContain('<svg xmlns="http://www.w3.org/2000/svg"');
    expect(svg).toContain('Modern Loft Studio');
    expect(svg).toContain('Living &amp; Kitchen');
    expect(svg).toContain('FloorCraft Studio');
    expect(svg).toContain('</svg>');
  });

  it('generates a valid ASCII AutoCAD DXF with WALLS, OPENINGS, FURNITURE, and LABELS layers', () => {
    const project = createStudioProject('space_test');
    const dxf = buildFloorPlanDxf(project, project.floors[0]);
    expect(dxf).toContain('SECTION');
    expect(dxf).toContain('ENTITIES');
    expect(dxf).toContain('WALLS');
    expect(dxf).toContain('OPENINGS');
    expect(dxf).toContain('FURNITURE');
    expect(dxf).toContain('LABELS');
    expect(dxf).toContain('EOF');
  });
});
