import { jsPDF } from 'jspdf';
import { getMaterialDef } from '../../catalog/materials';
import {
  computeFloorBounds,
  evaluateWallPoint,
  evaluateWallTangent,
  getNodeMap,
  getWallEndpoints,
  tessellateWallCenterline,
  wallArcLength,
} from '../geometry/planar';
import { formatArea, formatLength } from '../geometry/units';
import type { Floor, Project } from '../schema/types';

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildFloorPlanSvg(project: Project, floor: Floor): string {
  const b = computeFloorBounds(floor);
  const pad = 1.6;
  const planW = Math.max(6, b.maxX - b.minX + pad * 2);
  const planH = Math.max(5, b.maxY - b.minY + pad * 2);
  const scale = 80; // px per meter
  const svgW = Math.round(planW * scale);
  const svgH = Math.round(planH * scale) + 96; // extra room for architectural title block

  const tx = (x: number) => ((x - (b.minX - pad)) * scale).toFixed(1);
  const ty = (y: number) => ((y - (b.minY - pad)) * scale).toFixed(1);
  const nodeMap = getNodeMap(floor.nodes);
  const totalArea = floor.rooms.reduce((a, r) => a + r.area, 0);

  const lines: string[] = [];
  lines.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${svgW}" height="${svgH}" viewBox="0 0 ${svgW} ${svgH}">`
  );
  lines.push(`<rect width="${svgW}" height="${svgH}" fill="#ffffff"/>`);

  // Subtle architectural grid
  lines.push(`<g stroke="#edf0f4" stroke-width="1">`);
  for (let gx = Math.floor(b.minX - pad); gx <= Math.ceil(b.maxX + pad); gx++) {
    const x = tx(gx);
    lines.push(`<line x1="${x}" y1="0" x2="${x}" y2="${svgH - 96}"/>`);
  }
  for (let gy = Math.floor(b.minY - pad); gy <= Math.ceil(b.maxY + pad); gy++) {
    const y = ty(gy);
    lines.push(`<line x1="0" y1="${y}" x2="${svgW}" y2="${y}"/>`);
  }
  lines.push(`</g>`);

  // Rooms
  lines.push(`<g id="rooms">`);
  for (const r of floor.rooms) {
    const mat = getMaterialDef(r.floorMaterial.materialId);
    const pts = r.polygon.map((p) => `${tx(p.x)},${ty(p.y)}`).join(' ');
    lines.push(
      `<polygon points="${pts}" fill="${r.floorMaterial.colorOverride || mat.color}" fill-opacity="0.35" stroke="none"/>`
    );
  }
  lines.push(`</g>`);

  // Furniture
  lines.push(`<g id="furniture">`);
  for (const it of floor.items) {
    if (it.hidden) continue;
    const cx = tx(it.x);
    const cy = ty(it.y);
    const w = (it.width * scale).toFixed(1);
    const d = (it.depth * scale).toFixed(1);
    const deg = ((it.rotY * 180) / Math.PI).toFixed(1);
    lines.push(
      `<g transform="translate(${cx},${cy}) rotate(${deg})"><rect x="${(-it.width * scale * 0.5).toFixed(1)}" y="${(-it.depth * scale * 0.5).toFixed(1)}" width="${w}" height="${d}" rx="4" fill="${it.primaryColor || '#d4d8de'}" fill-opacity="0.7" stroke="#374151" stroke-width="1.5"/></g>`
    );
  }
  lines.push(`</g>`);

  // Walls & Openings
  lines.push(`<g id="walls" stroke-linecap="round" stroke-linejoin="round">`);
  for (const w of floor.walls) {
    if (w.hidden) continue;
    const ep = getWallEndpoints(w, nodeMap);
    if (!ep) continue;
    const pts = tessellateWallCenterline(ep.start, ep.end, w.curveOffset, 16);
    const dPath = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${tx(p.x)} ${ty(p.y)}`).join(' ');
    lines.push(
      `<path d="${dPath}" fill="none" stroke="#111315" stroke-width="${(w.thickness * scale).toFixed(1)}"/>`
    );
    lines.push(
      `<path d="${dPath}" fill="none" stroke="#e5e8ec" stroke-width="${Math.max(2, (w.thickness - 0.05) * scale).toFixed(1)}"/>`
    );

    // Openings
    for (const op of w.openings) {
      const c = evaluateWallPoint(ep.start, ep.end, w.curveOffset, op.t);
      const tan = evaluateWallTangent(ep.start, ep.end, w.curveOffset, op.t);
      const deg = ((Math.atan2(tan.y, tan.x) * 180) / Math.PI).toFixed(1);
      const ow = (op.width * scale).toFixed(1);
      const oh = (w.thickness * scale * 1.1).toFixed(1);
      lines.push(
        `<g transform="translate(${tx(c.x)},${ty(c.y)}) rotate(${deg})"><rect x="${(-op.width * scale * 0.5).toFixed(1)}" y="${(-w.thickness * scale * 0.55).toFixed(1)}" width="${ow}" height="${oh}" fill="#ffffff" stroke="${op.kind.includes('window') ? '#2563eb' : '#92400e'}" stroke-width="1.5"/></g>`
      );
    }

    // Wall length label
    const len = wallArcLength(ep.start, ep.end, w.curveOffset);
    const mid = evaluateWallPoint(ep.start, ep.end, w.curveOffset, 0.5);
    const tan = evaluateWallTangent(ep.start, ep.end, w.curveOffset, 0.5);
    const lx = tx(mid.x - tan.y * 0.3);
    const ly = ty(mid.y + tan.x * 0.3);
    lines.push(
      `<text x="${lx}" y="${ly}" font-family="monospace" font-size="11" fill="#374151" text-anchor="middle">${escapeXml(formatLength(len, project.units, true))}</text>`
    );
  }
  lines.push(`</g>`);

  // Room labels
  lines.push(`<g id="labels" text-anchor="middle" font-family="sans-serif">`);
  for (const r of floor.rooms) {
    lines.push(
      `<text x="${tx(r.centroid.x)}" y="${(Number(ty(r.centroid.y)) - 4).toFixed(1)}" font-size="13" font-weight="600" fill="#111315">${escapeXml(r.name)}</text>`
    );
    lines.push(
      `<text x="${tx(r.centroid.x)}" y="${(Number(ty(r.centroid.y)) + 12).toFixed(1)}" font-family="monospace" font-size="11" fill="#5f6670">${escapeXml(formatArea(r.area, project.units))}</text>`
    );
  }
  lines.push(`</g>`);

  // Architectural Title Block
  const tbY = svgH - 96;
  lines.push(
    `<rect x="0" y="${tbY}" width="${svgW}" height="96" fill="#f8f9fb" stroke="#d5dae0" stroke-width="1"/>`
  );
  lines.push(
    `<text x="24" y="${tbY + 34}" font-family="sans-serif" font-size="18" font-weight="700" fill="#111315">${escapeXml(project.name)} — ${escapeXml(floor.name)}</text>`
  );
  lines.push(
    `<text x="24" y="${tbY + 58}" font-family="monospace" font-size="12" fill="#4b5563">Total Area: ${escapeXml(formatArea(totalArea, project.units))} · Rooms: ${floor.rooms.length} · Items: ${floor.items.length} · Date: ${new Date().toISOString().slice(0, 10)}</text>`
  );
  lines.push(
    `<text x="24" y="${tbY + 78}" font-family="sans-serif" font-size="11" fill="#6b7280">Generated by FloorCraft Studio</text>`
  );

  // 2m scale bar on right side of title block
  const barX = Math.max(360, svgW - 210);
  const barW = 2 * scale;
  lines.push(
    `<rect x="${barX}" y="${tbY + 36}" width="${barW}" height="8" fill="#111315"/>`
  );
  lines.push(
    `<rect x="${barX + barW * 0.5}" y="${tbY + 36}" width="${barW * 0.5}" height="8" fill="#ffffff" stroke="#111315" stroke-width="1"/>`
  );
  lines.push(
    `<text x="${barX + barW * 0.5}" y="${tbY + 62}" font-family="monospace" font-size="11" fill="#111315" text-anchor="middle">${escapeXml(formatLength(2, project.units, true))} Scale</text>`
  );

  lines.push(`</svg>`);
  return lines.join('\n');
}

export function exportFloorPlanPdf(
  project: Project,
  floor: Floor,
  snapshot3D?: string
): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 14;
  const drawW = pageW - margin * 2;
  const drawH = pageH - margin * 2 - 26;

  // Frame
  doc.setDrawColor(210, 215, 222);
  doc.setLineWidth(0.4);
  doc.rect(margin, margin, drawW, drawH + 26);

  // Fit bounds
  const b = computeFloorBounds(floor);
  const pad = 1.2;
  const worldW = Math.max(4, b.maxX - b.minX + pad * 2);
  const worldH = Math.max(4, b.maxY - b.minY + pad * 2);
  const scale = Math.min((drawW - 14) / worldW, (drawH - 14) / worldH);
  const cxW = (b.minX + b.maxX) * 0.5;
  const cyW = (b.minY + b.maxY) * 0.5;
  const cxP = margin + drawW * 0.5;
  const cyP = margin + drawH * 0.5;

  const px = (x: number) => cxP + (x - cxW) * scale;
  const py = (y: number) => cyP + (y - cyW) * scale;
  const nodeMap = getNodeMap(floor.nodes);

  // Draw Rooms (soft fill + centered labels)
  for (const r of floor.rooms) {
    if (r.polygon.length < 3) continue;
    doc.setFillColor(242, 245, 248);
    const first = r.polygon[0];
    const deltas: number[][] = [];
    for (let i = 1; i < r.polygon.length; i++) {
      deltas.push([px(r.polygon[i].x) - px(r.polygon[i - 1].x), py(r.polygon[i].y) - py(r.polygon[i - 1].y)]);
    }
    doc.lines(deltas, px(first.x), py(first.y), [1, 1], 'F', true);
  }

  // Draw Furniture
  doc.setDrawColor(95, 102, 112);
  doc.setFillColor(225, 229, 234);
  doc.setLineWidth(0.25);
  for (const it of floor.items) {
    if (it.hidden) continue;
    const x = px(it.x - it.width * 0.5);
    const y = py(it.y - it.depth * 0.5);
    doc.rect(x, y, it.width * scale, it.depth * scale, 'FD');
  }

  // Draw Walls
  doc.setDrawColor(17, 19, 21);
  for (const w of floor.walls) {
    if (w.hidden) continue;
    const ep = getWallEndpoints(w, nodeMap);
    if (!ep) continue;
    doc.setLineWidth(Math.max(0.7, w.thickness * scale));
    const pts = tessellateWallCenterline(ep.start, ep.end, w.curveOffset, 14);
    for (let i = 1; i < pts.length; i++) {
      doc.line(px(pts[i - 1].x), py(pts[i - 1].y), px(pts[i].x), py(pts[i].y));
    }

    // Wall dimension
    const len = wallArcLength(ep.start, ep.end, w.curveOffset);
    const mid = evaluateWallPoint(ep.start, ep.end, w.curveOffset, 0.5);
    const tan = evaluateWallTangent(ep.start, ep.end, w.curveOffset, 0.5);
    doc.setFontSize(7);
    doc.setTextColor(75, 85, 99);
    doc.text(
      formatLength(len, project.units, true),
      px(mid.x - tan.y * 0.35),
      py(mid.y + tan.x * 0.35),
      { align: 'center' }
    );
  }

  // Room labels
  for (const r of floor.rooms) {
    doc.setFontSize(9);
    doc.setTextColor(17, 19, 21);
    doc.text(r.name, px(r.centroid.x), py(r.centroid.y) - 1, { align: 'center' });
    doc.setFontSize(7.5);
    doc.setTextColor(95, 102, 112);
    doc.text(formatArea(r.area, project.units), px(r.centroid.x), py(r.centroid.y) + 3, {
      align: 'center',
    });
  }

  // Title Block
  const tbY = margin + drawH;
  doc.setFillColor(248, 249, 251);
  doc.setDrawColor(210, 215, 222);
  doc.setLineWidth(0.35);
  doc.rect(margin, tbY, drawW, 26, 'FD');

  const totalArea = floor.rooms.reduce((a, r) => a + r.area, 0);
  doc.setFontSize(13);
  doc.setTextColor(17, 19, 21);
  doc.text(`${project.name} — ${floor.name}`, margin + 6, tbY + 10);

  doc.setFontSize(8.5);
  doc.setTextColor(75, 85, 99);
  doc.text(
    `Total Area: ${formatArea(totalArea, project.units)}   |   Rooms: ${floor.rooms.length}   |   Objects: ${floor.items.length}   |   FloorCraft Studio (${new Date().toISOString().slice(0, 10)})`,
    margin + 6,
    tbY + 18
  );

  // Scale bar (2m)
  const barLenMm = 2 * scale;
  const barX = margin + drawW - barLenMm - 10;
  doc.setFillColor(17, 19, 21);
  doc.rect(barX, tbY + 10, barLenMm, 2.2, 'F');
  doc.setFontSize(7.5);
  doc.text(formatLength(2, project.units, true), barX + barLenMm * 0.5, tbY + 17, {
    align: 'center',
  });

  // Optional Page 2 with 3D Render Snapshot
  if (snapshot3D) {
    doc.addPage('a4', 'landscape');
    doc.setFontSize(13);
    doc.setTextColor(17, 19, 21);
    doc.text(`${project.name} — 3D Visualization`, margin, margin + 6);
    doc.addImage(snapshot3D, 'PNG', margin, margin + 12, drawW, drawW * 0.5625);
  }

  doc.save(`${project.name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_${floor.name.toLowerCase().replace(/\s+/g, '_')}.pdf`);
}
