import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowsInSimple,
  MagnifyingGlassMinus,
  MagnifyingGlassPlus,
  Ruler,
} from '@phosphor-icons/react';
import { getMaterialDef } from '../catalog/materials';
import { getCatalogItem } from '../catalog/registry';
import {
  buildRoomShapeVertices,
  clamp,
  computeFloorBounds,
  computeNearestWallDistances,
  dist2,
  evaluateWallPoint,
  evaluateWallTangent,
  getNodeMap,
  getWallEndpoints,
  pointInPolygon,
  projectPointOnWall,
  snapPoint,
  tessellateWallCenterline,
  wallArcLength,
} from '../core/geometry/planar';
import { formatArea, formatLength } from '../core/geometry/units';
import { useFloorCraftStore } from '../core/store/useFloorCraftStore';
import type { Floor, Opening, PlacedItem, Stair, Vec2, Wall } from '../core/schema/types';
import { collabManager } from '../features/collab/collabManager';
import { drawItemSymbol2D } from './drawFurniture2D';

interface Camera2D {
  panX: number; // world X at canvas center
  panY: number; // world Y at canvas center
  zoom: number; // pixels per meter
}

type DragMode =
  | { kind: 'none' }
  | { kind: 'pan'; startScreen: Vec2; origPan: Vec2 }
  | { kind: 'node'; nodeId: string; moved: boolean }
  | { kind: 'wall-curve'; wallId: string; moved: boolean }
  | { kind: 'opening'; wallId: string; openingId: string; moved: boolean }
  | { kind: 'item-move'; itemId: string; lastWorld: Vec2; moved: boolean }
  | { kind: 'item-rotate'; itemId: string; center: Vec2; moved: boolean }
  | { kind: 'item-resize'; itemId: string; center: Vec2; rotY: number; moved: boolean }
  | { kind: 'stair-move'; stairId: string; offset: Vec2; moved: boolean }
  | { kind: 'marquee'; startWorld: Vec2; currWorld: Vec2 };

export const Canvas2D: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const project = useFloorCraftStore((s) => s.getActiveProject());
  const floor = useFloorCraftStore((s) => s.getActiveFloor());
  const activeTool = useFloorCraftStore((s) => s.activeTool);
  const roomPreset = useFloorCraftStore((s) => s.roomPreset);
  const activeOpeningKind = useFloorCraftStore((s) => s.activeOpeningKind);
  const pendingCatalogId = useFloorCraftStore((s) => s.pendingCatalogId);
  const pendingCustomModelId = useFloorCraftStore((s) => s.pendingCustomModelId);
  const selection = useFloorCraftStore((s) => s.selection);
  const eyedropperSample = useFloorCraftStore((s) => s.eyedropperSample);
  const collabPeers = useFloorCraftStore((s) => s.collabPeers);
  const collabClientId = useFloorCraftStore((s) => s.collabClientId);

  const {
    setSelection,
    clearSelection,
    pushHistoryCheckpoint,
    addWall,
    stampRoom,
    splitWall,
    moveNode,
    updateWall,
    addOpening,
    updateOpening,
    addStair,
    updateStair,
    addCatalogItem,
    addCustomModelItem,
    updateItem,
    moveSelectedItemsBy,
    setPendingCatalogId,
    setPendingCustomModelId,
    setEyedropperSample,
    applyMaterialRef,
    addCommentPin,
    setActiveTool,
    notify,
  } = useFloorCraftStore();

  const [pendingCommentPt, setPendingCommentPt] = useState<Vec2 | null>(null);
  const [commentDraft, setCommentDraft] = useState('');

  const [cam, setCam] = useState<Camera2D>({ panX: 0, panY: 0, zoom: 68 });
  const camRef = useRef(cam);
  camRef.current = cam;

  const [mouseWorld, setMouseWorld] = useState<Vec2>({ x: 0, y: 0 });
  const [drawStart, setDrawStart] = useState<Vec2 | null>(null);
  const [rulerStart, setRulerStart] = useState<Vec2 | null>(null);
  const [rulerEnd, setRulerEnd] = useState<Vec2 | null>(null);
  const [snapGuides, setSnapGuides] = useState<{ x?: number; y?: number; snapPt?: Vec2 }>({});
  const dragRef = useRef<DragMode>({ kind: 'none' });
  const spaceDownRef = useRef(false);
  const underlayImgRef = useRef<{ url: string; img: HTMLImageElement } | null>(null);

  const fitToPlan = useCallback(() => {
    const el = containerRef.current;
    if (!el || !floor) return;
    const rect = el.getBoundingClientRect();
    const b = computeFloorBounds(floor);
    const w = Math.max(4, b.maxX - b.minX + 3.0);
    const h = Math.max(4, b.maxY - b.minY + 3.0);
    const zoom = clamp(Math.min(rect.width / w, rect.height / h), 18, 160);
    setCam({
      panX: (b.minX + b.maxX) * 0.5,
      panY: (b.minY + b.maxY) * 0.5,
      zoom,
    });
  }, [floor]);

  // Fit whenever switching projects or floors
  const lastFittedKey = useRef<string>('');
  useEffect(() => {
    if (!project || !floor) return;
    const key = `${project.id}:${floor.id}`;
    if (lastFittedKey.current !== key) {
      lastFittedKey.current = key;
      fitToPlan();
    }
  }, [project, floor, fitToPlan]);

  // Cancel active draw chain when changing tool or hitting Escape
  useEffect(() => {
    setDrawStart(null);
    setRulerStart(null);
    setRulerEnd(null);
  }, [activeTool]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !(e.target instanceof HTMLInputElement) && !(e.target instanceof HTMLTextAreaElement)) {
        spaceDownRef.current = true;
      }
      if (e.key === 'Escape') {
        setDrawStart(null);
        setRulerStart(null);
        setRulerEnd(null);
        setPendingCatalogId(null);
        setPendingCustomModelId(null);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') spaceDownRef.current = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [setPendingCatalogId, setPendingCustomModelId]);

  // Load underlay image if present
  useEffect(() => {
    const url = floor?.underlay?.dataUrl;
    if (!url) {
      underlayImgRef.current = null;
      return;
    }
    if (underlayImgRef.current?.url === url) return;
    const img = new Image();
    img.src = url;
    img.onload = () => {
      underlayImgRef.current = { url, img };
      setCam((c) => ({ ...c }));
    };
  }, [floor?.underlay?.dataUrl]);

  const screenToWorld = useCallback((clientX: number, clientY: number): Vec2 => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const c = camRef.current;
    return {
      x: (sx - rect.width * 0.5) / c.zoom + c.panX,
      y: (sy - rect.height * 0.5) / c.zoom + c.panY,
    };
  }, []);

  const hitTest = useCallback(
    (pt: Vec2, f: Floor) => {
      const tol = Math.max(0.14, 10 / camRef.current.zoom);
      const nodeMap = getNodeMap(f.nodes);

      // 1. Selected item handles (rotate / resize)
      if (selection.kind === 'item' && selection.ids.length === 1) {
        const it = f.items.find((x) => x.id === selection.ids[0]);
        if (it && !it.locked) {
          const cos = Math.cos(it.rotY);
          const sin = Math.sin(it.rotY);
          const rotHandleLocal = { x: 0, y: -(it.depth * 0.5 + 0.42) };
          const rotHandle = {
            x: it.x + rotHandleLocal.x * cos - rotHandleLocal.y * sin,
            y: it.y + rotHandleLocal.x * sin + rotHandleLocal.y * cos,
          };
          if (dist2(pt, rotHandle) < tol * 1.3) {
            return { hit: 'item-rotate' as const, item: it };
          }
          const resizeLocal = { x: it.width * 0.5, y: it.depth * 0.5 };
          const resizeHandle = {
            x: it.x + resizeLocal.x * cos - resizeLocal.y * sin,
            y: it.y + resizeLocal.x * sin + resizeLocal.y * cos,
          };
          if (dist2(pt, resizeHandle) < tol * 1.2) {
            return { hit: 'item-resize' as const, item: it };
          }
        }
      }

      // 2. Selected wall curve midpoint handle
      if (selection.kind === 'wall' && selection.ids.length === 1) {
        const w = f.walls.find((x) => x.id === selection.ids[0]);
        if (w && !w.locked) {
          const ep = getWallEndpoints(w, nodeMap);
          if (ep) {
            const mid = evaluateWallPoint(ep.start, ep.end, w.curveOffset, 0.5);
            if (dist2(pt, mid) < tol * 1.3) {
              return { hit: 'wall-curve' as const, wall: w };
            }
          }
        }
      }

      // 3. Wall Nodes
      for (const n of f.nodes) {
        if (dist2(pt, n) < tol * 1.1) {
          return { hit: 'node' as const, node: n };
        }
      }

      // 4. Openings on walls
      for (const w of f.walls) {
        if (w.hidden) continue;
        const ep = getWallEndpoints(w, nodeMap);
        if (!ep) continue;
        for (const op of w.openings) {
          const opPt = evaluateWallPoint(ep.start, ep.end, w.curveOffset, op.t);
          if (dist2(pt, opPt) < Math.max(op.width * 0.45, tol)) {
            return { hit: 'opening' as const, wall: w, opening: op };
          }
        }
      }

      // 5. Items (topmost first, skip rugs until after furniture)
      const orderedItems = [...f.items].reverse();
      const hitItem = (items: PlacedItem[]) => {
        for (const it of items) {
          if (it.hidden) continue;
          const dx = pt.x - it.x;
          const dy = pt.y - it.y;
          const cos = Math.cos(-it.rotY);
          const sin = Math.sin(-it.rotY);
          const lx = dx * cos - dy * sin;
          const ly = dx * sin + dy * cos;
          if (Math.abs(lx) <= it.width * 0.5 + 0.04 && Math.abs(ly) <= it.depth * 0.5 + 0.04) {
            return it;
          }
        }
        return null;
      };
      const nonRugs = orderedItems.filter((i) => !i.catalogId.includes('rug'));
      const foundNonRug = hitItem(nonRugs);
      if (foundNonRug) return { hit: 'item' as const, item: foundNonRug };

      // 6. Stairs
      for (const st of f.stairs) {
        if (st.hidden) continue;
        const dx = pt.x - st.x;
        const dy = pt.y - st.y;
        const cos = Math.cos(-st.rotY);
        const sin = Math.sin(-st.rotY);
        const lx = dx * cos - dy * sin;
        const ly = dx * sin + dy * cos;
        if (Math.abs(lx) <= st.width * 0.55 && Math.abs(ly) <= st.length * 0.55) {
          return { hit: 'stair' as const, stair: st };
        }
      }

      // 7. Walls
      for (const w of f.walls) {
        if (w.hidden) continue;
        const ep = getWallEndpoints(w, nodeMap);
        if (!ep) continue;
        const proj = projectPointOnWall(pt, ep.start, ep.end, w.curveOffset);
        if (proj.dist <= Math.max(w.thickness * 0.75, tol)) {
          return { hit: 'wall' as const, wall: w, proj };
        }
      }

      // 8. Rugs (below furniture/walls)
      const rugs = orderedItems.filter((i) => i.catalogId.includes('rug'));
      const foundRug = hitItem(rugs);
      if (foundRug) return { hit: 'item' as const, item: foundRug };

      // 9. Rooms
      for (const r of f.rooms) {
        if (pointInPolygon(pt, r.polygon)) {
          return { hit: 'room' as const, room: r };
        }
      }

      return { hit: 'none' as const };
    },
    [selection]
  );

  // Main Canvas2D Render Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container || !project || !floor) return;

    const render = () => {
      const rect = container.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      const cw = Math.max(1, Math.floor(rect.width));
      const ch = Math.max(1, Math.floor(rect.height));
      if (canvas.width !== Math.floor(cw * dpr) || canvas.height !== Math.floor(ch * dpr)) {
        canvas.width = Math.floor(cw * dpr);
        canvas.height = Math.floor(ch * dpr);
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.save();
      ctx.scale(dpr, dpr);

      // Background
      ctx.fillStyle = project.environment.canvasBgColor || '#f6f7f9';
      ctx.fillRect(0, 0, cw, ch);

      const { panX, panY, zoom } = cam;
      const worldToScreen = (p: Vec2) => ({
        x: (p.x - panX) * zoom + cw * 0.5,
        y: (p.y - panY) * zoom + ch * 0.5,
      });

      // Adaptive Metric / Imperial Grid
      if (project.environment.showGrid) {
        const minor = project.environment.gridSize || 0.25;
        const major = 1.0;
        const minWx = panX - cw / (2 * zoom);
        const maxWx = panX + cw / (2 * zoom);
        const minWy = panY - ch / (2 * zoom);
        const maxWy = panY + ch / (2 * zoom);

        if (minor * zoom >= 8) {
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          for (let gx = Math.floor(minWx / minor) * minor; gx <= maxWx; gx += minor) {
            const sx = (gx - panX) * zoom + cw * 0.5;
            ctx.moveTo(sx, 0);
            ctx.lineTo(sx, ch);
          }
          for (let gy = Math.floor(minWy / minor) * minor; gy <= maxWy; gy += minor) {
            const sy = (gy - panY) * zoom + ch * 0.5;
            ctx.moveTo(0, sy);
            ctx.lineTo(cw, sy);
          }
          ctx.stroke();
        }

        ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let gx = Math.floor(minWx / major) * major; gx <= maxWx; gx += major) {
          const sx = (gx - panX) * zoom + cw * 0.5;
          ctx.moveTo(sx, 0);
          ctx.lineTo(sx, ch);
        }
        for (let gy = Math.floor(minWy / major) * major; gy <= maxWy; gy += major) {
          const sy = (gy - panY) * zoom + ch * 0.5;
          ctx.moveTo(0, sy);
          ctx.lineTo(cw, sy);
        }
        ctx.stroke();
      }

      // World-space transform
      ctx.save();
      ctx.translate(cw * 0.5, ch * 0.5);
      ctx.scale(zoom, zoom);
      ctx.translate(-panX, -panY);

      // Blueprint Underlay Image
      if (floor.underlay?.visible && underlayImgRef.current?.url === floor.underlay.dataUrl) {
        const u = floor.underlay;
        ctx.save();
        ctx.globalAlpha = u.opacity;
        ctx.translate(u.offsetX, u.offsetY);
        ctx.rotate((u.rotation * Math.PI) / 180);
        ctx.drawImage(
          underlayImgRef.current.img,
          -u.widthMeters * 0.5,
          -u.heightMeters * 0.5,
          u.widthMeters,
          u.heightMeters
        );
        ctx.restore();
      }

      // Multi-floor ghost reference (floor below at 20% opacity)
      if (floor.levelIndex > 0) {
        const below = project.floors.find((f) => f.levelIndex === floor.levelIndex - 1);
        if (below) {
          const bMap = getNodeMap(below.nodes);
          ctx.save();
          ctx.globalAlpha = 0.2;
          ctx.strokeStyle = '#64748b';
          ctx.setLineDash([0.12, 0.1]);
          for (const w of below.walls) {
            const ep = getWallEndpoints(w, bMap);
            if (!ep) continue;
            const pts = tessellateWallCenterline(ep.start, ep.end, w.curveOffset, 12);
            ctx.lineWidth = w.thickness;
            ctx.beginPath();
            pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
            ctx.stroke();
          }
          ctx.setLineDash([]);
          ctx.restore();
        }
      }

      // 1. Rooms (floor material tint)
      for (const r of floor.rooms) {
        if (r.polygon.length < 3) continue;
        const mat = getMaterialDef(r.floorMaterial.materialId);
        const isSel = selection.kind === 'room' && selection.ids.includes(r.id);
        ctx.beginPath();
        r.polygon.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
        ctx.closePath();
        ctx.fillStyle = r.floorMaterial.colorOverride || mat.color;
        ctx.globalAlpha = isSel ? 0.58 : 0.36;
        ctx.fill();
        ctx.globalAlpha = 1;
        if (isSel) {
          ctx.strokeStyle = '#20bd57';
          ctx.lineWidth = 0.05;
          ctx.stroke();
        }
      }

      // 2. Placed items (rugs first, then furniture)
      const visibleItems = floor.items.filter((i) => !i.hidden);
      const rugs = visibleItems.filter((i) => i.catalogId.includes('rug'));
      const nonRugs = visibleItems.filter((i) => !i.catalogId.includes('rug'));
      for (const it of [...rugs, ...nonRugs]) {
        const isSel = selection.kind === 'item' && selection.ids.includes(it.id);
        drawItemSymbol2D(ctx, it, isSel);
      }

      // 3. Stairs
      for (const st of floor.stairs) {
        if (st.hidden) continue;
        const isSel = selection.kind === 'stair' && selection.ids.includes(st.id);
        ctx.save();
        ctx.translate(st.x, st.y);
        ctx.rotate(st.rotY);
        ctx.fillStyle = '#e5dccb';
        ctx.strokeStyle = isSel ? '#16a34a' : '#2d333b';
        ctx.lineWidth = isSel ? 0.045 : 0.025;
        if (st.style === 'spiral') {
          const rad = st.width * 0.5;
          ctx.beginPath();
          ctx.arc(0, 0, rad, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          for (let i = 0; i < st.steps; i++) {
            const a = (i / st.steps) * Math.PI * 2;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
            ctx.stroke();
          }
          ctx.fillStyle = '#2d333b';
          ctx.beginPath();
          ctx.arc(0, 0, 0.1, 0, Math.PI * 2);
          ctx.fill();
        } else {
          const hw = st.width * 0.5;
          const hl = st.length * 0.5;
          ctx.fillRect(-hw, -hl, st.width, st.length);
          ctx.strokeRect(-hw, -hl, st.width, st.length);
          const stepL = st.length / st.steps;
          for (let i = 1; i < st.steps; i++) {
            const sy = -hl + i * stepL;
            ctx.beginPath();
            ctx.moveTo(-hw, sy);
            ctx.lineTo(hw, sy);
            ctx.stroke();
          }
          // Direction arrow
          ctx.strokeStyle = '#16a34a';
          ctx.lineWidth = 0.03;
          ctx.beginPath();
          ctx.moveTo(0, hl - 0.25);
          ctx.lineTo(0, -hl + 0.25);
          ctx.lineTo(-0.14, -hl + 0.45);
          ctx.moveTo(0, -hl + 0.25);
          ctx.lineTo(0.14, -hl + 0.45);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 4. Walls
      const nodeMap = getNodeMap(floor.nodes);
      for (const w of floor.walls) {
        if (w.hidden) continue;
        const ep = getWallEndpoints(w, nodeMap);
        if (!ep) continue;
        const isSel = selection.kind === 'wall' && selection.ids.includes(w.id);
        const pts = tessellateWallCenterline(ep.start, ep.end, w.curveOffset, 18);

        // Outer wall stroke
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = isSel ? '#16a34a' : w.locked ? '#7c3aed' : '#1e2329';
        ctx.lineWidth = w.thickness;
        ctx.beginPath();
        pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
        ctx.stroke();

        // Inner wall architectural fill core
        ctx.strokeStyle = isSel ? '#dcfce7' : '#e6e9ee';
        ctx.lineWidth = Math.max(0.04, w.thickness - 0.05);
        ctx.beginPath();
        pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
        ctx.stroke();

        // Openings (doors, windows, arches)
        for (const op of w.openings) {
          const opSel = selection.kind === 'opening' && selection.ids.includes(op.id);
          const center = evaluateWallPoint(ep.start, ep.end, w.curveOffset, op.t);
          const tan = evaluateWallTangent(ep.start, ep.end, w.curveOffset, op.t);
          const angle = Math.atan2(tan.y, tan.x);

          ctx.save();
          ctx.translate(center.x, center.y);
          ctx.rotate(angle);

          // Clear wall segment behind opening
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(-op.width * 0.5, -w.thickness * 0.56, op.width, w.thickness * 1.12);

          ctx.strokeStyle = opSel ? '#16a34a' : '#2563eb';
          ctx.lineWidth = opSel ? 0.04 : 0.025;

          if (op.kind === 'door' || op.kind === 'double-door') {
            const flipSign = op.flip ? -1 : 1;
            if (op.kind === 'door') {
              const hingeX = op.swing === 'left' ? -op.width * 0.5 : op.width * 0.5;
              const leafDir = op.swing === 'left' ? 1 : -1;
              // Door leaf
              ctx.strokeStyle = opSel ? '#16a34a' : '#92400e';
              ctx.lineWidth = 0.045;
              ctx.beginPath();
              ctx.moveTo(hingeX, 0);
              ctx.lineTo(hingeX, flipSign * op.width);
              ctx.stroke();
              // Swing arc
              ctx.strokeStyle = opSel ? '#16a34a' : '#64748b';
              ctx.lineWidth = 0.02;
              ctx.setLineDash([0.06, 0.05]);
              ctx.beginPath();
              if (leafDir > 0) {
                ctx.arc(
                  hingeX,
                  0,
                  op.width,
                  flipSign > 0 ? 0 : -Math.PI * 0.5,
                  flipSign > 0 ? Math.PI * 0.5 : 0
                );
              } else {
                ctx.arc(
                  hingeX,
                  0,
                  op.width,
                  flipSign > 0 ? Math.PI * 0.5 : Math.PI,
                  flipSign > 0 ? Math.PI : Math.PI * 1.5
                );
              }
              ctx.stroke();
              ctx.setLineDash([]);
            } else {
              const half = op.width * 0.5;
              ctx.strokeStyle = opSel ? '#16a34a' : '#92400e';
              ctx.lineWidth = 0.04;
              ctx.beginPath();
              ctx.moveTo(-half, 0);
              ctx.lineTo(-half, flipSign * half);
              ctx.moveTo(half, 0);
              ctx.lineTo(half, flipSign * half);
              ctx.stroke();
            }
          } else if (op.kind === 'sliding-door') {
            ctx.strokeStyle = opSel ? '#16a34a' : '#0284c7';
            ctx.lineWidth = 0.03;
            ctx.strokeRect(-op.width * 0.5, -w.thickness * 0.35, op.width, w.thickness * 0.7);
            ctx.beginPath();
            ctx.moveTo(-op.width * 0.45, -0.02);
            ctx.lineTo(op.width * 0.05, -0.02);
            ctx.moveTo(-op.width * 0.05, 0.03);
            ctx.lineTo(op.width * 0.45, 0.03);
            ctx.stroke();
          } else if (op.kind === 'arch') {
            ctx.setLineDash([0.06, 0.05]);
            ctx.strokeStyle = opSel ? '#16a34a' : '#475569';
            ctx.strokeRect(-op.width * 0.5, -w.thickness * 0.48, op.width, w.thickness * 0.96);
            ctx.setLineDash([]);
          } else {
            // Window / bay-window / floor-window triple glazing symbol
            ctx.fillStyle = '#e0f2fe';
            ctx.fillRect(-op.width * 0.5, -w.thickness * 0.45, op.width, w.thickness * 0.9);
            ctx.strokeRect(-op.width * 0.5, -w.thickness * 0.45, op.width, w.thickness * 0.9);
            ctx.beginPath();
            ctx.moveTo(-op.width * 0.5, 0);
            ctx.lineTo(op.width * 0.5, 0);
            ctx.stroke();
          }
          ctx.restore();
        }

        // Selected wall curve drag handle
        if (isSel && !w.locked) {
          const mid = evaluateWallPoint(ep.start, ep.end, w.curveOffset, 0.5);
          ctx.fillStyle = '#20bd57';
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 0.03;
          ctx.beginPath();
          ctx.arc(mid.x, mid.y, 0.11, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }

      // 5. Wall Nodes
      for (const n of floor.nodes) {
        const isSel = selection.kind === 'node' && selection.ids.includes(n.id);
        ctx.fillStyle = isSel ? '#20bd57' : '#ffffff';
        ctx.strokeStyle = isSel ? '#111315' : '#334155';
        ctx.lineWidth = 0.03;
        ctx.beginPath();
        ctx.arc(n.x, n.y, isSel ? 0.11 : 0.075, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // 6. Selected Item Transform Handles + Nearest Wall Distance Guides
      if (selection.kind === 'item' && selection.ids.length === 1) {
        const it = floor.items.find((x) => x.id === selection.ids[0]);
        if (it && !it.hidden) {
          // Nearest wall distance rays
          if (project.environment.showDimensions) {
            const rays = computeNearestWallDistances({ x: it.x, y: it.y }, floor);
            ctx.strokeStyle = '#20bd57';
            ctx.lineWidth = 0.018;
            ctx.setLineDash([0.07, 0.06]);
            for (const ray of rays) {
              if (ray.dist < 0.25) continue;
              ctx.beginPath();
              ctx.moveTo(ray.from.x, ray.from.y);
              ctx.lineTo(ray.to.x, ray.to.y);
              ctx.stroke();
            }
            ctx.setLineDash([]);
          }

          if (!it.locked) {
            ctx.save();
            ctx.translate(it.x, it.y);
            ctx.rotate(it.rotY);
            // Rotation stem & knob
            ctx.strokeStyle = '#20bd57';
            ctx.lineWidth = 0.025;
            ctx.beginPath();
            ctx.moveTo(0, -it.depth * 0.5);
            ctx.lineTo(0, -(it.depth * 0.5 + 0.42));
            ctx.stroke();
            ctx.fillStyle = '#20bd57';
            ctx.beginPath();
            ctx.arc(0, -(it.depth * 0.5 + 0.42), 0.095, 0, Math.PI * 2);
            ctx.fill();
            // Resize corner handle
            ctx.fillStyle = '#ffffff';
            ctx.strokeStyle = '#16a34a';
            ctx.lineWidth = 0.03;
            ctx.fillRect(it.width * 0.5 - 0.07, it.depth * 0.5 - 0.07, 0.14, 0.14);
            ctx.strokeRect(it.width * 0.5 - 0.07, it.depth * 0.5 - 0.07, 0.14, 0.14);
            ctx.restore();
          }
        }
      }

      // 7. Snap Guides & Tool Previews
      if (snapGuides.x !== undefined) {
        ctx.strokeStyle = '#20bd57';
        ctx.lineWidth = 0.018;
        ctx.setLineDash([0.1, 0.08]);
        ctx.beginPath();
        ctx.moveTo(snapGuides.x, panY - 25);
        ctx.lineTo(snapGuides.x, panY + 25);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      if (snapGuides.y !== undefined) {
        ctx.strokeStyle = '#20bd57';
        ctx.lineWidth = 0.018;
        ctx.setLineDash([0.1, 0.08]);
        ctx.beginPath();
        ctx.moveTo(panX - 25, snapGuides.y);
        ctx.lineTo(panX + 25, snapGuides.y);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Live wall drawing preview
      if ((activeTool === 'wall' || activeTool === 'curved-wall') && drawStart) {
        const endPt = snapGuides.snapPt ?? mouseWorld;
        const curve = activeTool === 'curved-wall' ? dist2(drawStart, endPt) * 0.18 : 0;
        const pts = tessellateWallCenterline(drawStart, endPt, curve, 16);
        ctx.strokeStyle = '#20bd57';
        ctx.lineWidth = 0.16;
        ctx.lineCap = 'round';
        ctx.globalAlpha = 0.72;
        ctx.beginPath();
        pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      // Live room stamp preview
      if (activeTool === 'room') {
        const verts = buildRoomShapeVertices(roomPreset, mouseWorld.x, mouseWorld.y, 4.6, 3.8);
        ctx.fillStyle = 'rgba(32, 189, 87, 0.12)';
        ctx.strokeStyle = '#20bd57';
        ctx.lineWidth = 0.14;
        ctx.beginPath();
        verts.forEach((v, idx) => (idx === 0 ? ctx.moveTo(v.x, v.y) : ctx.lineTo(v.x, v.y)));
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // Pending catalog item placement ghost
      if (pendingCatalogId) {
        const def = getCatalogItem(pendingCatalogId);
        if (def) {
          ctx.save();
          ctx.globalAlpha = 0.65;
          drawItemSymbol2D(
            ctx,
            {
              id: 'ghost',
              catalogId: def.id,
              name: def.name,
              x: mouseWorld.x,
              y: mouseWorld.y,
              z: def.defaultZ,
              rotX: 0,
              rotY: 0,
              rotZ: 0,
              width: def.width,
              depth: def.depth,
              height: def.height,
              primaryColor: def.primaryColor,
              secondaryColor: def.secondaryColor,
            },
            true
          );
          ctx.restore();
        }
      }

      // Ruler line
      if (activeTool === 'ruler' && rulerStart) {
        const end = rulerEnd ?? mouseWorld;
        ctx.strokeStyle = '#2563eb';
        ctx.lineWidth = 0.035;
        ctx.beginPath();
        ctx.moveTo(rulerStart.x, rulerStart.y);
        ctx.lineTo(end.x, end.y);
        ctx.stroke();
        for (const p of [rulerStart, end]) {
          ctx.fillStyle = '#2563eb';
          ctx.beginPath();
          ctx.arc(p.x, p.y, 0.08, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Marquee selection box
      if (dragRef.current.kind === 'marquee') {
        const { startWorld, currWorld } = dragRef.current;
        const mx = Math.min(startWorld.x, currWorld.x);
        const my = Math.min(startWorld.y, currWorld.y);
        const mw = Math.abs(currWorld.x - startWorld.x);
        const mh = Math.abs(currWorld.y - startWorld.y);
        ctx.fillStyle = 'rgba(32, 189, 87, 0.12)';
        ctx.strokeStyle = '#20bd57';
        ctx.lineWidth = 0.025;
        ctx.fillRect(mx, my, mw, mh);
        ctx.strokeRect(mx, my, mw, mh);
      }

      ctx.restore(); // End world-space transform

      // Screen-space crisp labels (Room names + areas + Wall lengths + Ruler readout)
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      if (project.environment.showRoomLabels) {
        for (const r of floor.rooms) {
          const sc = worldToScreen(r.centroid);
          const areaLabel = formatArea(r.area, project.units);
          ctx.font = '600 12px "Manrope", sans-serif';
          const w1 = ctx.measureText(r.name).width;
          ctx.font = '500 11px "Geist Mono", monospace';
          const w2 = ctx.measureText(areaLabel).width;
          const bw = Math.max(w1, w2) + 16;
          const bh = 34;
          ctx.fillStyle = 'rgba(255, 255, 255, 0.86)';
          ctx.beginPath();
          ctx.roundRect(sc.x - bw * 0.5, sc.y - bh * 0.5, bw, bh, 8);
          ctx.fill();
          ctx.strokeStyle = 'rgba(203, 210, 218, 0.9)';
          ctx.lineWidth = 1;
          ctx.stroke();

          ctx.font = '600 12px "Manrope", sans-serif';
          ctx.fillStyle = '#111315';
          ctx.fillText(r.name, sc.x, sc.y - 6);
          ctx.font = '500 11px "Geist Mono", monospace';
          ctx.fillStyle = '#4b5563';
          ctx.fillText(areaLabel, sc.x, sc.y + 8);
        }
      }

      if (project.environment.showDimensions) {
        ctx.font = '500 10px "Geist Mono", monospace';
        for (const w of floor.walls) {
          if (w.hidden) continue;
          const ep = getWallEndpoints(w, nodeMap);
          if (!ep) continue;
          const len = wallArcLength(ep.start, ep.end, w.curveOffset);
          if (len * zoom < 42) continue;
          const mid = evaluateWallPoint(ep.start, ep.end, w.curveOffset, 0.5);
          const tan = evaluateWallTangent(ep.start, ep.end, w.curveOffset, 0.5);
          const nx = -tan.y;
          const ny = tan.x;
          const sc = worldToScreen({ x: mid.x + nx * 0.28, y: mid.y + ny * 0.28 });
          const label = formatLength(len, project.units, true);
          const tw = ctx.measureText(label).width + 8;
          ctx.fillStyle = 'rgba(255,255,255,0.88)';
          ctx.fillRect(sc.x - tw * 0.5, sc.y - 8, tw, 16);
          ctx.fillStyle = '#334155';
          ctx.fillText(label, sc.x, sc.y);
        }
      }

      // Live drawing length badge
      if ((activeTool === 'wall' || activeTool === 'curved-wall') && drawStart) {
        const endPt = snapGuides.snapPt ?? mouseWorld;
        const len = dist2(drawStart, endPt);
        const mid = worldToScreen({
          x: (drawStart.x + endPt.x) * 0.5,
          y: (drawStart.y + endPt.y) * 0.5,
        });
        const label = formatLength(len, project.units);
        ctx.font = '600 12px "Geist Mono", monospace';
        const tw = ctx.measureText(label).width + 14;
        ctx.fillStyle = '#111315';
        ctx.fillRect(mid.x - tw * 0.5, mid.y - 24, tw, 22);
        ctx.fillStyle = '#25e459';
        ctx.fillText(label, mid.x, mid.y - 13);
      }

      // Live Ruler badge
      if (activeTool === 'ruler' && rulerStart) {
        const end = rulerEnd ?? mouseWorld;
        const len = dist2(rulerStart, end);
        const mid = worldToScreen({
          x: (rulerStart.x + end.x) * 0.5,
          y: (rulerStart.y + end.y) * 0.5,
        });
        const label = formatLength(len, project.units);
        ctx.font = '600 12px "Geist Mono", monospace';
        const tw = ctx.measureText(label).width + 16;
        ctx.fillStyle = '#1d4ed8';
        ctx.fillRect(mid.x - tw * 0.5, mid.y - 26, tw, 22);
        ctx.fillStyle = '#ffffff';
        ctx.fillText(label, mid.x, mid.y - 15);
      }

      // Pinned Spatial Comments
      const floorComments = (project.comments ?? []).filter((c) => c.floorId === floor.id);
      floorComments.forEach((c, idx) => {
        const sc = worldToScreen({ x: c.x, y: c.y });
        ctx.save();
        ctx.globalAlpha = c.resolved ? 0.5 : 1;
        ctx.fillStyle = c.color || '#20bd57';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(sc.x, sc.y, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.font = '700 11px "Geist Mono", monospace';
        ctx.fillStyle = '#ffffff';
        ctx.fillText(String(idx + 1), sc.x, sc.y + 0.5);
        ctx.restore();
      });

      // Live Multiplayer Peer Cursors
      for (const peer of collabPeers) {
        if (peer.clientId === collabClientId || !peer.cursor) continue;
        const sc = worldToScreen(peer.cursor);
        ctx.save();
        ctx.fillStyle = peer.color || '#2563eb';
        ctx.beginPath();
        ctx.moveTo(sc.x, sc.y);
        ctx.lineTo(sc.x + 12, sc.y + 5);
        ctx.lineTo(sc.x + 5, sc.y + 13);
        ctx.closePath();
        ctx.fill();
        ctx.font = '600 11px "Manrope", sans-serif';
        const tw = ctx.measureText(peer.name).width + 12;
        ctx.beginPath();
        ctx.roundRect(sc.x + 10, sc.y + 10, tw, 20, 6);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'left';
        ctx.fillText(peer.name, sc.x + 16, sc.y + 20);
        ctx.restore();
      }

      ctx.restore();
    };

    render();
    const ro = new ResizeObserver(render);
    ro.observe(container);
    return () => ro.disconnect();
  }, [
    project,
    floor,
    cam,
    selection,
    activeTool,
    roomPreset,
    pendingCatalogId,
    mouseWorld,
    drawStart,
    rulerStart,
    rulerEnd,
    snapGuides,
    collabPeers,
    collabClientId,
  ]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!project || !floor) return;
    canvasRef.current?.setPointerCapture(e.pointerId);
    const rawWorld = screenToWorld(e.clientX, e.clientY);

    // Right click cancels drawing
    if (e.button === 2) {
      setDrawStart(null);
      setRulerStart(null);
      setRulerEnd(null);
      setPendingCatalogId(null);
      setPendingCustomModelId(null);
      return;
    }

    // Middle mouse, Space+drag, or Pan tool
    if (e.button === 1 || spaceDownRef.current || activeTool === 'pan') {
      dragRef.current = {
        kind: 'pan',
        startScreen: { x: e.clientX, y: e.clientY },
        origPan: { x: cam.panX, y: cam.panY },
      };
      return;
    }

    // Pending catalog item placement
    if (pendingCatalogId) {
      const snapped = snapPoint(rawWorld, floor, {
        gridSize: project.environment.gridSize,
        snapToGrid: project.environment.snapToGrid,
        snapToObjects: false,
      });
      addCatalogItem(pendingCatalogId, snapped.point.x, snapped.point.y);
      if (!e.shiftKey) setPendingCatalogId(null);
      return;
    }

    if (pendingCustomModelId) {
      addCustomModelItem(pendingCustomModelId, rawWorld.x, rawWorld.y);
      if (!e.shiftKey) setPendingCustomModelId(null);
      return;
    }

    // Wall / Curved wall tool
    if (activeTool === 'wall' || activeTool === 'curved-wall') {
      const snapped = snapPoint(rawWorld, floor, {
        gridSize: project.environment.gridSize,
        snapToGrid: project.environment.snapToGrid,
        snapToObjects: project.environment.snapToObjects,
        snapAngleDeg: project.environment.snapAngleDeg,
        anchor: drawStart ?? undefined,
      });
      if (!drawStart) {
        setDrawStart(snapped.point);
      } else {
        const len = dist2(drawStart, snapped.point);
        if (len >= 0.2) {
          addWall(drawStart, snapped.point, {
            curveOffset: activeTool === 'curved-wall' ? len * 0.18 : 0,
          });
          setDrawStart(snapped.snappedNodeId ? null : snapped.point);
        }
      }
      return;
    }

    // Room stamp tool
    if (activeTool === 'room') {
      const snapped = snapPoint(rawWorld, floor, {
        gridSize: project.environment.gridSize,
        snapToGrid: project.environment.snapToGrid,
        snapToObjects: false,
      });
      stampRoom(roomPreset, snapped.point.x, snapped.point.y);
      return;
    }

    // Split wall tool
    if (activeTool === 'split-wall') {
      const hit = hitTest(rawWorld, floor);
      if (hit.hit === 'wall') {
        splitWall(hit.wall.id, hit.proj.t);
      } else {
        notify('Click directly on a wall to insert a corner vertex', 'info');
      }
      return;
    }

    // Door / Window / Arch placement on wall
    if (activeTool === 'door' || activeTool === 'window' || activeTool === 'arch') {
      const hit = hitTest(rawWorld, floor);
      if (hit.hit === 'wall') {
        const kind =
          activeTool === 'door'
            ? activeOpeningKind.includes('door')
              ? activeOpeningKind
              : 'door'
            : activeTool === 'window'
              ? activeOpeningKind.includes('window')
                ? activeOpeningKind
                : 'window'
              : 'arch';
        addOpening(hit.wall.id, kind, hit.proj.t);
      } else {
        notify('Click on any wall to snap the opening into place', 'info');
      }
      return;
    }

    // Stair tool
    if (activeTool === 'stair') {
      addStair(rawWorld.x, rawWorld.y, 'straight');
      return;
    }

    // Ruler tool
    if (activeTool === 'ruler') {
      if (!rulerStart || rulerEnd) {
        setRulerStart(rawWorld);
        setRulerEnd(null);
      } else {
        setRulerEnd(rawWorld);
      }
      return;
    }

    // Eyedropper tool (Sample if no sample or Alt held; apply if sample exists)
    if (activeTool === 'eyedropper') {
      const hit = hitTest(rawWorld, floor);
      if (!eyedropperSample || e.altKey) {
        if (hit.hit === 'room') {
          setEyedropperSample({
            materialId: hit.room.floorMaterial.materialId,
            colorOverride: hit.room.floorMaterial.colorOverride,
            sourceLabel: hit.room.name,
          });
          notify(`Sampled floor finish from ${hit.room.name}. Click another surface to apply.`, 'success');
        } else if (hit.hit === 'wall') {
          setEyedropperSample({
            materialId: hit.wall.frontMaterial.materialId,
            colorOverride: hit.wall.frontMaterial.colorOverride,
            sourceLabel: 'Wall finish',
          });
          notify('Sampled wall finish. Click any wall or room to apply.', 'success');
        } else if (hit.hit === 'item') {
          setEyedropperSample({
            materialId: hit.item.primaryMaterialId || 'paint-white',
            colorOverride: hit.item.primaryColor,
            sourceLabel: hit.item.name,
          });
          notify(`Sampled finish from ${hit.item.name}. Click another object to apply.`, 'success');
        }
      } else {
        const ref = {
          materialId: eyedropperSample.materialId,
          colorOverride: eyedropperSample.colorOverride,
        };
        if (hit.hit === 'room') {
          applyMaterialRef('room-floor', hit.room.id, ref);
          notify(`Applied texture to ${hit.room.name} floor`, 'success');
        } else if (hit.hit === 'wall') {
          applyMaterialRef('wall-front', hit.wall.id, ref);
          applyMaterialRef('wall-back', hit.wall.id, ref);
          notify('Applied texture to wall', 'success');
        } else if (hit.hit === 'item') {
          applyMaterialRef('item', hit.item.id, ref);
          notify(`Applied finish to ${hit.item.name}`, 'success');
        }
      }
      return;
    }

    // Comment pin drop tool
    if (activeTool === 'comment') {
      setPendingCommentPt(rawWorld);
      setCommentDraft('');
      return;
    }

    // Select & Transform tool
    const hit = hitTest(rawWorld, floor);
    if (hit.hit === 'item-rotate') {
      pushHistoryCheckpoint();
      dragRef.current = {
        kind: 'item-rotate',
        itemId: hit.item.id,
        center: { x: hit.item.x, y: hit.item.y },
        moved: false,
      };
      return;
    }
    if (hit.hit === 'item-resize') {
      pushHistoryCheckpoint();
      dragRef.current = {
        kind: 'item-resize',
        itemId: hit.item.id,
        center: { x: hit.item.x, y: hit.item.y },
        rotY: hit.item.rotY,
        moved: false,
      };
      return;
    }
    if (hit.hit === 'wall-curve') {
      pushHistoryCheckpoint();
      dragRef.current = { kind: 'wall-curve', wallId: hit.wall.id, moved: false };
      return;
    }
    if (hit.hit === 'node') {
      setSelection({ kind: 'node', ids: [hit.node.id] });
      pushHistoryCheckpoint();
      dragRef.current = { kind: 'node', nodeId: hit.node.id, moved: false };
      return;
    }
    if (hit.hit === 'opening') {
      setSelection({ kind: 'opening', ids: [hit.opening.id], parentWallId: hit.wall.id });
      pushHistoryCheckpoint();
      dragRef.current = { kind: 'opening', wallId: hit.wall.id, openingId: hit.opening.id, moved: false };
      return;
    }
    if (hit.hit === 'item') {
      let nextIds = [hit.item.id];
      if (hit.item.groupId) {
        const g = project.groups.find((gr) => gr.id === hit.item.groupId);
        if (g) nextIds = [...g.itemIds];
      }
      if (e.shiftKey && selection.kind === 'item') {
        const setIds = new Set(selection.ids);
        if (setIds.has(hit.item.id)) setIds.delete(hit.item.id);
        else nextIds.forEach((id) => setIds.add(id));
        nextIds = [...setIds];
      }
      setSelection({ kind: 'item', ids: nextIds });
      if (!hit.item.locked) {
        pushHistoryCheckpoint();
        dragRef.current = { kind: 'item-move', itemId: hit.item.id, lastWorld: rawWorld, moved: false };
      }
      return;
    }
    if (hit.hit === 'stair') {
      setSelection({ kind: 'stair', ids: [hit.stair.id] });
      if (!hit.stair.locked) {
        pushHistoryCheckpoint();
        dragRef.current = {
          kind: 'stair-move',
          stairId: hit.stair.id,
          offset: { x: rawWorld.x - hit.stair.x, y: rawWorld.y - hit.stair.y },
          moved: false,
        };
      }
      return;
    }
    if (hit.hit === 'wall') {
      setSelection({ kind: 'wall', ids: [hit.wall.id] });
      return;
    }
    if (hit.hit === 'room') {
      setSelection({ kind: 'room', ids: [hit.room.id] });
      return;
    }

    clearSelection();
    dragRef.current = { kind: 'marquee', startWorld: rawWorld, currWorld: rawWorld };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!project || !floor) return;
    const rawWorld = screenToWorld(e.clientX, e.clientY);
    setMouseWorld(rawWorld);
    collabManager.sendCursor(rawWorld);

    const drag = dragRef.current;

    if (drag.kind === 'pan') {
      const dx = (e.clientX - drag.startScreen.x) / cam.zoom;
      const dy = (e.clientY - drag.startScreen.y) / cam.zoom;
      setCam((c) => ({ ...c, panX: drag.origPan.x - dx, panY: drag.origPan.y - dy }));
      return;
    }

    if (drag.kind === 'node') {
      const snapped = snapPoint(rawWorld, floor, {
        gridSize: project.environment.gridSize,
        snapToGrid: project.environment.snapToGrid,
        snapToObjects: project.environment.snapToObjects,
        excludeNodeIds: new Set([drag.nodeId]),
      });
      setSnapGuides({ x: snapped.guideX, y: snapped.guideY, snapPt: snapped.point });
      moveNode(drag.nodeId, snapped.point.x, snapped.point.y, false);
      drag.moved = true;
      return;
    }

    if (drag.kind === 'wall-curve') {
      const w = floor.walls.find((x) => x.id === drag.wallId);
      if (!w) return;
      const ep = getWallEndpoints(w, getNodeMap(floor.nodes));
      if (!ep) return;
      const mx = (ep.start.x + ep.end.x) * 0.5;
      const my = (ep.start.y + ep.end.y) * 0.5;
      const dx = ep.end.x - ep.start.x;
      const dy = ep.end.y - ep.start.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      let offset = (rawWorld.x - mx) * nx + (rawWorld.y - my) * ny;
      if (Math.abs(offset) < 0.08) offset = 0; // easy snap back to straight wall
      offset = clamp(offset, -len * 0.48, len * 0.48);
      updateWall(w.id, { curveOffset: Number(offset.toFixed(3)) }, false);
      drag.moved = true;
      return;
    }

    if (drag.kind === 'opening') {
      const w = floor.walls.find((x) => x.id === drag.wallId);
      if (!w) return;
      const ep = getWallEndpoints(w, getNodeMap(floor.nodes));
      if (!ep) return;
      const proj = projectPointOnWall(rawWorld, ep.start, ep.end, w.curveOffset);
      updateOpening(w.id, drag.openingId, { t: clamp(Number(proj.t.toFixed(3)), 0.08, 0.92) }, false);
      drag.moved = true;
      return;
    }

    if (drag.kind === 'item-move') {
      const step = project.environment.snapToGrid ? 0.05 : 0.01;
      const dx = Math.round((rawWorld.x - drag.lastWorld.x) / step) * step;
      const dy = Math.round((rawWorld.y - drag.lastWorld.y) / step) * step;
      if (Math.abs(dx) > 1e-4 || Math.abs(dy) > 1e-4) {
        moveSelectedItemsBy(dx, dy, false);
        drag.lastWorld = { x: drag.lastWorld.x + dx, y: drag.lastWorld.y + dy };
        drag.moved = true;
      }
      return;
    }

    if (drag.kind === 'item-rotate') {
      let angle = Math.atan2(rawWorld.y - drag.center.y, rawWorld.x - drag.center.x) + Math.PI * 0.5;
      if (project.environment.snapAngleDeg > 0 && !e.altKey) {
        const radStep = (project.environment.snapAngleDeg * Math.PI) / 180;
        angle = Math.round(angle / radStep) * radStep;
      }
      updateItem(drag.itemId, { rotY: Number(angle.toFixed(4)) }, false);
      drag.moved = true;
      return;
    }

    if (drag.kind === 'item-resize') {
      const dx = rawWorld.x - drag.center.x;
      const dy = rawWorld.y - drag.center.y;
      const cos = Math.cos(-drag.rotY);
      const sin = Math.sin(-drag.rotY);
      const lx = Math.abs(dx * cos - dy * sin) * 2;
      const ly = Math.abs(dx * sin + dy * cos) * 2;
      updateItem(
        drag.itemId,
        {
          width: clamp(Number(lx.toFixed(2)), 0.2, 8.0),
          depth: clamp(Number(ly.toFixed(2)), 0.12, 8.0),
        },
        false
      );
      drag.moved = true;
      return;
    }

    if (drag.kind === 'stair-move') {
      updateStair(
        drag.stairId,
        {
          x: Number((rawWorld.x - drag.offset.x).toFixed(3)),
          y: Number((rawWorld.y - drag.offset.y).toFixed(3)),
        },
        false
      );
      drag.moved = true;
      return;
    }

    if (drag.kind === 'marquee') {
      drag.currWorld = rawWorld;
      setMouseWorld({ ...rawWorld });
      return;
    }

    // Idle snapping preview when drawing walls
    if (activeTool === 'wall' || activeTool === 'curved-wall') {
      const snapped = snapPoint(rawWorld, floor, {
        gridSize: project.environment.gridSize,
        snapToGrid: project.environment.snapToGrid,
        snapToObjects: project.environment.snapToObjects,
        snapAngleDeg: project.environment.snapAngleDeg,
        anchor: drawStart ?? undefined,
      });
      setSnapGuides({ x: snapped.guideX, y: snapped.guideY, snapPt: snapped.point });
    } else if (snapGuides.x !== undefined || snapGuides.y !== undefined || snapGuides.snapPt) {
      setSnapGuides({});
    }
  };

  const handlePointerUp = () => {
    const drag = dragRef.current;
    if (drag.kind === 'marquee' && floor) {
      const minX = Math.min(drag.startWorld.x, drag.currWorld.x);
      const maxX = Math.max(drag.startWorld.x, drag.currWorld.x);
      const minY = Math.min(drag.startWorld.y, drag.currWorld.y);
      const maxY = Math.max(drag.startWorld.y, drag.currWorld.y);
      if (maxX - minX > 0.15 && maxY - minY > 0.15) {
        const picked = floor.items
          .filter((i) => !i.hidden && i.x >= minX && i.x <= maxX && i.y >= minY && i.y <= maxY)
          .map((i) => i.id);
        if (picked.length > 0) {
          setSelection({ kind: 'item', ids: picked });
        }
      }
    }
    dragRef.current = { kind: 'none' };
    setSnapGuides({});
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const before = screenToWorld(e.clientX, e.clientY);
    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    const nextZoom = clamp(cam.zoom * factor, 16, 260);
    const nextPanX = before.x - (sx - rect.width * 0.5) / nextZoom;
    const nextPanY = before.y - (sy - rect.height * 0.5) / nextZoom;
    setCam({ panX: nextPanX, panY: nextPanY, zoom: nextZoom });
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (!project || !floor) return;
    const catalogId = e.dataTransfer.getData('application/floorcraft-catalog');
    const customModelId = e.dataTransfer.getData('application/floorcraft-custom-model');
    const world = screenToWorld(e.clientX, e.clientY);
    const snapped = snapPoint(world, floor, {
      gridSize: project.environment.gridSize,
      snapToGrid: project.environment.snapToGrid,
      snapToObjects: false,
    });
    if (catalogId) addCatalogItem(catalogId, snapped.point.x, snapped.point.y);
    else if (customModelId) addCustomModelItem(customModelId, snapped.point.x, snapped.point.y);
  };

  const cursorClass =
    activeTool === 'pan'
      ? 'cursor-grab'
      : activeTool === 'wall' ||
          activeTool === 'curved-wall' ||
          activeTool === 'room' ||
          activeTool === 'ruler' ||
          activeTool === 'split-wall' ||
          pendingCatalogId ||
          pendingCustomModelId
        ? 'cursor-crosshair'
        : 'cursor-default';

  return (
    <div
      ref={containerRef}
      onDragOver={(e) => e.preventDefault()}
      onDrop={handleDrop}
      className="relative h-full w-full overflow-hidden select-none bg-[#f6f7f9]"
    >
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onWheel={handleWheel}
        onContextMenu={(e) => e.preventDefault()}
        className={`block h-full w-full ${cursorClass}`}
      />

      {/* Contextual Hint Banner */}
      {(pendingCatalogId || pendingCustomModelId || activeTool !== 'select') && (
        <div className="pointer-events-none absolute left-1/2 top-3 -translate-x-1/2 rounded-full border border-[#e2e5e9] bg-white/95 px-4 py-1.5 text-xs font-medium text-[#111315] shadow-sm backdrop-blur">
          {pendingCatalogId
            ? `Click on plan to place ${getCatalogItem(pendingCatalogId)?.name ?? 'item'} · Hold Shift for multiple · Esc to cancel`
            : pendingCustomModelId
              ? 'Click on plan to place custom 3D model · Esc to cancel'
              : activeTool === 'wall'
                ? 'Click to draw wall chain · Snaps to nodes & 15° angles · Right click or Esc to stop'
                : activeTool === 'curved-wall'
                  ? 'Click start and end to place curved wall · Drag green midpoint dot to adjust arc'
                  : activeTool === 'room'
                    ? `Click anywhere to stamp ${roomPreset} room`
                    : activeTool === 'split-wall'
                      ? 'Click on any wall to insert a movable corner vertex'
                      : activeTool === 'door' || activeTool === 'window' || activeTool === 'arch'
                        ? `Click any wall to snap a ${activeTool}`
                        : activeTool === 'stair'
                          ? 'Click on the floor plan to place a staircase'
                          : activeTool === 'ruler'
                            ? 'Click two points to measure exact distance'
                            : activeTool === 'comment'
                              ? 'Click anywhere on the floor plan to drop a pinned comment'
                              : activeTool === 'eyedropper'
                              ? eyedropperSample
                                ? `Painting "${eyedropperSample.sourceLabel}" · Click wall, floor or item · Alt+click to resample`
                                : 'Click any wall, floor, or item to sample its finish'
                              : 'Drag canvas to pan · Scroll to zoom'}
        </div>
      )}

      {/* Inline Spatial Comment Composer */}
      {pendingCommentPt && floor && (
        <div className="absolute left-1/2 top-14 z-30 w-80 -translate-x-1/2 rounded-2xl border border-[#d5dae0] bg-white p-3.5 shadow-lg">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (commentDraft.trim()) {
                const pin = addCommentPin(floor.id, pendingCommentPt.x, pendingCommentPt.y, commentDraft);
                if (!pin) return;
                collabManager.broadcastCommentUpsert(pin);
                notify('Dropped spatial comment pin', 'success');
              }
              setPendingCommentPt(null);
              setCommentDraft('');
              setActiveTool('select');
            }}
            className="space-y-2.5"
          >
            <div className="text-xs font-bold text-[#111315]">
              Pin comment at ({pendingCommentPt.x.toFixed(1)}m, {pendingCommentPt.y.toFixed(1)}m)
            </div>
            <input
              type="text"
              value={commentDraft}
              onChange={(e) => setCommentDraft(e.target.value)}
              placeholder="Leave feedback for your team..."
              autoFocus
              className="w-full rounded-lg border border-[#d5dae0] px-2.5 py-1.5 text-xs focus:border-[#20bd57] focus:outline-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingCommentPt(null)}
                className="rounded-lg px-2.5 py-1 text-xs font-medium text-[#5f6670] hover:bg-[#f1f3f5]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#20bd57] px-3 py-1 text-xs font-semibold text-white hover:bg-[#199f47]"
              >
                Post pin
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Bottom-Left Coordinate & Zoom HUD */}
      <div className="absolute bottom-3 left-3 flex items-center gap-2 rounded-xl border border-[#e2e5e9] bg-white/95 px-3 py-1.5 text-xs text-[#4b5563] shadow-sm backdrop-blur">
        <span className="fc-mono flex items-center gap-1.5">
          <Ruler size={14} className="text-[#20bd57]" />
          X {project ? formatLength(mouseWorld.x, project.units, true) : '0'} · Y{' '}
          {project ? formatLength(mouseWorld.y, project.units, true) : '0'}
        </span>
      </div>

      {/* Bottom-Right Zoom Controls */}
      <div className="absolute bottom-3 right-3 flex items-center gap-1 rounded-xl border border-[#e2e5e9] bg-white/95 p-1 shadow-sm backdrop-blur">
        <button
          type="button"
          onClick={() => setCam((c) => ({ ...c, zoom: clamp(c.zoom * 0.82, 16, 260) }))}
          className="fc-transition rounded-lg p-1.5 text-[#374151] hover:bg-[#f1f3f5]"
          title="Zoom out"
          aria-label="Zoom out"
        >
          <MagnifyingGlassMinus size={16} />
        </button>
        <span className="fc-mono min-w-12 text-center text-xs font-medium text-[#374151]">
          {Math.round((cam.zoom / 68) * 100)}%
        </span>
        <button
          type="button"
          onClick={() => setCam((c) => ({ ...c, zoom: clamp(c.zoom * 1.22, 16, 260) }))}
          className="fc-transition rounded-lg p-1.5 text-[#374151] hover:bg-[#f1f3f5]"
          title="Zoom in"
          aria-label="Zoom in"
        >
          <MagnifyingGlassPlus size={16} />
        </button>
        <button
          type="button"
          onClick={fitToPlan}
          className="fc-transition rounded-lg p-1.5 text-[#374151] hover:bg-[#f1f3f5]"
          title="Fit floor plan to screen"
          aria-label="Fit floor plan to screen"
        >
          <ArrowsInSimple size={16} />
        </button>
      </div>
    </div>
  );
};
