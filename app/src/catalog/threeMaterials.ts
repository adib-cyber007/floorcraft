import * as THREE from 'three';
import type { CustomTexture } from '../core/schema/types';
import { getMaterialDef, type MaterialDef } from './materials';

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
