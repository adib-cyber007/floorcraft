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
