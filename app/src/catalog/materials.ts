import * as THREE from 'three';
import type { CustomTexture } from '../core/schema/types';

export type MaterialCategory = 'wood' | 'tile' | 'stone' | 'paint' | 'wallpaper' | 'fabric' | 'metal' | 'outdoor';

export interface MaterialDef {
  id: string;
  name: string;
  category: MaterialCategory;
  color: string;
  accentColor?: string;
  roughness: number;
  metalness: number;
  pattern:
    | 'solid'
    | 'wood-plank'
    | 'herringbone'
    | 'tile-grid'
    | 'subway-tile'
    | 'hex-tile'
    | 'brick'
    | 'marble'
    | 'concrete'
    | 'stripe'
    | 'woven'
    | 'grass'
    | 'water'
    | 'deck';
  repeat: number; // tiles per meter
  pricePerSqm: number;
}

export const BUILTIN_MATERIALS: MaterialDef[] = [
  // Paint & Plaster
  { id: 'paint-white', name: 'Warm White Plaster', category: 'paint', color: '#f7f6f2', roughness: 0.9, metalness: 0.0, pattern: 'solid', repeat: 1, pricePerSqm: 14 },
  { id: 'paint-chalk', name: 'Gallery Chalk', category: 'paint', color: '#eceae4', roughness: 0.92, metalness: 0.0, pattern: 'solid', repeat: 1, pricePerSqm: 14 },
  { id: 'paint-sand', name: 'Warm Sand', category: 'paint', color: '#dfd3c3', roughness: 0.9, metalness: 0.0, pattern: 'solid', repeat: 1, pricePerSqm: 16 },
  { id: 'paint-sage', name: 'Muted Sage', category: 'paint', color: '#b7c6b5', roughness: 0.88, metalness: 0.0, pattern: 'solid', repeat: 1, pricePerSqm: 18 },
  { id: 'paint-slate', name: 'Architectural Slate', category: 'paint', color: '#4c5664', roughness: 0.85, metalness: 0.0, pattern: 'solid', repeat: 1, pricePerSqm: 18 },
  { id: 'paint-charcoal', name: 'Matte Charcoal', category: 'paint', color: '#2b2f36', roughness: 0.84, metalness: 0.0, pattern: 'solid', repeat: 1, pricePerSqm: 20 },
  { id: 'paint-terracotta', name: 'Clay Terracotta', category: 'paint', color: '#c47b60', roughness: 0.88, metalness: 0.0, pattern: 'solid', repeat: 1, pricePerSqm: 19 },
  { id: 'paint-navy', name: 'Deep Navy', category: 'paint', color: '#263a52', roughness: 0.84, metalness: 0.0, pattern: 'solid', repeat: 1, pricePerSqm: 20 },

  // Wood Flooring & Paneling
  { id: 'wood-oak', name: 'Natural White Oak', category: 'wood', color: '#c9a678', accentColor: '#ae8756', roughness: 0.58, metalness: 0.02, pattern: 'wood-plank', repeat: 0.85, pricePerSqm: 68 },
  { id: 'wood-herringbone', name: 'Oak Herringbone', category: 'wood', color: '#c49b66', accentColor: '#9e7544', roughness: 0.52, metalness: 0.03, pattern: 'herringbone', repeat: 1.0, pricePerSqm: 94 },
  { id: 'wood-walnut', name: 'Smoked Walnut', category: 'wood', color: '#6b4a33', accentColor: '#4c3221', roughness: 0.5, metalness: 0.03, pattern: 'wood-plank', repeat: 0.85, pricePerSqm: 86 },
  { id: 'wood-ash', name: 'Nordic Pale Ash', category: 'wood', color: '#dfd3bf', accentColor: '#c7b8a0', roughness: 0.62, metalness: 0.01, pattern: 'wood-plank', repeat: 0.85, pricePerSqm: 72 },
  { id: 'wood-slat', name: 'Fluted Timber Slats', category: 'wood', color: '#a5794d', accentColor: '#5c3f23', roughness: 0.65, metalness: 0.02, pattern: 'stripe', repeat: 2.2, pricePerSqm: 112 },

  // Tile & Stone
  { id: 'tile-porcelain', name: 'Matte Porcelain Tile', category: 'tile', color: '#e6e4df', accentColor: '#cac7bf', roughness: 0.42, metalness: 0.04, pattern: 'tile-grid', repeat: 1.6, pricePerSqm: 56 },
  { id: 'tile-subway', name: 'White Subway Tile', category: 'tile', color: '#f6f7f8', accentColor: '#cfd5dc', roughness: 0.25, metalness: 0.05, pattern: 'subway-tile', repeat: 2.4, pricePerSqm: 52 },
  { id: 'tile-hex-slate', name: 'Hexagon Slate Tile', category: 'tile', color: '#586068', accentColor: '#3f464d', roughness: 0.55, metalness: 0.05, pattern: 'hex-tile', repeat: 2.0, pricePerSqm: 74 },
  { id: 'stone-marble', name: 'Carrara Marble', category: 'stone', color: '#f1f0ec', accentColor: '#b9bec4', roughness: 0.22, metalness: 0.05, pattern: 'marble', repeat: 0.7, pricePerSqm: 145 },
  { id: 'stone-concrete', name: 'Polished Concrete', category: 'stone', color: '#a9adb2', accentColor: '#8d9298', roughness: 0.68, metalness: 0.04, pattern: 'concrete', repeat: 0.8, pricePerSqm: 62 },
  { id: 'stone-brick', name: 'Loft Red Brick', category: 'stone', color: '#9c5240', accentColor: '#d3cbc2', roughness: 0.88, metalness: 0.0, pattern: 'brick', repeat: 1.4, pricePerSqm: 82 },
  { id: 'stone-white-brick', name: 'Painted White Brick', category: 'stone', color: '#ecebe6', accentColor: '#d2d0c9', roughness: 0.86, metalness: 0.0, pattern: 'brick', repeat: 1.4, pricePerSqm: 78 },
  { id: 'stone-terrazzo', name: 'Warm Terrazzo', category: 'stone', color: '#e9e4da', accentColor: '#9e8873', roughness: 0.38, metalness: 0.04, pattern: 'concrete', repeat: 1.2, pricePerSqm: 96 },

  // Wallpaper & Textiles
  { id: 'wallpaper-linen', name: 'Linen Stripe Wallpaper', category: 'wallpaper', color: '#ece7dc', accentColor: '#d8d0c0', roughness: 0.9, metalness: 0.0, pattern: 'stripe', repeat: 1.5, pricePerSqm: 38 },
  { id: 'wallpaper-botanical', name: 'Sage Panel Wallpaper', category: 'wallpaper', color: '#c4d2c0', accentColor: '#9fb49c', roughness: 0.88, metalness: 0.0, pattern: 'stripe', repeat: 1.2, pricePerSqm: 44 },
  { id: 'fabric-boucle', name: 'Ivory Boucle', category: 'fabric', color: '#ece7dd', accentColor: '#d7d0c2', roughness: 0.96, metalness: 0.0, pattern: 'woven', repeat: 3.0, pricePerSqm: 54 },
  { id: 'fabric-linen-grey', name: 'Dove Linen', category: 'fabric', color: '#b5b8bc', accentColor: '#9da1a6', roughness: 0.94, metalness: 0.0, pattern: 'woven', repeat: 3.0, pricePerSqm: 48 },
  { id: 'fabric-velvet-emerald', name: 'Forest Velvet', category: 'fabric', color: '#2b5e49', accentColor: '#1f4737', roughness: 0.86, metalness: 0.04, pattern: 'woven', repeat: 3.5, pricePerSqm: 68 },
  { id: 'fabric-cognac', name: 'Cognac Leather', category: 'fabric', color: '#9c5a32', accentColor: '#7a4323', roughness: 0.46, metalness: 0.06, pattern: 'concrete', repeat: 2.0, pricePerSqm: 92 },

  // Metal & Roof / Outdoor
  { id: 'metal-brushed', name: 'Brushed Steel', category: 'metal', color: '#b8bec6', accentColor: '#949ba4', roughness: 0.3, metalness: 0.82, pattern: 'solid', repeat: 1, pricePerSqm: 110 },
  { id: 'metal-brass', name: 'Satin Brass', category: 'metal', color: '#c8a556', accentColor: '#a88437', roughness: 0.28, metalness: 0.85, pattern: 'solid', repeat: 1, pricePerSqm: 135 },
  { id: 'outdoor-deck', name: 'Cedar Decking', category: 'outdoor', color: '#9d6b43', accentColor: '#6d4728', roughness: 0.78, metalness: 0.0, pattern: 'deck', repeat: 1.1, pricePerSqm: 74 },
  { id: 'outdoor-grass', name: 'Garden Lawn', category: 'outdoor', color: '#6b9a54', accentColor: '#568042', roughness: 0.95, metalness: 0.0, pattern: 'grass', repeat: 1.5, pricePerSqm: 24 },
  { id: 'outdoor-roof-slate', name: 'Charcoal Roof Shingle', category: 'outdoor', color: '#3b414a', accentColor: '#292e35', roughness: 0.82, metalness: 0.06, pattern: 'subway-tile', repeat: 1.8, pricePerSqm: 64 },
  { id: 'outdoor-water', name: 'Pool Water', category: 'outdoor', color: '#45b8d6', accentColor: '#72d4ec', roughness: 0.12, metalness: 0.08, pattern: 'water', repeat: 1.0, pricePerSqm: 40 },
];

export const MATERIAL_MAP = new Map<string, MaterialDef>(BUILTIN_MATERIALS.map((m) => [m.id, m]));

export function getMaterialDef(id: string): MaterialDef {
  return MATERIAL_MAP.get(id) ?? BUILTIN_MATERIALS[0];
}

const textureCache = new Map<string, THREE.Texture>();
const threeMatCache = new Map<string, THREE.MeshStandardMaterial>();

function drawProceduralCanvas(def: MaterialDef, tint?: string): HTMLCanvasElement {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const base = tint || def.color;
  const accent = def.accentColor || '#00000022';

  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);

  switch (def.pattern) {
    case 'wood-plank': {
      const planks = 4;
      const ph = size / planks;
      for (let i = 0; i < planks; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.05)';
        ctx.fillRect(0, i * ph, size, ph);
        // Subtle grain lines
        ctx.strokeStyle = accent;
        ctx.globalAlpha = 0.22;
        ctx.lineWidth = 1;
        for (let g = 0; g < 6; g++) {
          const gy = i * ph + ((g + 0.5) * ph) / 6;
          ctx.beginPath();
          ctx.moveTo(0, gy);
          ctx.bezierCurveTo(size * 0.33, gy + (g % 2 ? 2 : -2), size * 0.66, gy - (g % 2 ? 2 : -2), size, gy);
          ctx.stroke();
        }
        ctx.globalAlpha = 0.45;
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(0, i * ph);
        ctx.lineTo(size, i * ph);
        ctx.stroke();
        const seamX = ((i * 97 + 43) % size);
        ctx.beginPath();
        ctx.moveTo(seamX, i * ph);
        ctx.lineTo(seamX, (i + 1) * ph);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      break;
    }
    case 'herringbone': {
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.5;
      const step = 32;
      for (let y = -size; y < size * 2; y += step) {
        for (let x = -size; x < size * 2; x += step * 2) {
          ctx.fillStyle = (Math.floor((x + y) / step) % 2 === 0) ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)';
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + step, y + step);
          ctx.lineTo(x + step, y + step * 2);
          ctx.lineTo(x, y + step);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
      }
      break;
    }
    case 'tile-grid': {
      const cells = 2;
      const cs = size / cells;
      ctx.strokeStyle = accent;
      ctx.lineWidth = 4;
      for (let i = 0; i <= cells; i++) {
        ctx.beginPath();
        ctx.moveTo(i * cs, 0);
        ctx.lineTo(i * cs, size);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i * cs);
        ctx.lineTo(size, i * cs);
        ctx.stroke();
      }
      break;
    }
    case 'subway-tile':
    case 'brick': {
      const rows = def.pattern === 'brick' ? 8 : 6;
      const cols = 4;
      const rh = size / rows;
      const cw = size / cols;
      ctx.strokeStyle = accent;
      ctx.lineWidth = def.pattern === 'brick' ? 3 : 2;
      for (let r = 0; r < rows; r++) {
        const offset = (r % 2) * (cw * 0.5);
        for (let c = -1; c <= cols; c++) {
          const shade = ((r * 7 + c * 13) % 5) * 0.02;
          ctx.fillStyle = shade > 0.04 ? `rgba(0,0,0,${shade})` : `rgba(255,255,255,${shade})`;
          ctx.fillRect(c * cw + offset, r * rh, cw, rh);
          ctx.strokeRect(c * cw + offset, r * rh, cw, rh);
        }
      }
      break;
    }
    case 'hex-tile': {
      const rad = 22;
      const dx = rad * 1.5;
      const dy = rad * Math.sqrt(3);
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2;
      for (let row = -1; row < size / dy + 2; row++) {
        for (let col = -1; col < size / dx + 2; col++) {
          const cx = col * dx;
          const cy = row * dy + (col % 2 ? dy * 0.5 : 0);
          ctx.beginPath();
          for (let k = 0; k < 6; k++) {
            const a = (k * Math.PI) / 3;
            const px = cx + rad * Math.cos(a);
            const py = cy + rad * Math.sin(a);
            if (k === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.stroke();
        }
      }
      break;
    }
    case 'marble': {
      ctx.strokeStyle = accent;
      ctx.globalAlpha = 0.32;
      for (let i = 0; i < 8; i++) {
        ctx.lineWidth = 1 + (i % 3);
        ctx.beginPath();
        ctx.moveTo(0, (i * 37) % size);
        ctx.bezierCurveTo(size * 0.3, (i * 61 + 40) % size, size * 0.7, (i * 29 + 90) % size, size, (i * 47) % size);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      break;
    }
    case 'concrete':
    case 'grass': {
      for (let i = 0; i < 600; i++) {
        const x = (i * 73) % size;
        const y = (i * 137 + Math.floor(i / 5) * 19) % size;
        ctx.fillStyle = i % 2 === 0 ? accent : 'rgba(255,255,255,0.12)';
        ctx.globalAlpha = def.pattern === 'grass' ? 0.28 : 0.16;
        ctx.fillRect(x, y, def.pattern === 'grass' ? 2 : 3, def.pattern === 'grass' ? 5 : 3);
      }
      ctx.globalAlpha = 1;
      break;
    }
    case 'stripe':
    case 'deck': {
      const stripes = def.pattern === 'deck' ? 6 : 8;
      const sw = size / stripes;
      for (let i = 0; i < stripes; i++) {
        if (i % 2 === 0) {
          ctx.fillStyle = accent;
          ctx.globalAlpha = def.pattern === 'deck' ? 0.18 : 0.25;
          ctx.fillRect(i * sw, 0, sw * 0.4, size);
        }
        if (def.pattern === 'deck') {
          ctx.fillStyle = '#24180d';
          ctx.globalAlpha = 0.55;
          ctx.fillRect(i * sw, 0, 2, size);
        }
      }
      ctx.globalAlpha = 1;
      break;
    }
    case 'woven': {
      ctx.strokeStyle = accent;
      ctx.globalAlpha = 0.22;
      ctx.lineWidth = 1;
      for (let i = 0; i < size; i += 8) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, size);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i);
        ctx.lineTo(size, i);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      break;
    }
    case 'water': {
      ctx.strokeStyle = accent;
      ctx.globalAlpha = 0.45;
      ctx.lineWidth = 2;
      for (let y = 16; y < size; y += 32) {
        ctx.beginPath();
        for (let x = 0; x <= size; x += 16) {
          const wy = y + Math.sin((x / size) * Math.PI * 4 + y) * 5;
          if (x === 0) ctx.moveTo(x, wy);
          else ctx.lineTo(x, wy);
        }
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      break;
    }
    default:
      break;
  }
  return canvas;
}

export function getThreeMaterial(
  materialId: string,
  colorOverride?: string,
  scale = 1,
  customTextures: CustomTexture[] = []
): THREE.MeshStandardMaterial {
  const custom = customTextures.find((t) => t.id === materialId);
  const key = `${materialId}|${colorOverride ?? ''}|${scale.toFixed(2)}|${custom?.dataUrl.length ?? 0}`;
  const existing = threeMatCache.get(key);
  if (existing) return existing;

  if (custom) {
    const tex = new THREE.TextureLoader().load(custom.dataUrl);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.repeat.set(custom.repeatX * scale, custom.repeatY * scale);
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      color: colorOverride ? new THREE.Color(colorOverride) : new THREE.Color('#ffffff'),
      roughness: custom.roughness,
      metalness: custom.metalness,
    });
    threeMatCache.set(key, mat);
    return mat;
  }

  const def = getMaterialDef(materialId);
  const isBrowser = typeof document !== 'undefined';

  if (def.pattern === 'solid' || !isBrowser) {
    const mat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(colorOverride || def.color),
      roughness: def.roughness,
      metalness: def.metalness,
    });
    threeMatCache.set(key, mat);
    return mat;
  }

  const texKey = `${def.id}|${colorOverride ?? ''}|${scale.toFixed(2)}`;
  let tex = textureCache.get(texKey);
  if (!tex) {
    const canvas = drawProceduralCanvas(def, colorOverride);
    tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    tex.repeat.set(def.repeat * scale, def.repeat * scale);
    textureCache.set(texKey, tex);
  }

  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    roughness: def.roughness,
    metalness: def.metalness,
  });
  threeMatCache.set(key, mat);
  return mat;
}
