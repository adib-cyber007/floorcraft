import { getCatalogItem } from '../../catalog/registry';
import { uid } from '../geometry/planar';
import type { MaterialRef, PlacedItem, Room, RoomType } from '../schema/types';

export type DesignStyleId = 'nordic' | 'midcentury' | 'boutique' | 'industrial';

export interface DesignStylePreset {
  id: DesignStyleId;
  name: string;
  tagline: string;
  floorMaterial: string;
  bathFloorMaterial: string;
  wallMaterial: string;
  accentWallMaterial: string;
  sofaColor: string;
  accentColor: string;
  woodColor: string;
  metalColor: string;
  rugColor: string;
}

export const DESIGN_STYLES: DesignStylePreset[] = [
  {
    id: 'nordic',
    name: 'Nordic Minimal',
    tagline: 'Pale ash wood, chalk walls, boucle textiles, matte black accents',
    floorMaterial: 'wood-ash',
    bathFloorMaterial: 'tile-porcelain',
    wallMaterial: 'paint-chalk',
    accentWallMaterial: 'paint-sage',
    sofaColor: '#ebe6dc',
    accentColor: '#dfd8cc',
    woodColor: '#d1b58c',
    metalColor: '#2a2e34',
    rugColor: '#e5dfd3',
  },
  {
    id: 'midcentury',
    name: 'Warm Midcentury',
    tagline: 'Smoked walnut, warm sand plaster, cognac leather, satin brass',
    floorMaterial: 'wood-herringbone',
    bathFloorMaterial: 'stone-terrazzo',
    wallMaterial: 'paint-sand',
    accentWallMaterial: 'wood-slat',
    sofaColor: '#9c5a32',
    accentColor: '#c47b60',
    woodColor: '#7a5236',
    metalColor: '#c8a556',
    rugColor: '#dfd3c0',
  },
  {
    id: 'boutique',
    name: 'Emerald Boutique',
    tagline: 'White oak, Carrara marble, forest velvet, warm brass globes',
    floorMaterial: 'wood-oak',
    bathFloorMaterial: 'stone-marble',
    wallMaterial: 'paint-white',
    accentWallMaterial: 'paint-navy',
    sofaColor: '#2d634d',
    accentColor: '#eee8dc',
    woodColor: '#b99364',
    metalColor: '#c8a556',
    rugColor: '#e3dcd0',
  },
  {
    id: 'industrial',
    name: 'Industrial Loft',
    tagline: 'Polished concrete, loft brick, matte charcoal, brushed steel',
    floorMaterial: 'stone-concrete',
    bathFloorMaterial: 'tile-hex-slate',
    wallMaterial: 'paint-chalk',
    accentWallMaterial: 'stone-brick',
    sofaColor: '#3a4048',
    accentColor: '#9c5a32',
    woodColor: '#6b4a33',
    metalColor: '#25292e',
    rugColor: '#b5b8bc',
  },
];

export function getStylePreset(id: DesignStyleId): DesignStylePreset {
  return DESIGN_STYLES.find((s) => s.id === id) ?? DESIGN_STYLES[0];
}

export interface FurnishRoomPlan {
  items: PlacedItem[];
  floorMaterial: MaterialRef;
  wallMaterial: MaterialRef;
  summary: string;
}

function makeItem(
  catalogId: string,
  x: number,
  y: number,
  rotY: number,
  style: DesignStylePreset,
  overrides: Partial<PlacedItem> = {}
): PlacedItem | null {
  const def = getCatalogItem(catalogId);
  if (!def) return null;
  return {
    id: uid('item'),
    catalogId: def.id,
    name: def.name,
    x: Number(x.toFixed(3)),
    y: Number(y.toFixed(3)),
    z: overrides.z ?? def.defaultZ,
    rotX: 0,
    rotY,
    rotZ: 0,
    width: overrides.width ?? def.width,
    depth: overrides.depth ?? def.depth,
    height: overrides.height ?? def.height,
    primaryColor: overrides.primaryColor ?? def.primaryColor,
    secondaryColor: overrides.secondaryColor ?? style.metalColor,
    price: def.price,
  };
}

/**
 * Generates a spatially balanced, non-overlapping furniture layout scaled to
 * the exact interior bounding box of a detected Room polygon.
 */
export function generateSmartRoomLayout(
  room: Room,
  roomFunction: RoomType,
  styleId: DesignStyleId
): FurnishRoomPlan {
  const style = getStylePreset(styleId);
  const xs = room.polygon.map((p) => p.x);
  const ys = room.polygon.map((p) => p.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const w = Math.max(1.8, maxX - minX);
  const d = Math.max(1.8, maxY - minY);
  const cx = room.centroid.x;
  const cy = room.centroid.y;
  const margin = 0.42;

  const items: PlacedItem[] = [];
  const push = (it: PlacedItem | null) => {
    if (it) items.push(it);
  };

  if (roomFunction === 'living' || roomFunction === 'other') {
    const rugW = Math.min(2.8, Math.max(1.4, w * 0.56));
    const rugD = Math.min(2.0, Math.max(1.2, d * 0.48));
    push(makeItem('decor-rug-large', cx, cy, 0, style, { width: rugW, depth: rugD, primaryColor: style.rugColor }));

    const sofaW = Math.min(2.2, Math.max(1.45, w * 0.48));
    push(
      makeItem('sofa-3seat', cx, Math.max(minY + 0.65, cy - d * 0.24), 0, style, {
        width: sofaW,
        primaryColor: style.sofaColor,
      })
    );
    push(
      makeItem('coffee-table-oak', cx, cy + 0.08, 0, style, {
        width: Math.min(1.25, sofaW * 0.6),
        primaryColor: style.woodColor,
      })
    );
    if (d >= 3.2) {
      push(
        makeItem('tv-console', cx, maxY - margin - 0.15, Math.PI, style, {
          width: Math.min(1.85, w * 0.45),
          primaryColor: style.woodColor,
        })
      );
      push(
        makeItem('appliance-tv', cx, maxY - margin - 0.15, Math.PI, style, {
          width: Math.min(1.4, w * 0.36),
          z: 0.54,
        })
      );
    }
    if (w >= 3.6) {
      push(
        makeItem('armchair-boucle', Math.min(maxX - 0.68, cx + sofaW * 0.5 + 0.55), cy, -0.7, style, {
          primaryColor: style.accentColor,
        })
      );
    }
    push(makeItem('light-floor', minX + 0.55, minY + 0.55, 0, style));
    push(makeItem('decor-plant-large', maxX - 0.55, maxY - 0.55, 0, style));
  } else if (roomFunction === 'bedroom') {
    const useKing = w >= 3.6 && d >= 3.4;
    const bedId = useKing ? 'bed-king' : w >= 2.8 ? 'bed-queen' : 'bed-single';
    const bedY = minY + 1.25;
    push(makeItem(bedId, cx, bedY, 0, style, { secondaryColor: style.woodColor }));
    if (w >= 3.0) {
      const offset = useKing ? 1.38 : 1.18;
      push(makeItem('nightstand', Math.max(minX + 0.45, cx - offset), minY + 0.48, 0, style, { primaryColor: style.woodColor }));
      push(makeItem('light-table', Math.max(minX + 0.45, cx - offset), minY + 0.48, 0, style, { z: 0.56 }));
      push(makeItem('nightstand', Math.min(maxX - 0.45, cx + offset), minY + 0.48, 0, style, { primaryColor: style.woodColor }));
    }
    if (d >= 3.3) {
      push(makeItem('wardrobe-double', cx, maxY - 0.48, Math.PI, style, { width: Math.min(1.6, w * 0.48) }));
    }
    push(makeItem('decor-rug-large', cx, bedY + 0.35, 0, style, { width: Math.min(2.6, w * 0.72), depth: Math.min(1.8, d * 0.48), primaryColor: style.rugColor }));
  } else if (roomFunction === 'kitchen') {
    const northY = minY + 0.46;
    push(makeItem('kitchen-sink', Math.max(minX + 0.8, cx - 0.9), northY, 0, style));
    push(makeItem('appliance-stove', cx + 0.15, northY, 0, style));
    push(makeItem('appliance-fridge', Math.min(maxX - 0.6, cx + 1.1), northY + 0.04, 0, style));
    if (d >= 3.2 && w >= 3.2) {
      push(makeItem('kitchen-island', cx, cy + 0.35, 0, style, { width: Math.min(2.1, w * 0.52), primaryColor: style.sofaColor }));
      push(makeItem('bar-stool', cx - 0.45, cy + 1.0, 0, style));
      push(makeItem('bar-stool', cx + 0.45, cy + 1.0, 0, style));
      push(makeItem('light-pendant', cx, cy + 0.35, 0, style, { z: 2.25 }));
    }
  } else if (roomFunction === 'bathroom') {
    push(makeItem('bath-shower', maxX - 0.72, maxY - 0.65, 0, style, { width: Math.min(1.1, w * 0.4), depth: Math.min(0.95, d * 0.38) }));
    push(makeItem('bath-vanity', Math.max(minX + 0.8, cx - 0.45), maxY - 0.42, Math.PI, style, { width: Math.min(1.2, w * 0.42), primaryColor: style.woodColor }));
    push(makeItem('bath-toilet', minX + 0.48, minY + 0.65, Math.PI / 2, style));
    push(makeItem('bath-mirror', Math.max(minX + 0.8, cx - 0.45), maxY - 0.14, Math.PI, style, { z: 1.25 }));
  } else if (roomFunction === 'dining') {
    const tblW = Math.min(1.95, w * 0.52);
    push(makeItem('dining-table-6', cx, cy, 0, style, { width: tblW, primaryColor: style.woodColor }));
    const chairOffsets = tblW > 1.5 ? [-0.52, 0.52] : [0];
    for (const ox of chairOffsets) {
      push(makeItem('dining-chair', cx + ox, cy - 0.72, 0, style, { primaryColor: style.woodColor }));
      push(makeItem('dining-chair', cx + ox, cy + 0.72, Math.PI, style, { primaryColor: style.woodColor }));
    }
    push(makeItem('light-chandelier', cx, cy, 0, style, { z: 2.18 }));
  } else if (roomFunction === 'office') {
    push(makeItem('desk-studio', cx, minY + 0.65, 0, style, { width: Math.min(1.5, w * 0.55), primaryColor: style.woodColor }));
    push(makeItem('office-chair', cx, minY + 1.45, Math.PI, style));
    push(makeItem('bookshelf-tall', minX + 0.34, cy, Math.PI / 2, style, { width: Math.min(1.4, d * 0.45), primaryColor: style.woodColor }));
    push(makeItem('decor-plant-large', maxX - 0.55, minY + 0.55, 0, style));
  } else {
    push(makeItem('outdoor-lounge', cx, cy, 0, style));
    push(makeItem('decor-plant-large', maxX - 0.5, maxY - 0.5, 0, style));
  }

  return {
    items,
    floorMaterial: {
      materialId: roomFunction === 'bathroom' ? style.bathFloorMaterial : style.floorMaterial,
    },
    wallMaterial: { materialId: style.wallMaterial },
    summary: `Furnished ${room.name} (${roomFunction}) in ${style.name} with ${items.length} curated items.`,
  };
}
