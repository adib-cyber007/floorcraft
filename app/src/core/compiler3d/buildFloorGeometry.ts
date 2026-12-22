import * as THREE from 'three';
import earcut from 'earcut';
import {
  clamp,
  computeFloorBounds,
  getNodeMap,
  getWallEndpoints,
  tessellateWallCenterline,
  wallArcLength,
} from '../geometry/planar';
import type { Floor, Opening, Room, Vec2, Wall } from '../schema/types';

export interface CompiledOpeningPlacement {
  opening: Opening;
  center: THREE.Vector3; // in floor-local coords (x, y=0, z)
  angleY: number; // rotation around Y
  wallThickness: number;
}

export interface CompiledWallMesh {
  wallId: string;
  geometry: THREE.BufferGeometry;
  frontMaterialId: string;
  frontColor?: string;
  backMaterialId: string;
  backColor?: string;
  normal2D: Vec2; // outward front normal in plan coords (x, y -> 3D x, z)
  midpoint: Vec2;
  openings: CompiledOpeningPlacement[];
}

class MeshBuilder {
  positions: number[] = [];
  normals: number[] = [];
  uvs: number[] = [];
  indices: number[] = [];
  groups: Array<{ start: number; count: number; materialIndex: number }> = [];

  addQuad(
    a: [number, number, number],
    b: [number, number, number],
    c: [number, number, number],
    d: [number, number, number],
    n: [number, number, number],
    uvA: [number, number],
    uvB: [number, number],
    uvC: [number, number],
    uvD: [number, number],
    materialIndex: number
  ) {
    const base = this.positions.length / 3;
    this.positions.push(...a, ...b, ...c, ...d);
    this.normals.push(...n, ...n, ...n, ...n);
    this.uvs.push(...uvA, ...uvB, ...uvC, ...uvD);
    const start = this.indices.length;
    this.indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    this.groups.push({ start, count: 6, materialIndex });
  }

  toGeometry(): THREE.BufferGeometry {
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geom.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3));
    geom.setAttribute('uv', new THREE.Float32BufferAttribute(this.uvs, 2));

    // One group per material, because every group costs a draw call.
    const byMaterial = new Map<number, number[]>();
    for (const g of this.groups) {
      const indices = byMaterial.get(g.materialIndex) ?? [];
      indices.push(...this.indices.slice(g.start, g.start + g.count));
      byMaterial.set(g.materialIndex, indices);
    }
    const sorted: number[] = [];
    for (const [materialIndex, indices] of byMaterial) {
      geom.addGroup(sorted.length, indices.length, materialIndex);
      sorted.push(...indices);
    }
    geom.setIndex(sorted);
    geom.computeBoundingBox();
    geom.computeBoundingSphere();
    return geom;
  }
}

/**
 * Compiles a straight or curved wall into a multi-group 3D BufferGeometry:
 *   group 0 -> front face (+normal)
 *   group 1 -> back face (-normal)
 *   group 2 -> caps, end faces, and opening jamb reveals
 */
export function compileWallGeometry(
  wall: Wall,
  start: Vec2,
  end: Vec2,
  heightOverride?: number
): CompiledWallMesh {
  const height = Math.max(0.15, heightOverride ?? wall.height);
  const halfT = wall.thickness * 0.5;
  const builder = new MeshBuilder();
  const openingPlacements: CompiledOpeningPlacement[] = [];

  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const straightLen = Math.hypot(dx, dy) || 0.001;
  const dirX = dx / straightLen;
  const dirY = dy / straightLen;
  // Front normal in plan (x, z)
  const normX = -dirY;
  const normY = dirX;

  if (Math.abs(wall.curveOffset) > 0.01) {
    // Curved wall tessellation into smooth multi-segment ribbon
    const segs = 20;
    const pts = tessellateWallCenterline(start, end, wall.curveOffset, segs);
    let accLen = 0;

    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i];
      const p1 = pts[i + 1];
      const sdx = p1.x - p0.x;
      const sdy = p1.y - p0.y;
      const sLen = Math.hypot(sdx, sdy) || 0.001;
      const snx = -sdy / sLen;
      const sny = sdx / sLen;

      const u0 = accLen;
      const u1 = accLen + sLen;
      accLen = u1;

      const f0x = p0.x + snx * halfT;
      const f0z = p0.y + sny * halfT;
      const f1x = p1.x + snx * halfT;
      const f1z = p1.y + sny * halfT;

      const b0x = p0.x - snx * halfT;
      const b0z = p0.y - sny * halfT;
      const b1x = p1.x - snx * halfT;
      const b1z = p1.y - sny * halfT;

      // Front face
      builder.addQuad(
        [f0x, 0, f0z],
        [f1x, 0, f1z],
        [f1x, height, f1z],
        [f0x, height, f0z],
        [snx, 0, sny],
        [u0, 0],
        [u1, 0],
        [u1, height],
        [u0, height],
        0
      );
      // Back face
      builder.addQuad(
        [b1x, 0, b1z],
        [b0x, 0, b0z],
        [b0x, height, b0z],
        [b1x, height, b1z],
        [-snx, 0, -sny],
        [u1, 0],
        [u0, 0],
        [u0, height],
        [u1, height],
        1
      );
      // Top cap
      builder.addQuad(
        [f0x, height, f0z],
        [f1x, height, f1z],
        [b1x, height, b1z],
        [b0x, height, b0z],
        [0, 1, 0],
        [u0, 0],
        [u1, 0],
        [u1, wall.thickness],
        [u0, wall.thickness],
        2
      );
      // End caps
      if (i === 0) {
        builder.addQuad(
          [b0x, 0, b0z],
          [f0x, 0, f0z],
          [f0x, height, f0z],
          [b0x, height, b0z],
          [-sdx / sLen, 0, -sdy / sLen],
          [0, 0],
          [wall.thickness, 0],
          [wall.thickness, height],
          [0, height],
          2
        );
      }
      if (i === pts.length - 2) {
        builder.addQuad(
          [f1x, 0, f1z],
          [b1x, 0, b1z],
          [b1x, height, b1z],
          [f1x, height, f1z],
          [sdx / sLen, 0, sdy / sLen],
          [0, 0],
          [wall.thickness, 0],
          [wall.thickness, height],
          [0, height],
          2
        );
      }
    }

    const totalLen = wallArcLength(start, end, wall.curveOffset);
    void totalLen;
    return {
      wallId: wall.id,
      geometry: builder.toGeometry(),
      frontMaterialId: wall.frontMaterial.materialId,
      frontColor: wall.frontMaterial.colorOverride,
      backMaterialId: wall.backMaterial.materialId,
      backColor: wall.backMaterial.colorOverride,
      normal2D: { x: normX, y: normY },
      midpoint: { x: (start.x + end.x) * 0.5, y: (start.y + end.y) * 0.5 },
      openings: [],
    };
  }

  // Straight wall with exact hollow rectangular cutouts for doors, windows, and arches
  const ptAt = (u: number, offsetN: number, yVal: number): [number, number, number] => [
    start.x + dirX * u + normX * offsetN,
    yVal,
    start.y + dirY * u + normY * offsetN,
  ];

  const addWallBox = (u0: number, u1: number, y0: number, y1: number, capLeft: boolean, capRight: boolean, capTop: boolean, capBottom: boolean) => {
    if (u1 - u0 < 1e-4 || y1 - y0 < 1e-4) return;
    // Front (+normal)
    builder.addQuad(
      ptAt(u0, halfT, y0),
      ptAt(u1, halfT, y0),
      ptAt(u1, halfT, y1),
      ptAt(u0, halfT, y1),
      [normX, 0, normY],
      [u0, y0],
      [u1, y0],
      [u1, y1],
      [u0, y1],
      0
    );
    // Back (-normal)
    builder.addQuad(
      ptAt(u1, -halfT, y0),
      ptAt(u0, -halfT, y0),
      ptAt(u0, -halfT, y1),
      ptAt(u1, -halfT, y1),
      [-normX, 0, -normY],
      [u1, y0],
      [u0, y0],
      [u0, y1],
      [u1, y1],
      1
    );
    if (capTop) {
      builder.addQuad(
        ptAt(u0, halfT, y1),
        ptAt(u1, halfT, y1),
        ptAt(u1, -halfT, y1),
        ptAt(u0, -halfT, y1),
        [0, 1, 0],
        [u0, 0],
        [u1, 0],
        [u1, wall.thickness],
        [u0, wall.thickness],
        2
      );
    }
    if (capBottom) {
      builder.addQuad(
        ptAt(u1, halfT, y0),
        ptAt(u0, halfT, y0),
        ptAt(u0, -halfT, y0),
        ptAt(u1, -halfT, y0),
        [0, -1, 0],
        [u1, 0],
        [u0, 0],
        [u0, wall.thickness],
        [u1, wall.thickness],
        2
      );
    }
    if (capLeft) {
      builder.addQuad(
        ptAt(u0, -halfT, y0),
        ptAt(u0, halfT, y0),
        ptAt(u0, halfT, y1),
        ptAt(u0, -halfT, y1),
        [-dirX, 0, -dirY],
        [0, y0],
        [wall.thickness, y0],
        [wall.thickness, y1],
        [0, y1],
        2
      );
    }
    if (capRight) {
      builder.addQuad(
        ptAt(u1, halfT, y0),
        ptAt(u1, -halfT, y0),
        ptAt(u1, -halfT, y1),
        ptAt(u1, halfT, y1),
        [dirX, 0, dirY],
        [0, y0],
        [wall.thickness, y0],
        [wall.thickness, y1],
        [0, y1],
        2
      );
    }
  };

  // Clamp and sort openings along wall length
  const spans: Array<{ u0: number; u1: number; y0: number; y1: number; opening: Opening }> = [];
  const sortedOpenings = [...wall.openings].sort((a, b) => a.t - b.t);
  let minAllowedU = 0.05;

  for (const op of sortedOpenings) {
    const maxW = Math.min(op.width, straightLen - 0.14);
    if (maxW < 0.25) continue;
    const halfW = maxW * 0.5;
    const centerU = clamp(op.t * straightLen, minAllowedU + halfW, straightLen - 0.05 - halfW);
    const u0 = centerU - halfW;
    const u1 = centerU + halfW;
    if (u0 < minAllowedU || u1 > straightLen - 0.02) continue;
    minAllowedU = u1 + 0.04;

    const y0 = clamp(op.sillHeight, 0, Math.max(0, height - 0.25));
    const y1 = clamp(y0 + op.height, y0 + 0.2, height);
    spans.push({ u0, u1, y0, y1, opening: op });

    openingPlacements.push({
      opening: { ...op, width: maxW, height: y1 - y0, sillHeight: y0 },
      center: new THREE.Vector3(start.x + dirX * centerU, 0, start.y + dirY * centerU),
      angleY: -Math.atan2(dirY, dirX),
      wallThickness: wall.thickness,
    });
  }

  let cursor = 0;
  for (let i = 0; i < spans.length; i++) {
    const sp = spans[i];
    // Solid full-height column before opening
    if (sp.u0 > cursor + 1e-4) {
      addWallBox(cursor, sp.u0, 0, height, cursor === 0, true, true, false);
    }
    // Sill strip below window (if sillHeight > 0)
    if (sp.y0 > 0.005) {
      addWallBox(sp.u0, sp.u1, 0, sp.y0, false, false, true, false);
    }
    // Header lintel above opening (if opening top < wall height)
    if (sp.y1 < height - 0.005) {
      addWallBox(sp.u0, sp.u1, sp.y1, height, false, false, true, true);
    }
    // Left jamb inside opening if column before didn't exist
    if (sp.u0 <= cursor + 1e-4) {
      builder.addQuad(
        ptAt(sp.u0, halfT, sp.y0),
        ptAt(sp.u0, -halfT, sp.y0),
        ptAt(sp.u0, -halfT, sp.y1),
        ptAt(sp.u0, halfT, sp.y1),
        [dirX, 0, dirY],
        [0, sp.y0],
        [wall.thickness, sp.y0],
        [wall.thickness, sp.y1],
        [0, sp.y1],
        2
      );
    }
    cursor = sp.u1;
  }

  // Trailing full-height wall column after last opening
  if (cursor < straightLen - 1e-4) {
    addWallBox(cursor, straightLen, 0, height, cursor > 0, true, true, false);
  }

  return {
    wallId: wall.id,
    geometry: builder.toGeometry(),
    frontMaterialId: wall.frontMaterial.materialId,
    frontColor: wall.frontMaterial.colorOverride,
    backMaterialId: wall.backMaterial.materialId,
    backColor: wall.backMaterial.colorOverride,
    normal2D: { x: normX, y: normY },
    midpoint: { x: (start.x + end.x) * 0.5, y: (start.y + end.y) * 0.5 },
    openings: openingPlacements,
  };
}

export function compileRoomSlabGeometry(room: Room, yTop: number, thickness = 0.14): THREE.BufferGeometry | null {
  if (room.polygon.length < 3) return null;
  const flat: number[] = [];
  for (const p of room.polygon) {
    flat.push(p.x, p.y);
  }
  const tri = earcut(flat);
  if (tri.length < 3) return null;

  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const n = room.polygon.length;
  // Top face vertices
  for (let i = 0; i < n; i++) {
    const p = room.polygon[i];
    positions.push(p.x, yTop, p.y);
    normals.push(0, 1, 0);
    uvs.push(p.x, p.y);
  }
  // Winding check so normal points +Y in Three.js (plan +X, +Z)
  for (let i = 0; i < tri.length; i += 3) {
    indices.push(tri[i], tri[i + 2], tri[i + 1]);
  }

  // Bottom face vertices
  const botOffset = positions.length / 3;
  const yBot = yTop - thickness;
  for (let i = 0; i < n; i++) {
    const p = room.polygon[i];
    positions.push(p.x, yBot, p.y);
    normals.push(0, -1, 0);
    uvs.push(p.x, p.y);
  }
  for (let i = 0; i < tri.length; i += 3) {
    indices.push(botOffset + tri[i], botOffset + tri[i + 1], botOffset + tri[i + 2]);
  }

  // Side skirt for elevated platforms
  if (thickness > 0.01) {
    for (let i = 0; i < n; i++) {
      const a = room.polygon[i];
      const b = room.polygon[(i + 1) % n];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = dy / len;
      const nz = -dx / len;
      const base = positions.length / 3;
      positions.push(
        a.x, yBot, a.y,
        b.x, yBot, b.y,
        b.x, yTop, b.y,
        a.x, yTop, a.y
      );
      normals.push(nx, 0, nz, nx, 0, nz, nx, 0, nz, nx, 0, nz);
      uvs.push(0, 0, len, 0, len, thickness, 0, thickness);
      indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeBoundingBox();
  geom.computeBoundingSphere();
  return geom;
}

export function compileRoofGeometry(floor: Floor): THREE.BufferGeometry | null {
  if (floor.nodes.length < 3) return null;
  const b = computeFloorBounds(floor);
  const overhang = 0.42;
  const minX = b.minX - overhang;
  const maxX = b.maxX + overhang;
  const minZ = b.minY - overhang;
  const maxZ = b.maxY + overhang;
  const yBase = floor.defaultWallHeight;
  const w = maxX - minX;
  const d = maxZ - minZ;
  const cx = (minX + maxX) * 0.5;
  const cz = (minZ + maxZ) * 0.5;

  if (floor.roofStyle === 'flat') {
    const geom = new THREE.BoxGeometry(w, 0.22, d);
    geom.translate(cx, yBase + 0.11, cz);
    return geom;
  }

  const peakH = Math.min(2.6, Math.max(1.2, Math.min(w, d) * 0.28));
  const yPeak = yBase + peakH;
  const positions: number[] = [];
  const uvs: number[] = [];

  const pushTri = (a: [number, number, number], bPt: [number, number, number], c: [number, number, number]) => {
    positions.push(...a, ...bPt, ...c);
    uvs.push(a[0] * 0.5, a[2] * 0.5, bPt[0] * 0.5, bPt[2] * 0.5, c[0] * 0.5, c[2] * 0.5);
  };

  const c0: [number, number, number] = [minX, yBase, minZ];
  const c1: [number, number, number] = [maxX, yBase, minZ];
  const c2: [number, number, number] = [maxX, yBase, maxZ];
  const c3: [number, number, number] = [minX, yBase, maxZ];

  if (floor.roofStyle === 'gabled') {
    const r0: [number, number, number] = [minX, yPeak, cz];
    const r1: [number, number, number] = [maxX, yPeak, cz];
    // North & South slopes
    pushTri(c0, r0, r1);
    pushTri(c0, r1, c1);
    pushTri(c2, r1, r0);
    pushTri(c2, r0, c3);
    // West & East gable triangles
    pushTri(c3, r0, c0);
    pushTri(c1, r1, c2);
  } else {
    // Hipped roof
    const inset = Math.min(w, d) * 0.35;
    const r0: [number, number, number] = [minX + inset, yPeak, cz];
    const r1: [number, number, number] = [maxX - inset, yPeak, cz];
    pushTri(c0, r0, r1);
    pushTri(c0, r1, c1);
    pushTri(c2, r1, r0);
    pushTri(c2, r0, c3);
    pushTri(c3, r0, c0);
    pushTri(c1, r1, c2);
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.computeVertexNormals();
  geom.computeBoundingBox();
  geom.computeBoundingSphere();
  return geom;
}

export function compileFloorWalls(
  floor: Floor,
  heightFactor = 1
): CompiledWallMesh[] {
  const nodeMap = getNodeMap(floor.nodes);
  const compiled: CompiledWallMesh[] = [];
  for (const w of floor.walls) {
    if (w.hidden) continue;
    const ep = getWallEndpoints(w, nodeMap);
    if (!ep) continue;
    const h = heightFactor < 0.99 ? Math.max(0.45, w.height * heightFactor) : w.height;
    compiled.push(compileWallGeometry(w, ep.start, ep.end, h));
  }
  return compiled;
}
