import type { Vec2 } from '../schema/types';

export interface VectorizedWallSegment {
  start: Vec2;
  end: Vec2;
  thickness: number; // meters
}

export interface VectorizeOptions {
  luminanceThreshold: number; // 0..255 (pixels darker than this count as wall ink)
  targetWidthMeters: number; // real-world width of detected blueprint span
  minWallLengthMeters?: number;
  snapToleranceMeters?: number;
}

export interface VectorizeResult {
  walls: VectorizedWallSegment[];
  pixelBounds: { minX: number; minY: number; maxX: number; maxY: number };
  pixelsPerMeter: number;
}

interface RawRun {
  orientation: 'h' | 'v';
  coord: number; // row y for 'h', col x for 'v'
  start: number;
  end: number;
}

interface MergedBand {
  orientation: 'h' | 'v';
  coordMin: number;
  coordMax: number;
  start: number;
  end: number;
}

/**
 * Extracts orthogonal architectural wall centerlines from a binary wall mask
 * (1 = wall ink, 0 = empty space). Pure function, testable in Node & browser.
 */
export function extractWallSegmentsFromMask(
  mask: Uint8Array,
  imgW: number,
  imgH: number,
  opts: VectorizeOptions
): VectorizeResult {
  const minRunPx = Math.max(8, Math.round(Math.min(imgW, imgH) * 0.045));
  const maxWallThicknessPx = Math.max(4, Math.round(Math.min(imgW, imgH) * 0.06));
  const hRuns: RawRun[] = [];
  const vRuns: RawRun[] = [];

  // 1. Scan horizontal contiguous wall runs
  for (let y = 0; y < imgH; y++) {
    let runStart = -1;
    let gap = 0;
    for (let x = 0; x <= imgW; x++) {
      const dark = x < imgW && mask[y * imgW + x] === 1;
      if (dark) {
        if (runStart === -1) runStart = x;
        gap = 0;
      } else if (runStart !== -1) {
        gap++;
        if (gap > 2 || x === imgW) {
          const runEnd = x - gap;
          if (runEnd - runStart >= minRunPx) {
            hRuns.push({ orientation: 'h', coord: y, start: runStart, end: runEnd });
          }
          runStart = -1;
          gap = 0;
        }
      }
    }
  }

  // 2. Scan vertical contiguous wall runs
  for (let x = 0; x < imgW; x++) {
    let runStart = -1;
    let gap = 0;
    for (let y = 0; y <= imgH; y++) {
      const dark = y < imgH && mask[y * imgW + x] === 1;
      if (dark) {
        if (runStart === -1) runStart = y;
        gap = 0;
      } else if (runStart !== -1) {
        gap++;
        if (gap > 2 || y === imgH) {
          const runEnd = y - gap;
          if (runEnd - runStart >= minRunPx) {
            vRuns.push({ orientation: 'v', coord: x, start: runStart, end: runEnd });
          }
          runStart = -1;
          gap = 0;
        }
      }
    }
  }

  // 3. Merge adjacent parallel runs into bands (wall thickness strips)
  const mergeRuns = (runs: RawRun[], orientation: 'h' | 'v'): MergedBand[] => {
    const bands: MergedBand[] = [];
    for (const r of runs) {
      let merged = false;
      for (let i = bands.length - 1; i >= 0; i--) {
        const b = bands[i];
        if (r.coord - b.coordMax > 2) continue;
        if (r.coord - b.coordMin > maxWallThicknessPx) continue;
        const overlap = Math.min(r.end, b.end) - Math.max(r.start, b.start);
        const minLen = Math.min(r.end - r.start, b.end - b.start);
        if (overlap >= minLen * 0.65 && Math.abs(r.start - b.start) <= maxWallThicknessPx * 1.4 && Math.abs(r.end - b.end) <= maxWallThicknessPx * 1.4) {
          b.coordMax = Math.max(b.coordMax, r.coord);
          b.start = Math.min(b.start, r.start);
          b.end = Math.max(b.end, r.end);
          merged = true;
          break;
        }
      }
      if (!merged) {
        bands.push({
          orientation,
          coordMin: r.coord,
          coordMax: r.coord,
          start: r.start,
          end: r.end,
        });
      }
    }
    // Filter out solid filled boxes that are thicker than walls and merge collinear touching segments
    const filtered = bands.filter((b) => {
      const thick = b.coordMax - b.coordMin + 1;
      const len = b.end - b.start;
      return thick <= maxWallThicknessPx && len >= minRunPx && len > thick * 1.6;
    });

    // Collinear merge for bands along nearly identical axis
    const result: MergedBand[] = [];
    for (const b of filtered) {
      const bMid = (b.coordMin + b.coordMax) * 0.5;
      const existing = result.find((e) => {
        const eMid = (e.coordMin + e.coordMax) * 0.5;
        return (
          Math.abs(eMid - bMid) <= Math.max(4, (e.coordMax - e.coordMin + 1) * 0.9) &&
          b.start <= e.end + 6 &&
          b.end >= e.start - 6
        );
      });
      if (existing) {
        existing.start = Math.min(existing.start, b.start);
        existing.end = Math.max(existing.end, b.end);
        existing.coordMin = Math.min(existing.coordMin, b.coordMin);
        existing.coordMax = Math.max(existing.coordMax, b.coordMax);
      } else {
        result.push({ ...b });
      }
    }
    return result;
  };

  const hBands = mergeRuns(hRuns, 'h');
  const vBands = mergeRuns(vRuns, 'v');
  const allBands = [...hBands, ...vBands];

  if (allBands.length === 0) {
    return {
      walls: [],
      pixelBounds: { minX: 0, minY: 0, maxX: imgW, maxY: imgH },
      pixelsPerMeter: imgW / Math.max(1, opts.targetWidthMeters),
    };
  }

  // Compute pixel bounding box of detected architectural walls
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  const rawSegs = allBands.map((b) => {
    const mid = (b.coordMin + b.coordMax) * 0.5;
    const thickPx = b.coordMax - b.coordMin + 1;
    const start: Vec2 = b.orientation === 'h' ? { x: b.start, y: mid } : { x: mid, y: b.start };
    const end: Vec2 = b.orientation === 'h' ? { x: b.end, y: mid } : { x: mid, y: b.end };
    minX = Math.min(minX, start.x, end.x);
    maxX = Math.max(maxX, start.x, end.x);
    minY = Math.min(minY, start.y, end.y);
    maxY = Math.max(maxY, start.y, end.y);
    return { start, end, thickPx };
  });

  const spanPx = Math.max(10, maxX - minX);
  const pixelsPerMeter = spanPx / Math.max(2, opts.targetWidthMeters);
  const cxPx = (minX + maxX) * 0.5;
  const cyPx = (minY + maxY) * 0.5;
  const snapM = opts.snapToleranceMeters ?? 0.24;
  const minLenM = opts.minWallLengthMeters ?? 0.45;

  // Convert to centered meters
  const metricSegs: VectorizedWallSegment[] = rawSegs.map((s) => ({
    start: {
      x: (s.start.x - cxPx) / pixelsPerMeter,
      y: (s.start.y - cyPx) / pixelsPerMeter,
    },
    end: {
      x: (s.end.x - cxPx) / pixelsPerMeter,
      y: (s.end.y - cyPx) / pixelsPerMeter,
    },
    thickness: Math.max(0.12, Math.min(0.32, Number((s.thickPx / pixelsPerMeter).toFixed(2)))),
  }));

  // Cluster endpoints within snapM so corners close into exact topological loops
  const clusters: Array<{ x: number; y: number; count: number }> = [];
  const snapToCluster = (pt: Vec2): Vec2 => {
    for (const c of clusters) {
      if (Math.hypot(c.x - pt.x, c.y - pt.y) <= snapM) {
        c.x = (c.x * c.count + pt.x) / (c.count + 1);
        c.y = (c.y * c.count + pt.y) / (c.count + 1);
        c.count++;
        return { x: Number(c.x.toFixed(3)), y: Number(c.y.toFixed(3)) };
      }
    }
    clusters.push({ x: pt.x, y: pt.y, count: 1 });
    return { x: Number(pt.x.toFixed(3)), y: Number(pt.y.toFixed(3)) };
  };

  // Two-pass snap so earlier points inherit final cluster centroids
  for (const seg of metricSegs) {
    snapToCluster(seg.start);
    snapToCluster(seg.end);
  }
  const snapped: VectorizedWallSegment[] = [];
  for (const seg of metricSegs) {
    const s = clusters.find((c) => Math.hypot(c.x - seg.start.x, c.y - seg.start.y) <= snapM * 1.15);
    const e = clusters.find((c) => Math.hypot(c.x - seg.end.x, c.y - seg.end.y) <= snapM * 1.15);
    const start = s ? { x: Number(s.x.toFixed(3)), y: Number(s.y.toFixed(3)) } : seg.start;
    const end = e ? { x: Number(e.x.toFixed(3)), y: Number(e.y.toFixed(3)) } : seg.end;
    if (Math.hypot(end.x - start.x, end.y - start.y) >= minLenM) {
      snapped.push({ start, end, thickness: seg.thickness });
    }
  }

  return {
    walls: snapped,
    pixelBounds: { minX, minY, maxX, maxY },
    pixelsPerMeter,
  };
}

export function vectorizeImageData(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  opts: VectorizeOptions
): VectorizeResult {
  const mask = new Uint8Array(width * height);
  const thr = opts.luminanceThreshold;
  for (let i = 0; i < width * height; i++) {
    const off = i * 4;
    const a = rgba[off + 3];
    if (a < 80) continue;
    const lum = 0.299 * rgba[off] + 0.587 * rgba[off + 1] + 0.114 * rgba[off + 2];
    if (lum < thr) mask[i] = 1;
  }
  return extractWallSegmentsFromMask(mask, width, height, opts);
}

/**
 * Generates a realistic synthetic black-and-white blueprint bitmap in browser
 * so users can test the CV Image-to-3D Vectorizer immediately without uploading a file.
 */
export function generateSampleBlueprintDataUrl(preset: '2br' | 'l-loft'): string {
  const canvas = document.createElement('canvas');
  canvas.width = 480;
  canvas.height = 340;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Light drafting grid (should be ignored by threshold)
  ctx.strokeStyle = '#eceff3';
  ctx.lineWidth = 1;
  for (let x = 0; x < canvas.width; x += 20) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, canvas.height);
    ctx.stroke();
  }
  for (let y = 0; y < canvas.height; y += 20) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(canvas.width, y);
    ctx.stroke();
  }

  // Dark architectural walls
  ctx.fillStyle = '#111111';
  const drawWall = (x1: number, y1: number, x2: number, y2: number, t = 8) => {
    if (Math.abs(y2 - y1) < 2) {
      ctx.fillRect(Math.min(x1, x2) - t / 2, y1 - t / 2, Math.abs(x2 - x1) + t, t);
    } else {
      ctx.fillRect(x1 - t / 2, Math.min(y1, y2) - t / 2, t, Math.abs(y2 - y1) + t);
    }
  };

  if (preset === '2br') {
    // Outer rectangle (60..420 x 50..290)
    drawWall(60, 50, 420, 50, 9);
    drawWall(420, 50, 420, 290, 9);
    drawWall(420, 290, 60, 290, 9);
    drawWall(60, 290, 60, 50, 9);
    // Living vs bedrooms vertical split
    drawWall(240, 50, 240, 290, 7);
    // Horizontal split between Bedroom 1 & Bath/Bedroom 2
    drawWall(240, 170, 420, 170, 7);
    // Kitchen nook partition
    drawWall(60, 190, 165, 190, 7);
  } else {
    // L-shaped architectural loft
    drawWall(60, 50, 400, 50, 9);
    drawWall(400, 50, 400, 175, 9);
    drawWall(400, 175, 250, 175, 9);
    drawWall(250, 175, 250, 295, 9);
    drawWall(250, 295, 60, 295, 9);
    drawWall(60, 295, 60, 50, 9);
    // Interior studio partition
    drawWall(250, 50, 250, 175, 7);
    drawWall(60, 175, 250, 175, 7);
  }

  return canvas.toDataURL('image/png');
}
