import type { Floor, Room, RoomShapePreset, Vec2, Wall, WallNode } from '../schema/types';

export function uid(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}${Date.now().toString(36).slice(-3)}`;
}

export function dist2(a: Vec2, b: Vec2): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

export function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function getNodeMap(nodes: WallNode[]): Map<string, WallNode> {
  const map = new Map<string, WallNode>();
  for (const n of nodes) map.set(n.id, n);
  return map;
}

export function getWallEndpoints(wall: Wall, nodeMap: Map<string, WallNode>): { start: Vec2; end: Vec2 } | null {
  const s = nodeMap.get(wall.startNodeId);
  const e = nodeMap.get(wall.endNodeId);
  if (!s || !e) return null;
  return { start: s, end: e };
}

export function getWallControlPoint(start: Vec2, end: Vec2, curveOffset: number): Vec2 {
  const mx = (start.x + end.x) * 0.5;
  const my = (start.y + end.y) * 0.5;
  if (Math.abs(curveOffset) < 1e-4) return { x: mx, y: my };
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  // Quadratic Bezier control point so midpoint at t=0.5 reaches exact curveOffset
  return { x: mx + nx * curveOffset * 2, y: my + ny * curveOffset * 2 };
}

export function evaluateWallPoint(start: Vec2, end: Vec2, curveOffset: number, t: number): Vec2 {
  const ct = clamp(t, 0, 1);
  if (Math.abs(curveOffset) < 1e-4) {
    return {
      x: start.x + (end.x - start.x) * ct,
      y: start.y + (end.y - start.y) * ct,
    };
  }
  const ctrl = getWallControlPoint(start, end, curveOffset);
  const u = 1 - ct;
  return {
    x: u * u * start.x + 2 * u * ct * ctrl.x + ct * ct * end.x,
    y: u * u * start.y + 2 * u * ct * ctrl.y + ct * ct * end.y,
  };
}

export function evaluateWallTangent(start: Vec2, end: Vec2, curveOffset: number, t: number): Vec2 {
  const ct = clamp(t, 0, 1);
  if (Math.abs(curveOffset) < 1e-4) {
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const len = Math.hypot(dx, dy) || 1;
    return { x: dx / len, y: dy / len };
  }
  const ctrl = getWallControlPoint(start, end, curveOffset);
  const dx = 2 * (1 - ct) * (ctrl.x - start.x) + 2 * ct * (end.x - ctrl.x);
  const dy = 2 * (1 - ct) * (ctrl.y - start.y) + 2 * ct * (end.y - ctrl.y);
  const len = Math.hypot(dx, dy) || 1;
  return { x: dx / len, y: dy / len };
}

export function tessellateWallCenterline(
  start: Vec2,
  end: Vec2,
  curveOffset: number,
  segments = 16
): Vec2[] {
  if (Math.abs(curveOffset) < 1e-3) {
    return [start, end];
  }
  const pts: Vec2[] = [];
  for (let i = 0; i <= segments; i++) {
    pts.push(evaluateWallPoint(start, end, curveOffset, i / segments));
  }
  return pts;
}

export function wallArcLength(start: Vec2, end: Vec2, curveOffset: number): number {
  if (Math.abs(curveOffset) < 1e-3) return dist2(start, end);
  const pts = tessellateWallCenterline(start, end, curveOffset, 20);
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    total += dist2(pts[i - 1], pts[i]);
  }
  return total;
}

export function projectPointOnSegment(p: Vec2, a: Vec2, b: Vec2): { point: Vec2; t: number; dist: number } {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-9) {
    return { point: { ...a }, t: 0, dist: dist2(p, a) };
  }
  const t = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq, 0, 1);
  const point = { x: a.x + t * dx, y: a.y + t * dy };
  return { point, t, dist: dist2(p, point) };
}

export function projectPointOnWall(
  p: Vec2,
  start: Vec2,
  end: Vec2,
  curveOffset: number
): { point: Vec2; t: number; dist: number } {
  if (Math.abs(curveOffset) < 1e-3) {
    return projectPointOnSegment(p, start, end);
  }
  const steps = 24;
  const pts = tessellateWallCenterline(start, end, curveOffset, steps);
  let best = { point: pts[0], t: 0, dist: Infinity };
  for (let i = 0; i < steps; i++) {
    const res = projectPointOnSegment(p, pts[i], pts[i + 1]);
    if (res.dist < best.dist) {
      best = {
        point: res.point,
        t: (i + res.t) / steps,
        dist: res.dist,
      };
    }
  }
  return best;
}

export function signedPolygonArea(poly: Vec2[]): number {
  if (poly.length < 3) return 0;
  let sum = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    sum += a.x * b.y - b.x * a.y;
  }
  return sum * 0.5;
}

export function polygonPerimeter(poly: Vec2[]): number {
  if (poly.length < 2) return 0;
  let p = 0;
  for (let i = 0; i < poly.length; i++) {
    p += dist2(poly[i], poly[(i + 1) % poly.length]);
  }
  return p;
}

export function polygonCentroid(poly: Vec2[]): Vec2 {
  if (poly.length === 0) return { x: 0, y: 0 };
  const area2 = signedPolygonArea(poly) * 6;
  if (Math.abs(area2) < 1e-6) {
    let sx = 0;
    let sy = 0;
    for (const p of poly) {
      sx += p.x;
      sy += p.y;
    }
    return { x: sx / poly.length, y: sy / poly.length };
  }
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const cross = a.x * b.y - b.x * a.y;
    cx += (a.x + b.x) * cross;
    cy += (a.y + b.y) * cross;
  }
  return { x: cx / area2, y: cy / area2 };
}

export function pointInPolygon(pt: Vec2, poly: Vec2[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;
    const intersect = yi > pt.y !== yj > pt.y && pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function snapPoint(
  raw: Vec2,
  floor: Floor,
  options: {
    gridSize: number;
    snapToGrid: boolean;
    snapToObjects: boolean;
    snapAngleDeg?: number;
    anchor?: Vec2;
    excludeNodeIds?: Set<string>;
    nodeSnapDist?: number;
  }
): { point: Vec2; snappedNodeId?: string; snappedWallId?: string; guideX?: number; guideY?: number } {
  let x = raw.x;
  let y = raw.y;
  const nodeThreshold = options.nodeSnapDist ?? 0.24;

  // 1. Node snapping first (highest priority for closing room loops)
  if (options.snapToObjects) {
    let bestNode: WallNode | null = null;
    let bestD = nodeThreshold;
    for (const n of floor.nodes) {
      if (options.excludeNodeIds?.has(n.id)) continue;
      const d = dist2(raw, n);
      if (d < bestD) {
        bestD = d;
        bestNode = n;
      }
    }
    if (bestNode) {
      return { point: { x: bestNode.x, y: bestNode.y }, snappedNodeId: bestNode.id };
    }
  }

  // 2. Angle snapping relative to drawing anchor
  if (options.anchor && options.snapAngleDeg && options.snapAngleDeg > 0) {
    const dx = x - options.anchor.x;
    const dy = y - options.anchor.y;
    const len = Math.hypot(dx, dy);
    if (len > 0.08) {
      const stepRad = (options.snapAngleDeg * Math.PI) / 180;
      const ang = Math.atan2(dy, dx);
      const snappedAng = Math.round(ang / stepRad) * stepRad;
      if (Math.abs(ang - snappedAng) < (6 * Math.PI) / 180) {
        x = options.anchor.x + Math.cos(snappedAng) * len;
        y = options.anchor.y + Math.sin(snappedAng) * len;
      }
    }
  }

  // 3. Axis alignment with existing nodes
  let guideX: number | undefined;
  let guideY: number | undefined;
  if (options.snapToObjects) {
    const axisThreshold = 0.14;
    for (const n of floor.nodes) {
      if (options.excludeNodeIds?.has(n.id)) continue;
      if (guideX === undefined && Math.abs(x - n.x) < axisThreshold) {
        x = n.x;
        guideX = n.x;
      }
      if (guideY === undefined && Math.abs(y - n.y) < axisThreshold) {
        y = n.y;
        guideY = n.y;
      }
    }
  }

  // 4. Snap onto existing wall interior (T-junction)
  if (options.snapToObjects) {
    const nodeMap = getNodeMap(floor.nodes);
    let bestWall: { id: string; point: Vec2; dist: number } | null = null;
    for (const w of floor.walls) {
      if (options.excludeNodeIds?.has(w.startNodeId) || options.excludeNodeIds?.has(w.endNodeId)) continue;
      const ep = getWallEndpoints(w, nodeMap);
      if (!ep) continue;
      const proj = projectPointOnWall({ x, y }, ep.start, ep.end, w.curveOffset);
      if (proj.t > 0.04 && proj.t < 0.96 && proj.dist < 0.16 && (!bestWall || proj.dist < bestWall.dist)) {
        bestWall = { id: w.id, point: proj.point, dist: proj.dist };
      }
    }
    if (bestWall) {
      return { point: bestWall.point, snappedWallId: bestWall.id, guideX, guideY };
    }
  }

  // 5. Grid snapping
  if (options.snapToGrid && options.gridSize > 0) {
    const step = options.gridSize;
    if (guideX === undefined) x = Math.round(x / step) * step;
    if (guideY === undefined) y = Math.round(y / step) * step;
  }

  return { point: { x: Number(x.toFixed(4)), y: Number(y.toFixed(4)) }, guideX, guideY };
}

/**
 * Finds minimal closed interior room cycles in a planar wall graph using
 * half-edge counter-clockwise turning. Preserves existing Room names,
 * materials, elevations, and ceiling heights when room polygons evolve.
 */
export function detectRooms(
  nodes: WallNode[],
  walls: Wall[],
  existingRooms: Room[] = [],
  defaultCeilingHeight = 2.8
): Room[] {
  const nodeMap = getNodeMap(nodes);
  if (walls.length < 3) return [];

  interface HalfEdge {
    id: string;
    wall: Wall;
    from: string;
    to: string;
    angle: number;
    twinId: string;
    forward: boolean;
  }

  const halfEdges = new Map<string, HalfEdge>();
  const outgoing = new Map<string, HalfEdge[]>();

  for (const w of walls) {
    const s = nodeMap.get(w.startNodeId);
    const e = nodeMap.get(w.endNodeId);
    if (!s || !e || s.id === e.id) continue;
    const pts = tessellateWallCenterline(s, e, w.curveOffset, 8);
    const outStartAng = Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x);
    const outEndAng = Math.atan2(pts[pts.length - 2].y - pts[pts.length - 1].y, pts[pts.length - 2].x - pts[pts.length - 1].x);

    const he1: HalfEdge = {
      id: `${w.id}:fwd`,
      wall: w,
      from: s.id,
      to: e.id,
      angle: outStartAng,
      twinId: `${w.id}:rev`,
      forward: true,
    };
    const he2: HalfEdge = {
      id: `${w.id}:rev`,
      wall: w,
      from: e.id,
      to: s.id,
      angle: outEndAng,
      twinId: `${w.id}:fwd`,
      forward: false,
    };
    halfEdges.set(he1.id, he1);
    halfEdges.set(he2.id, he2);

    if (!outgoing.has(s.id)) outgoing.set(s.id, []);
    if (!outgoing.has(e.id)) outgoing.set(e.id, []);
    outgoing.get(s.id)!.push(he1);
    outgoing.get(e.id)!.push(he2);
  }

  for (const list of outgoing.values()) {
    list.sort((a, b) => a.angle - b.angle);
  }

  const nextEdge = (he: HalfEdge): HalfEdge | null => {
    const list = outgoing.get(he.to);
    if (!list || list.length === 0) return null;
    const twinIdx = list.findIndex((x) => x.id === he.twinId);
    if (twinIdx === -1) return null;
    // Choose the next edge clockwise around `he.to` to trace minimal interior faces
    const nextIdx = (twinIdx - 1 + list.length) % list.length;
    return list[nextIdx];
  };

  const visited = new Set<string>();
  const detected: Array<{ nodeIds: string[]; polygon: Vec2[]; area: number; perimeter: number; centroid: Vec2 }> = [];
  const seenSignatures = new Set<string>();

  for (const startHe of halfEdges.values()) {
    if (visited.has(startHe.id)) continue;
    const cycle: HalfEdge[] = [];
    let curr: HalfEdge | null = startHe;
    let guard = 0;

    while (curr && !visited.has(curr.id) && guard < 120) {
      visited.add(curr.id);
      cycle.push(curr);
      curr = nextEdge(curr);
      guard++;
      if (curr && curr.id === startHe.id) break;
    }

    if (!curr || curr.id !== startHe.id || cycle.length < 3) continue;

    // Reject cycles that immediately fold back on the same wall (dangling spur)
    const wallIdsInCycle = new Set(cycle.map((h) => h.wall.id));
    if (wallIdsInCycle.size < 3) continue;

    const nodeIds: string[] = [];
    const polygon: Vec2[] = [];
    for (const he of cycle) {
      nodeIds.push(he.from);
      const s = nodeMap.get(he.wall.startNodeId)!;
      const e = nodeMap.get(he.wall.endNodeId)!;
      const segPts = tessellateWallCenterline(s, e, he.wall.curveOffset, 12);
      const ordered = he.forward ? segPts : [...segPts].reverse();
      for (let i = 0; i < ordered.length - 1; i++) {
        polygon.push(ordered[i]);
      }
    }

    const signed = signedPolygonArea(polygon);
    // Only keep positively-oriented interior faces (exterior outer boundary has negative signed area)
    if (signed <= 0.25) continue;

    const sig = [...new Set(nodeIds)].sort().join('|') + ':' + Math.round(signed * 10);
    if (seenSignatures.has(sig)) continue;
    seenSignatures.add(sig);

    detected.push({
      nodeIds,
      polygon,
      area: Number(signed.toFixed(2)),
      perimeter: Number(polygonPerimeter(polygon).toFixed(2)),
      centroid: polygonCentroid(polygon),
    });
  }

  // Match detected faces to existing rooms to preserve user names & finishes
  const usedExisting = new Set<string>();
  const rooms: Room[] = detected.map((face, idx) => {
    let bestMatch: Room | null = null;
    let bestScore = Infinity;
    for (const prev of existingRooms) {
      if (usedExisting.has(prev.id)) continue;
      const d = dist2(prev.centroid, face.centroid);
      const inside = pointInPolygon(prev.centroid, face.polygon) || pointInPolygon(face.centroid, prev.polygon);
      const score = inside ? d : d + 5;
      if (score < bestScore && (inside || d < 1.5)) {
        bestScore = score;
        bestMatch = prev;
      }
    }

    if (bestMatch) {
      usedExisting.add(bestMatch.id);
      return {
        ...bestMatch,
        nodeIds: face.nodeIds,
        polygon: face.polygon,
        area: face.area,
        perimeter: face.perimeter,
        centroid: face.centroid,
      };
    }

    return {
      id: uid('room'),
      name: `Room ${idx + 1}`,
      roomType: 'other',
      nodeIds: face.nodeIds,
      polygon: face.polygon,
      area: face.area,
      perimeter: face.perimeter,
      centroid: face.centroid,
      floorElevation: 0,
      ceilingHeight: defaultCeilingHeight,
      floorMaterial: { materialId: 'wood-oak' },
      ceilingMaterial: { materialId: 'paint-white' },
      showCeiling: true,
    };
  });

  return rooms;
}

export function buildRoomShapeVertices(preset: RoomShapePreset, cx: number, cy: number, w = 4.5, d = 3.8): Vec2[] {
  const hw = w * 0.5;
  const hd = d * 0.5;
  switch (preset) {
    case 'rectangle':
      return [
        { x: cx - hw, y: cy - hd },
        { x: cx + hw, y: cy - hd },
        { x: cx + hw, y: cy + hd },
        { x: cx - hw, y: cy + hd },
      ];
    case 'l-shape':
      return [
        { x: cx - hw, y: cy - hd },
        { x: cx + hw, y: cy - hd },
        { x: cx + hw, y: cy },
        { x: cx, y: cy },
        { x: cx, y: cy + hd },
        { x: cx - hw, y: cy + hd },
      ];
    case 't-shape':
      return [
        { x: cx - hw, y: cy - hd },
        { x: cx + hw, y: cy - hd },
        { x: cx + hw, y: cy - hd * 0.1 },
        { x: cx + hw * 0.42, y: cy - hd * 0.1 },
        { x: cx + hw * 0.42, y: cy + hd },
        { x: cx - hw * 0.42, y: cy + hd },
        { x: cx - hw * 0.42, y: cy - hd * 0.1 },
        { x: cx - hw, y: cy - hd * 0.1 },
      ];
    case 'octagon': {
      const r = Math.min(hw, hd);
      const pts: Vec2[] = [];
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4 + Math.PI / 8;
        pts.push({
          x: Number((cx + Math.cos(a) * r).toFixed(3)),
          y: Number((cy + Math.sin(a) * r).toFixed(3)),
        });
      }
      return pts;
    }
  }
}

export function computeFloorBounds(floor: Floor): { minX: number; minY: number; maxX: number; maxY: number } {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const n of floor.nodes) {
    minX = Math.min(minX, n.x);
    minY = Math.min(minY, n.y);
    maxX = Math.max(maxX, n.x);
    maxY = Math.max(maxY, n.y);
  }
  for (const item of floor.items) {
    const r = Math.max(item.width, item.depth) * 0.6;
    minX = Math.min(minX, item.x - r);
    minY = Math.min(minY, item.y - r);
    maxX = Math.max(maxX, item.x + r);
    maxY = Math.max(maxY, item.y + r);
  }
  if (!Number.isFinite(minX)) {
    return { minX: -5, minY: -4, maxX: 5, maxY: 4 };
  }
  return { minX, minY, maxX, maxY };
}

export function computeNearestWallDistances(
  pt: Vec2,
  floor: Floor
): Array<{ from: Vec2; to: Vec2; dist: number; axis: 'h' | 'v' }> {
  const nodeMap = getNodeMap(floor.nodes);
  const dirs: Array<{ dx: number; dy: number; axis: 'h' | 'v' }> = [
    { dx: 1, dy: 0, axis: 'h' },
    { dx: -1, dy: 0, axis: 'h' },
    { dx: 0, dy: 1, axis: 'v' },
    { dx: 0, dy: -1, axis: 'v' },
  ];
  const results: Array<{ from: Vec2; to: Vec2; dist: number; axis: 'h' | 'v' }> = [];

  for (const dir of dirs) {
    let bestT = Infinity;
    for (const w of floor.walls) {
      const ep = getWallEndpoints(w, nodeMap);
      if (!ep) continue;
      const segs = tessellateWallCenterline(ep.start, ep.end, w.curveOffset, 10);
      for (let i = 0; i < segs.length - 1; i++) {
        const a = segs[i];
        const b = segs[i + 1];
        const sx = b.x - a.x;
        const sy = b.y - a.y;
        const denom = dir.dx * sy - dir.dy * sx;
        if (Math.abs(denom) < 1e-6) continue;
        const qpx = a.x - pt.x;
        const qpy = a.y - pt.y;
        const tRay = (qpx * sy - qpy * sx) / denom;
        const uSeg = (qpx * dir.dy - qpy * dir.dx) / denom;
        if (tRay > 0.05 && tRay < bestT && uSeg >= -0.001 && uSeg <= 1.001) {
          bestT = tRay;
        }
      }
    }
    if (bestT < 20) {
      results.push({
        from: pt,
        to: { x: pt.x + dir.dx * bestT, y: pt.y + dir.dy * bestT },
        dist: bestT,
        axis: dir.axis,
      });
    }
  }
  return results;
}
