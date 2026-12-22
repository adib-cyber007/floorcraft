import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { OBJExporter } from 'three/examples/jsm/exporters/OBJExporter.js';
import { getScene3DBridge } from '../../editor3d/sceneBridge';
import {
  evaluateWallPoint,
  evaluateWallTangent,
  getNodeMap,
  getWallEndpoints,
  tessellateWallCenterline,
} from '../geometry/planar';
import { formatArea } from '../geometry/units';
import type { Floor, Project } from '../schema/types';
import { cloneForExport } from './wallCutaway';

function dxfLine(layer: string, x1: number, y1: number, x2: number, y2: number): string {
  // Flip Y so CAD coordinates are right-handed (+Y up)
  return [
    '0', 'LINE',
    '8', layer,
    '10', x1.toFixed(4),
    '20', (-y1).toFixed(4),
    '30', '0.0',
    '11', x2.toFixed(4),
    '21', (-y2).toFixed(4),
    '31', '0.0',
  ].join('\n');
}

function dxfText(layer: string, x: number, y: number, height: number, text: string): string {
  return [
    '0', 'TEXT',
    '8', layer,
    '10', x.toFixed(4),
    '20', (-y).toFixed(4),
    '30', '0.0',
    '40', height.toFixed(3),
    '1', text,
  ].join('\n');
}

/**
 * Generates an AutoCAD R12 compatible ASCII DXF file in meters with layered
 * WALLS, OPENINGS, ROOMS, FURNITURE, and LABELS entities.
 */
export function buildFloorPlanDxf(project: Project, floor: Floor): string {
  const entities: string[] = [];
  const nodeMap = getNodeMap(floor.nodes);

  // Walls (both outer parallel faces + end caps)
  for (const w of floor.walls) {
    if (w.hidden) continue;
    const ep = getWallEndpoints(w, nodeMap);
    if (!ep) continue;
    const pts = tessellateWallCenterline(ep.start, ep.end, w.curveOffset, 14);
    const halfT = w.thickness * 0.5;

    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = (-dy / len) * halfT;
      const ny = (dx / len) * halfT;
      entities.push(dxfLine('WALLS', a.x + nx, a.y + ny, b.x + nx, b.y + ny));
      entities.push(dxfLine('WALLS', a.x - nx, a.y - ny, b.x - nx, b.y - ny));
      if (i === 0) entities.push(dxfLine('WALLS', a.x - nx, a.y - ny, a.x + nx, a.y + ny));
      if (i === pts.length - 2) entities.push(dxfLine('WALLS', b.x - nx, b.y - ny, b.x + nx, b.y + ny));
    }

    for (const op of w.openings) {
      const c = evaluateWallPoint(ep.start, ep.end, w.curveOffset, op.t);
      const tan = evaluateWallTangent(ep.start, ep.end, w.curveOffset, op.t);
      const hw = op.width * 0.5;
      entities.push(
        dxfLine('OPENINGS', c.x - tan.x * hw, c.y - tan.y * hw, c.x + tan.x * hw, c.y + tan.y * hw)
      );
    }
  }

  // Room labels
  for (const r of floor.rooms) {
    entities.push(dxfText('LABELS', r.centroid.x, r.centroid.y, 0.24, r.name));
    entities.push(
      dxfText('LABELS', r.centroid.x, r.centroid.y + 0.34, 0.16, formatArea(r.area, project.units))
    );
  }

  // Furniture footprints
  for (const it of floor.items) {
    if (it.hidden) continue;
    const hw = it.width * 0.5;
    const hd = it.depth * 0.5;
    const cos = Math.cos(it.rotY);
    const sin = Math.sin(it.rotY);
    const corners = [
      { x: -hw, y: -hd },
      { x: hw, y: -hd },
      { x: hw, y: hd },
      { x: -hw, y: hd },
    ].map((c) => ({
      x: it.x + c.x * cos - c.y * sin,
      y: it.y + c.x * sin + c.y * cos,
    }));
    for (let i = 0; i < 4; i++) {
      const a = corners[i];
      const b = corners[(i + 1) % 4];
      entities.push(dxfLine('FURNITURE', a.x, a.y, b.x, b.y));
    }
  }

  return [
    '0', 'SECTION',
    '2', 'HEADER',
    '9', '$INSUNITS',
    '70', '6', // meters
    '0', 'ENDSEC',
    '0', 'SECTION',
    '2', 'ENTITIES',
    ...entities,
    '0', 'ENDSEC',
    '0', 'EOF',
    '',
  ].join('\n');
}

export async function exportSceneGltf(projectName: string, binary = true): Promise<boolean> {
  const bridge = getScene3DBridge();
  if (!bridge || !bridge.exportGroup) return false;
  const exporter = new GLTFExporter();
  return new Promise((resolve) => {
    exporter.parse(
      cloneForExport(bridge.exportGroup!),
      (result) => {
        const safeName = projectName.toLowerCase().replace(/[^a-z0-9]+/g, '_');
        if (binary && result instanceof ArrayBuffer) {
          const blob = new Blob([result], { type: 'model/gltf-binary' });
          triggerDownload(blob, `${safeName}.glb`);
        } else {
          const blob = new Blob([JSON.stringify(result, null, 2)], { type: 'application/json' });
          triggerDownload(blob, `${safeName}.gltf`);
        }
        resolve(true);
      },
      () => resolve(false),
      { binary }
    );
  });
}

export function exportSceneObj(projectName: string): boolean {
  const bridge = getScene3DBridge();
  if (!bridge || !bridge.exportGroup) return false;
  const exporter = new OBJExporter();
  const objText = exporter.parse(cloneForExport(bridge.exportGroup));
  const safeName = projectName.toLowerCase().replace(/[^a-z0-9]+/g, '_');
  const blob = new Blob([objText], { type: 'text/plain;charset=utf-8' });
  triggerDownload(blob, `${safeName}.obj`);
  return true;
}

export function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
