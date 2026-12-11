import { getCatalogItem } from '../catalog/registry';
import type { PlacedItem } from '../core/schema/types';

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, Math.abs(w) * 0.5, Math.abs(h) * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

/**
 * Draws crisp architectural 2D plan symbols in meter-space centered at (0,0).
 */
export function drawItemSymbol2D(
  ctx: CanvasRenderingContext2D,
  item: PlacedItem,
  isSelected: boolean
) {
  const def = getCatalogItem(item.catalogId);
  const arch = def?.archetype;
  const w = item.width;
  const d = item.depth;
  const hw = w * 0.5;
  const hd = d * 0.5;
  const fill = item.primaryColor || def?.primaryColor || '#cfd5dc';
  const accent = item.secondaryColor || def?.secondaryColor || '#4b5563';

  ctx.save();
  ctx.translate(item.x, item.y);
  ctx.rotate(item.rotY);

  ctx.lineWidth = isSelected ? 0.045 : 0.025;
  ctx.strokeStyle = isSelected ? '#16a34a' : '#2d333b';
  ctx.fillStyle = fill;

  switch (arch) {
    case 'sofa': {
      roundRect(ctx, -hw, -hd, w, d, 0.08);
      ctx.fill();
      ctx.stroke();
      // Backrest & arms
      ctx.fillStyle = accent;
      ctx.globalAlpha = 0.2;
      roundRect(ctx, -hw, -hd, w, d * 0.26, 0.05);
      ctx.fill();
      roundRect(ctx, -hw, -hd, w * 0.12, d, 0.04);
      ctx.fill();
      roundRect(ctx, hw - w * 0.12, -hd, w * 0.12, d, 0.04);
      ctx.fill();
      ctx.globalAlpha = 1;
      // Cushion seams
      ctx.beginPath();
      ctx.moveTo(-hw + w * 0.12, -hd + d * 0.26);
      ctx.lineTo(hw - w * 0.12, -hd + d * 0.26);
      ctx.moveTo(-w * 0.14, -hd + d * 0.26);
      ctx.lineTo(-w * 0.14, hd);
      ctx.moveTo(w * 0.14, -hd + d * 0.26);
      ctx.lineTo(w * 0.14, hd);
      ctx.stroke();
      break;
    }
    case 'sectional': {
      ctx.beginPath();
      ctx.moveTo(-hw, -hd);
      ctx.lineTo(hw, -hd);
      ctx.lineTo(hw, hd);
      ctx.lineTo(hw - w * 0.36, hd);
      ctx.lineTo(hw - w * 0.36, -hd + d * 0.5);
      ctx.lineTo(-hw, -hd + d * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Backrest lines
      ctx.beginPath();
      ctx.moveTo(-hw + 0.08, -hd + 0.18);
      ctx.lineTo(hw - 0.18, -hd + 0.18);
      ctx.lineTo(hw - 0.18, hd - 0.08);
      ctx.stroke();
      break;
    }
    case 'armchair':
    case 'office-chair':
    case 'chair': {
      roundRect(ctx, -hw, -hd, w, d, 0.09);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-hw + w * 0.15, -hd + d * 0.26);
      ctx.lineTo(hw - w * 0.15, -hd + d * 0.26);
      ctx.stroke();
      break;
    }
    case 'ottoman':
    case 'bar-stool':
    case 'pendant':
    case 'chandelier':
    case 'floor-lamp':
    case 'table-lamp': {
      ctx.beginPath();
      ctx.ellipse(0, 0, hw, hd, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (def?.emitsLight) {
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(0, 0, Math.min(hw, hd) * 0.42, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'bed': {
      roundRect(ctx, -hw, -hd, w, d, 0.06);
      ctx.fill();
      ctx.stroke();
      // Headboard
      ctx.fillStyle = accent;
      ctx.fillRect(-hw, -hd, w, d * 0.09);
      // Folded duvet line
      ctx.strokeStyle = '#6b7280';
      ctx.beginPath();
      ctx.moveTo(-hw, -hd + d * 0.36);
      ctx.lineTo(hw, -hd + d * 0.36);
      ctx.stroke();
      // Pillows
      ctx.fillStyle = '#ffffff';
      const pCount = w > 1.3 ? 2 : 1;
      const pw = (w - 0.24) / pCount - 0.06;
      for (let i = 0; i < pCount; i++) {
        const px = -hw + 0.12 + i * (pw + 0.06);
        roundRect(ctx, px, -hd + d * 0.12, pw, d * 0.19, 0.06);
        ctx.fill();
        ctx.stroke();
      }
      break;
    }
    case 'stove': {
      roundRect(ctx, -hw, -hd, w, d, 0.03);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#9ca3af';
      const r = Math.min(w, d) * 0.16;
      for (const sx of [-0.24, 0.24]) {
        for (const sy of [-0.22, 0.22]) {
          ctx.beginPath();
          ctx.arc(w * sx, d * sy, r, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      break;
    }
    case 'sink-counter':
    case 'vanity': {
      roundRect(ctx, -hw, -hd, w, d, 0.03);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#e5eef5';
      const basins = w > 1.15 && arch === 'vanity' ? [-0.26, 0.26] : [0];
      for (const bx of basins) {
        roundRect(ctx, w * bx - w * 0.19, -hd + d * 0.16, w * 0.38, d * 0.65, 0.05);
        ctx.fill();
        ctx.stroke();
      }
      break;
    }
    case 'bathtub': {
      roundRect(ctx, -hw, -hd, w, d, 0.1);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#e0f2fe';
      roundRect(ctx, -hw + 0.1, -hd + 0.09, w - 0.2, d - 0.18, 0.24);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'shower': {
      ctx.fillRect(-hw, -hd, w, d);
      ctx.strokeRect(-hw, -hd, w, d);
      ctx.beginPath();
      ctx.moveTo(-hw, -hd);
      ctx.lineTo(hw, hd);
      ctx.moveTo(hw, -hd);
      ctx.lineTo(-hw, hd);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 0.06, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case 'toilet': {
      roundRect(ctx, -hw, -hd, w, d * 0.32, 0.04);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(0, d * 0.14, hw * 0.85, d * 0.35, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'plant':
    case 'tree': {
      ctx.fillStyle = fill;
      ctx.globalAlpha = 0.85;
      const rad = Math.min(hw, hd);
      ctx.beginPath();
      ctx.arc(0, 0, rad, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.globalAlpha = 1;
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * rad * 0.78, Math.sin(a) * rad * 0.78);
        ctx.stroke();
      }
      break;
    }
    case 'rug': {
      ctx.globalAlpha = 0.6;
      roundRect(ctx, -hw, -hd, w, d, 0.04);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.setLineDash([0.08, 0.06]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeRect(-hw + 0.08, -hd + 0.08, Math.max(0.1, w - 0.16), Math.max(0.1, d - 0.16));
      break;
    }
    case 'pool': {
      roundRect(ctx, -hw, -hd, w, d, 0.12);
      ctx.fillStyle = accent;
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = fill;
      roundRect(ctx, -hw + 0.22, -hd + 0.22, w - 0.44, d - 0.44, 0.08);
      ctx.fill();
      ctx.stroke();
      break;
    }
    default: {
      roundRect(ctx, -hw, -hd, w, d, 0.04);
      ctx.fill();
      ctx.stroke();
      // Subtle front orientation notch
      ctx.beginPath();
      ctx.moveTo(-w * 0.18, hd - 0.04);
      ctx.lineTo(w * 0.18, hd - 0.04);
      ctx.stroke();
      break;
    }
  }

  // Group / lock indicator
  if (item.locked) {
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(hw - 0.08, -hd + 0.08, 0.06, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}
