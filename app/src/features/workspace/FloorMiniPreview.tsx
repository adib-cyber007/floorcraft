import React from 'react';
import { getMaterialDef } from '../../catalog/materials';
import {
  computeFloorBounds,
  getNodeMap,
  getWallEndpoints,
  tessellateWallCenterline,
} from '../../core/geometry/planar';
import type { Project } from '../../core/schema/types';

interface Props {
  project: Project;
  className?: string;
}

export const FloorMiniPreview: React.FC<Props> = ({ project, className = '' }) => {
  const floor = project.floors[0];
  if (!floor || (floor.walls.length === 0 && floor.items.length === 0)) {
    return (
      <div
        className={`flex items-center justify-center bg-[#f8f9fa] text-xs text-[#6f7681] ${className}`}
      >
        <div className="flex flex-col items-center gap-1">
          <svg width="36" height="36" viewBox="0 0 36 36" fill="none" aria-hidden="true">
            <rect x="4" y="4" width="28" height="28" rx="4" stroke="#cbd2da" strokeWidth="1.5" strokeDasharray="3 3" />
            <line x1="18" y1="11" x2="18" y2="25" stroke="#9aa3ae" strokeWidth="1.5" />
            <line x1="11" y1="18" x2="25" y2="18" stroke="#9aa3ae" strokeWidth="1.5" />
          </svg>
          <span>Empty canvas</span>
        </div>
      </div>
    );
  }

  const bounds = computeFloorBounds(floor);
  const pad = 1.0;
  const minX = bounds.minX - pad;
  const minY = bounds.minY - pad;
  const width = Math.max(4, bounds.maxX - bounds.minX + pad * 2);
  const height = Math.max(4, bounds.maxY - bounds.minY + pad * 2);
  const nodeMap = getNodeMap(floor.nodes);

  return (
    <svg
      viewBox={`${minX} ${minY} ${width} ${height}`}
      className={`bg-[#f8f9fb] ${className}`}
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label={`Floor plan preview of ${project.name}`}
    >
      <defs>
        <pattern id={`grid-${project.id}`} width="1" height="1" patternUnits="userSpaceOnUse">
          <path d="M 1 0 L 0 0 0 1" fill="none" stroke="#e6eaef" strokeWidth="0.03" />
        </pattern>
      </defs>
      <rect x={minX} y={minY} width={width} height={height} fill={`url(#grid-${project.id})`} />

      {floor.rooms.map((room) => {
        const mat = getMaterialDef(room.floorMaterial.materialId);
        const pts = room.polygon.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(' ');
        return (
          <polygon
            key={room.id}
            points={pts}
            fill={room.floorMaterial.colorOverride || mat.color}
            fillOpacity={0.42}
            stroke="none"
          />
        );
      })}

      {floor.items.map((item) => (
        <g
          key={item.id}
          transform={`translate(${item.x}, ${item.y}) rotate(${(item.rotY * 180) / Math.PI})`}
        >
          <rect
            x={-item.width * 0.5}
            y={-item.depth * 0.5}
            width={item.width}
            height={item.depth}
            rx={0.06}
            fill={item.primaryColor || '#b9c0c8'}
            fillOpacity={0.78}
            stroke="#4c5560"
            strokeWidth={0.04}
          />
        </g>
      ))}

      {floor.walls.map((w) => {
        const ep = getWallEndpoints(w, nodeMap);
        if (!ep) return null;
        const pts = tessellateWallCenterline(ep.start, ep.end, w.curveOffset, 12);
        const d = pts
          .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(2)} ${p.y.toFixed(2)}`)
          .join(' ');
        return (
          <path
            key={w.id}
            d={d}
            fill="none"
            stroke="#1e2329"
            strokeWidth={Math.max(0.14, w.thickness)}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        );
      })}
    </svg>
  );
};
