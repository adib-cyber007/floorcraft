import { detectRooms, uid } from '../geometry/planar';
import type {
  EnvironmentSettings,
  Floor,
  Opening,
  PlacedItem,
  Project,
  Room,
  Stair,
  Wall,
  WallNode,
} from './types';

export const DEFAULT_ENVIRONMENT: EnvironmentSettings = {
  sunAzimuth: 138,
  sunElevation: 48,
  sunIntensity: 1.55,
  ambientIntensity: 0.55,
  interiorLightsOn: true,
  skyPreset: 'daylight',
  canvasBgColor: '#f6f7f9',
  gridSize: 0.25,
  showGrid: true,
  showDimensions: true,
  showRoomLabels: true,
  snapToGrid: true,
  snapToObjects: true,
  snapAngleDeg: 15,
};

function makeWall(
  startNodeId: string,
  endNodeId: string,
  opts: Partial<Wall> = {}
): Wall {
  return {
    id: uid('wall'),
    startNodeId,
    endNodeId,
    curveOffset: opts.curveOffset ?? 0,
    thickness: opts.thickness ?? 0.16,
    height: opts.height ?? 2.8,
    frontMaterial: opts.frontMaterial ?? { materialId: 'paint-white' },
    backMaterial: opts.backMaterial ?? { materialId: 'paint-white' },
    openings: opts.openings ?? [],
    locked: opts.locked ?? false,
    hidden: opts.hidden ?? false,
  };
}

function makeOpening(kind: Opening['kind'], t: number, opts: Partial<Opening> = {}): Opening {
  const defaults: Record<Opening['kind'], { w: number; h: number; sill: number }> = {
    door: { w: 0.9, h: 2.1, sill: 0 },
    'double-door': { w: 1.55, h: 2.15, sill: 0 },
    'sliding-door': { w: 2.1, h: 2.2, sill: 0 },
    window: { w: 1.45, h: 1.35, sill: 0.9 },
    'bay-window': { w: 2.1, h: 1.5, sill: 0.75 },
    'floor-window': { w: 2.0, h: 2.35, sill: 0.12 },
    arch: { w: 1.4, h: 2.25, sill: 0 },
  };
  const d = defaults[kind];
  return {
    id: uid('open'),
    kind,
    t,
    width: opts.width ?? d.w,
    height: opts.height ?? d.h,
    sillHeight: opts.sillHeight ?? d.sill,
    swing: opts.swing ?? 'left',
    flip: opts.flip ?? false,
    openAngle: opts.openAngle ?? 25,
    frameColor: opts.frameColor ?? '#2a2e34',
  };
}

function place(
  catalogId: string,
  name: string,
  x: number,
  y: number,
  w: number,
  d: number,
  h: number,
  opts: Partial<PlacedItem> = {}
): PlacedItem {
  return {
    id: uid('item'),
    catalogId,
    name,
    x,
    y,
    z: opts.z ?? 0,
    rotX: opts.rotX ?? 0,
    rotY: opts.rotY ?? 0,
    rotZ: opts.rotZ ?? 0,
    width: w,
    depth: d,
    height: h,
    primaryColor: opts.primaryColor,
    secondaryColor: opts.secondaryColor,
    primaryMaterialId: opts.primaryMaterialId,
    price: opts.price,
  };
}

function finalizeFloor(
  name: string,
  levelIndex: number,
  elevationY: number,
  nodes: WallNode[],
  walls: Wall[],
  items: PlacedItem[],
  roomOverrides: Array<{ matchX: number; matchY: number; patch: Partial<Room> }> = [],
  stairs: Stair[] = [],
  showRoof = false
): Floor {
  const detected = detectRooms(nodes, walls, [], 2.8);
  const rooms = detected.map((r) => {
    const found = roomOverrides.find(
      (ov) => Math.hypot(r.centroid.x - ov.matchX, r.centroid.y - ov.matchY) < 2.2
    );
    return found ? { ...r, ...found.patch } : r;
  });
  return {
    id: uid('floor'),
    name,
    levelIndex,
    elevationY,
    defaultWallHeight: 2.8,
    showRoof,
    roofStyle: 'gabled',
    roofMaterial: { materialId: 'outdoor-roof-slate' },
    nodes,
    walls,
    rooms,
    items,
    stairs,
  };
}

export interface TemplateMeta {
  id: string;
  name: string;
  subtitle: string;
  areaLabel: string;
  floorsLabel: string;
  build: (spaceId: string) => Project;
}

export function createStudioProject(spaceId: string): Project {
  const now = new Date().toISOString();
  const n0: WallNode = { id: 'n_st_0', x: -4.5, y: -3.2 };
  const n1: WallNode = { id: 'n_st_1', x: 1.5, y: -3.2 };
  const n2: WallNode = { id: 'n_st_2', x: 4.5, y: -3.2 };
  const n3: WallNode = { id: 'n_st_3', x: 4.5, y: 0.2 };
  const n4: WallNode = { id: 'n_st_4', x: 4.5, y: 3.2 };
  const n5: WallNode = { id: 'n_st_5', x: 1.5, y: 3.2 };
  const n6: WallNode = { id: 'n_st_6', x: -4.5, y: 3.2 };
  const n7: WallNode = { id: 'n_st_7', x: 1.5, y: 0.2 };

  const nodes = [n0, n1, n2, n3, n4, n5, n6, n7];
  const walls: Wall[] = [
    makeWall(n0.id, n1.id, {
      thickness: 0.2,
      frontMaterial: { materialId: 'paint-chalk' },
      openings: [makeOpening('floor-window', 0.45, { width: 2.4 })],
    }),
    makeWall(n1.id, n2.id, {
      thickness: 0.2,
      openings: [makeOpening('window', 0.52, { width: 1.3 })],
    }),
    makeWall(n2.id, n3.id, { thickness: 0.2 }),
    makeWall(n3.id, n4.id, {
      thickness: 0.2,
      openings: [makeOpening('window', 0.5, { width: 1.1 })],
    }),
    makeWall(n4.id, n5.id, { thickness: 0.2 }),
    makeWall(n5.id, n6.id, {
      thickness: 0.2,
      openings: [
        makeOpening('door', 0.16, { width: 0.96, swing: 'right', openAngle: 35 }),
        makeOpening('window', 0.68, { width: 1.8 }),
      ],
    }),
    makeWall(n6.id, n0.id, {
      thickness: 0.2,
      curveOffset: -0.42, // Showcase curved architectural accent wall
      frontMaterial: { materialId: 'wood-slat' },
      backMaterial: { materialId: 'paint-chalk' },
    }),
    // Interior partitions
    makeWall(n1.id, n7.id, {
      thickness: 0.14,
      openings: [makeOpening('arch', 0.58, { width: 1.35 })],
    }),
    makeWall(n7.id, n3.id, {
      thickness: 0.14,
      backMaterial: { materialId: 'tile-subway' },
      openings: [makeOpening('door', 0.35, { width: 0.82, openAngle: 20 })],
    }),
    makeWall(n7.id, n5.id, {
      thickness: 0.14,
      frontMaterial: { materialId: 'tile-subway' },
    }),
  ];

  const items: PlacedItem[] = [
    place('decor-rug-large', 'Woven Wool Area Rug', -2.15, -0.75, 2.7, 1.95, 0.025, { primaryColor: '#e2dacb', price: 420 }),
    place('sofa-velvet', 'Emerald Velvet Sofa', -2.2, -1.55, 2.15, 0.9, 0.82, { primaryColor: '#2d634d', secondaryColor: '#c8a556', price: 1580 }),
    place('coffee-table-marble', 'Marble Plinth Coffee Table', -2.15, -0.45, 1.15, 0.68, 0.36, { primaryColor: '#ebe9e4', price: 780 }),
    place('armchair-boucle', 'Boucle Lounge Armchair', -0.45, -0.85, 0.84, 0.82, 0.8, { rotY: -0.85, primaryColor: '#eee8dc', price: 540 }),
    place('tv-console', 'Low Media Console', -2.2, 0.95, 1.85, 0.44, 0.52, { rotY: Math.PI, primaryColor: '#7b5539', price: 620 }),
    place('appliance-tv', '65 Inch OLED TV', -2.2, 0.95, 1.45, 0.14, 0.86, { z: 0.54, rotY: Math.PI, price: 1490 }),
    place('light-floor', 'Arc Floor Lamp', -3.65, -1.75, 0.55, 0.55, 1.78, { price: 320 }),
    place('decor-plant-large', 'Potted Fiddle Leaf Fig', -3.85, 2.15, 0.56, 0.56, 1.48, { price: 155 }),
    // Kitchen zone along south wall
    place('kitchen-sink', 'Kitchen Sink Unit', -2.4, 2.72, 1.2, 0.62, 0.9, { rotY: Math.PI, price: 790 }),
    place('appliance-stove', 'Induction Range & Oven', -1.25, 2.72, 0.76, 0.65, 0.92, { rotY: Math.PI, price: 1380 }),
    place('appliance-fridge', 'French Door Refrigerator', -0.25, 2.68, 0.9, 0.74, 1.85, { rotY: Math.PI, price: 1950 }),
    place('kitchen-island', 'Waterfall Kitchen Island', -1.45, 1.65, 2.0, 0.88, 0.92, { price: 1850 }),
    place('bar-stool', 'Counter Bar Stool', -1.9, 1.05, 0.44, 0.44, 0.78, { price: 165 }),
    place('bar-stool', 'Counter Bar Stool', -1.0, 1.05, 0.44, 0.44, 0.78, { price: 165 }),
    place('light-pendant', 'Dome Pendant Lamp', -1.45, 1.65, 0.42, 0.42, 0.45, { z: 2.25, price: 210 }),
    // Bedroom alcove
    place('bed-queen', 'Queen Upholstered Bed', 3.15, -1.55, 1.68, 2.12, 1.08, { rotY: Math.PI / 2, price: 1280 }),
    place('nightstand', 'Fluted Bedside Nightstand', 4.0, -2.65, 0.52, 0.44, 0.56, { rotY: Math.PI / 2, price: 245 }),
    place('light-table', 'Ceramic Table Lamp', 4.0, -2.65, 0.32, 0.32, 0.48, { z: 0.56, price: 140 }),
    // Bathroom
    place('bath-shower', 'Walk In Glass Shower', 3.75, 2.55, 1.15, 0.95, 2.15, { price: 1260 }),
    place('bath-vanity', 'Double Basin Vanity', 2.45, 2.72, 1.15, 0.52, 0.86, { rotY: Math.PI, price: 940 }),
    place('bath-toilet', 'Modern Wall Hung Toilet', 1.98, 1.25, 0.42, 0.64, 0.78, { rotY: Math.PI / 2, price: 480 }),
  ];

  const floor = finalizeFloor(
    'Ground Floor',
    0,
    0,
    nodes,
    walls,
    items,
    [
      { matchX: -1.5, matchY: 0, patch: { name: 'Living & Kitchen', roomType: 'living', floorMaterial: { materialId: 'wood-herringbone' } } },
      { matchX: 3.0, matchY: -1.5, patch: { name: 'Bedroom Alcove', roomType: 'bedroom', floorMaterial: { materialId: 'wood-oak' } } },
      { matchX: 3.0, matchY: 1.7, patch: { name: 'Bathroom', roomType: 'bathroom', floorMaterial: { materialId: 'stone-marble' } } },
    ]
  );

  return {
    id: uid('proj'),
    name: 'Modern Loft Studio',
    description: 'Open plan 58 m² residence with curved fluted timber wall, waterfall island, and marble bath.',
    spaceId,
    units: 'metric',
    budgetTier: 'standard',
    activeFloorId: floor.id,
    floors: [floor],
    groups: [],
    customTextures: [],
    customModels: [],
    cameras: [
      { id: uid('cam'), name: 'Isometric Overview', position: { x: 8.5, y: 7.8, z: 9.2 }, target: { x: 0, y: 1.1, z: 0 }, fov: 46, mode: 'orbit' },
      { id: uid('cam'), name: 'Living Lounge View', position: { x: 0.6, y: 1.65, z: 1.1 }, target: { x: -2.6, y: 1.1, z: -1.3 }, fov: 56, mode: 'walkthrough' },
      { id: uid('cam'), name: 'Kitchen Island Angle', position: { x: -3.5, y: 1.65, z: 0.4 }, target: { x: -1.2, y: 1.0, z: 2.3 }, fov: 55, mode: 'walkthrough' },
    ],
    moodboard: [
      { id: uid('mb'), kind: 'swatch', title: 'Oak Herringbone', materialId: 'wood-herringbone', color: '#c49b66', x: 36, y: 36, width: 200, height: 150, zIndex: 1 },
      { id: uid('mb'), kind: 'swatch', title: 'Carrara Marble', materialId: 'stone-marble', color: '#f1f0ec', x: 260, y: 36, width: 200, height: 150, zIndex: 2 },
      { id: uid('mb'), kind: 'swatch', title: 'Forest Velvet', materialId: 'fabric-velvet-emerald', color: '#2b5e49', x: 484, y: 36, width: 200, height: 150, zIndex: 3 },
      { id: uid('mb'), kind: 'note', title: 'Material Direction', body: 'Pair warm herringbone oak and fluted timber slats with honed Carrara marble and deep forest velvet seating. Keep perimeter walls gallery chalk.', x: 36, y: 214, width: 320, height: 170, zIndex: 4 },
      { id: uid('mb'), kind: 'item', title: 'Emerald Velvet Sofa', catalogId: 'sofa-velvet', price: 1580, color: '#2d634d', x: 380, y: 214, width: 240, height: 170, zIndex: 5 },
    ],
    snapshots: [],
    environment: { ...DEFAULT_ENVIRONMENT },
    createdAt: now,
    updatedAt: now,
  };
}

export function createApartmentProject(spaceId: string): Project {
  const now = new Date().toISOString();
  const n0: WallNode = { id: 'n_ap_0', x: -5.2, y: -3.6 };
  const n1: WallNode = { id: 'n_ap_1', x: 0.4, y: -3.6 };
  const n2: WallNode = { id: 'n_ap_2', x: 5.2, y: -3.6 };
  const n3: WallNode = { id: 'n_ap_3', x: 5.2, y: 0.4 };
  const n4: WallNode = { id: 'n_ap_4', x: 5.2, y: 3.6 };
  const n5: WallNode = { id: 'n_ap_5', x: 0.4, y: 3.6 };
  const n6: WallNode = { id: 'n_ap_6', x: -5.2, y: 3.6 };
  const n7: WallNode = { id: 'n_ap_7', x: 0.4, y: 0.4 };
  const n8: WallNode = { id: 'n_ap_8', x: -5.2, y: -5.4 };
  const n9: WallNode = { id: 'n_ap_9', x: 0.4, y: -5.4 };

  const nodes = [n0, n1, n2, n3, n4, n5, n6, n7, n8, n9];
  const walls: Wall[] = [
    makeWall(n0.id, n1.id, { thickness: 0.2, openings: [makeOpening('sliding-door', 0.5, { width: 2.3 })] }),
    makeWall(n1.id, n2.id, { thickness: 0.2, openings: [makeOpening('bay-window', 0.5, { width: 2.2 })] }),
    makeWall(n2.id, n3.id, { thickness: 0.2 }),
    makeWall(n3.id, n4.id, { thickness: 0.2, openings: [makeOpening('window', 0.5, { width: 1.2 })] }),
    makeWall(n4.id, n5.id, { thickness: 0.2 }),
    makeWall(n5.id, n6.id, {
      thickness: 0.2,
      openings: [
        makeOpening('door', 0.2, { width: 0.96, openAngle: 30 }),
        makeOpening('window', 0.72, { width: 1.6 }),
      ],
    }),
    makeWall(n6.id, n0.id, { thickness: 0.2, openings: [makeOpening('window', 0.5, { width: 1.6 })] }),
    // Interior
    makeWall(n1.id, n7.id, { thickness: 0.14, openings: [makeOpening('door', 0.72, { width: 0.86, openAngle: 25 })] }),
    makeWall(n7.id, n3.id, { thickness: 0.14 }),
    makeWall(n7.id, n5.id, { thickness: 0.14, openings: [makeOpening('door', 0.45, { width: 0.82, openAngle: 20 })] }),
    // Balcony parapet (lower walls)
    makeWall(n0.id, n8.id, { thickness: 0.14, height: 1.1, frontMaterial: { materialId: 'stone-concrete' }, backMaterial: { materialId: 'stone-concrete' } }),
    makeWall(n8.id, n9.id, { thickness: 0.14, height: 1.1, frontMaterial: { materialId: 'stone-concrete' }, backMaterial: { materialId: 'stone-concrete' } }),
    makeWall(n9.id, n1.id, { thickness: 0.14, height: 1.1, frontMaterial: { materialId: 'stone-concrete' }, backMaterial: { materialId: 'stone-concrete' } }),
  ];

  const items: PlacedItem[] = [
    place('decor-rug-large', 'Woven Wool Area Rug', -2.6, -1.2, 2.8, 2.0, 0.025, { price: 420 }),
    place('sofa-sectional', 'L Shaped Sectional Sofa', -2.7, -1.45, 2.6, 1.75, 0.84, { price: 2450 }),
    place('coffee-table-oak', 'Oak Coffee Table', -2.2, -0.9, 1.2, 0.65, 0.42, { price: 410 }),
    place('dining-table-6', 'Six Seat Oak Dining Table', -2.5, 1.75, 1.85, 0.92, 0.76, { price: 1120 }),
    place('dining-chair', 'Wishbone Dining Chair', -3.0, 1.1, 0.5, 0.52, 0.82, { price: 185 }),
    place('dining-chair', 'Wishbone Dining Chair', -2.0, 1.1, 0.5, 0.52, 0.82, { price: 185 }),
    place('dining-chair', 'Wishbone Dining Chair', -3.0, 2.4, 0.5, 0.52, 0.82, { rotY: Math.PI, price: 185 }),
    place('dining-chair', 'Wishbone Dining Chair', -2.0, 2.4, 0.5, 0.52, 0.82, { rotY: Math.PI, price: 185 }),
    place('light-chandelier', 'Brass Globe Chandelier', -2.5, 1.75, 0.78, 0.78, 0.58, { z: 2.15, price: 580 }),
    place('bed-king', 'King Platform Bed', 3.1, -1.65, 2.0, 2.12, 1.12, { price: 1640 }),
    place('wardrobe-double', 'Double Door Wardrobe', 1.35, -3.15, 1.5, 0.62, 2.2, { price: 1180 }),
    place('desk-studio', 'Studio Writing Desk', 4.35, -0.35, 1.35, 0.68, 0.75, { rotY: Math.PI / 2, price: 520 }),
    place('office-chair', 'Ergonomic Task Chair', 3.65, -0.35, 0.62, 0.62, 1.02, { rotY: -Math.PI / 2, price: 420 }),
    place('bath-tub', 'Freestanding Soaking Tub', 3.9, 2.85, 1.72, 0.82, 0.6, { price: 1420 }),
    place('bath-vanity', 'Double Basin Vanity', 2.0, 3.1, 1.25, 0.52, 0.86, { rotY: Math.PI, price: 940 }),
    place('bath-toilet', 'Modern Wall Hung Toilet', 1.15, 1.25, 0.42, 0.64, 0.78, { rotY: Math.PI / 2, price: 480 }),
    place('outdoor-lounge', 'Teak Patio Lounge Set', -2.4, -4.55, 2.1, 1.2, 0.78, { price: 1490 }),
  ];

  const floor = finalizeFloor('Main Level', 0, 0, nodes, walls, items, [
    { matchX: -2.4, matchY: 0, patch: { name: 'Living & Dining', roomType: 'living', floorMaterial: { materialId: 'wood-oak' } } },
    { matchX: 2.8, matchY: -1.6, patch: { name: 'Master Bedroom', roomType: 'bedroom', floorMaterial: { materialId: 'wood-ash' } } },
    { matchX: 2.8, matchY: 2.0, patch: { name: 'Spa Bathroom', roomType: 'bathroom', floorMaterial: { materialId: 'tile-porcelain' } } },
    { matchX: -2.4, matchY: -4.5, patch: { name: 'Terrace Balcony', roomType: 'balcony', floorMaterial: { materialId: 'outdoor-deck' }, showCeiling: false } },
  ]);

  return {
    id: uid('proj'),
    name: 'Parkview One Bedroom',
    description: '85 m² one bedroom apartment with terrace balcony, dining room, home office nook, and spa bath.',
    spaceId,
    units: 'metric',
    budgetTier: 'standard',
    activeFloorId: floor.id,
    floors: [floor],
    groups: [],
    customTextures: [],
    customModels: [],
    cameras: [
      { id: uid('cam'), name: 'Isometric Overview', position: { x: 10, y: 8.5, z: 10 }, target: { x: 0, y: 1.0, z: -0.5 }, fov: 46, mode: 'orbit' },
    ],
    moodboard: [],
    snapshots: [],
    environment: { ...DEFAULT_ENVIRONMENT },
    createdAt: now,
    updatedAt: now,
  };
}

export function createTwoStoryProject(spaceId: string): Project {
  const now = new Date().toISOString();

  // Floor 0 — Ground Floor
  const g0: WallNode = { id: 'g0', x: -4.8, y: -3.4 };
  const g1: WallNode = { id: 'g1', x: 0.2, y: -3.4 };
  const g2: WallNode = { id: 'g2', x: 4.8, y: -3.4 };
  const g3: WallNode = { id: 'g3', x: 4.8, y: 3.4 };
  const g4: WallNode = { id: 'g4', x: 0.2, y: 3.4 };
  const g5: WallNode = { id: 'g5', x: -4.8, y: 3.4 };

  const gWalls: Wall[] = [
    makeWall(g0.id, g1.id, { thickness: 0.2, openings: [makeOpening('floor-window', 0.5, { width: 2.2 })] }),
    makeWall(g1.id, g2.id, { thickness: 0.2, openings: [makeOpening('window', 0.55, { width: 1.6 })] }),
    makeWall(g2.id, g3.id, { thickness: 0.2, openings: [makeOpening('sliding-door', 0.5, { width: 2.2 })] }),
    makeWall(g3.id, g4.id, { thickness: 0.2 }),
    makeWall(g4.id, g5.id, { thickness: 0.2, openings: [makeOpening('double-door', 0.45, { width: 1.5, openAngle: 25 })] }),
    makeWall(g5.id, g0.id, { thickness: 0.2, openings: [makeOpening('window', 0.5, { width: 1.6 })] }),
    makeWall(g1.id, g4.id, { thickness: 0.14, openings: [makeOpening('arch', 0.48, { width: 1.8 })] }),
  ];

  const gStairs: Stair[] = [
    {
      id: uid('stair'),
      x: 3.4,
      y: -2.2,
      rotY: Math.PI / 2,
      width: 1.05,
      length: 3.1,
      height: 2.95,
      steps: 14,
      style: 'straight',
      materialId: 'wood-oak',
      railingColor: '#25292e',
    },
  ];

  const gItems: PlacedItem[] = [
    place('sofa-3seat', '3 Seater Linen Sofa', -2.6, -1.4, 2.2, 0.94, 0.84, { price: 1290 }),
    place('coffee-table-oak', 'Oak Coffee Table', -2.6, -0.25, 1.25, 0.68, 0.42, { price: 410 }),
    place('decor-fireplace', 'Modern Hearth Fireplace', -2.6, 1.4, 1.4, 0.45, 1.15, { rotY: Math.PI, price: 1680 }),
    place('kitchen-island', 'Waterfall Kitchen Island', 2.2, 1.2, 2.1, 0.95, 0.92, { price: 1850 }),
    place('kitchen-sink', 'Kitchen Sink Unit', 2.2, 2.9, 1.2, 0.62, 0.9, { rotY: Math.PI, price: 790 }),
    place('appliance-fridge', 'French Door Refrigerator', 3.6, 2.85, 0.9, 0.74, 1.85, { rotY: Math.PI, price: 1950 }),
    place('dining-table-6', 'Six Seat Oak Dining Table', 1.8, -1.1, 1.9, 0.92, 0.76, { price: 1120 }),
  ];

  const floor0 = finalizeFloor(
    'Ground Floor',
    0,
    0,
    [g0, g1, g2, g3, g4, g5],
    gWalls,
    gItems,
    [
      { matchX: -2.3, matchY: 0, patch: { name: 'Great Room', roomType: 'living', floorMaterial: { materialId: 'wood-oak' } } },
      { matchX: 2.5, matchY: 0, patch: { name: 'Kitchen & Dining', roomType: 'kitchen', floorMaterial: { materialId: 'tile-porcelain' } } },
    ],
    gStairs,
    false
  );

  // Floor 1 — Upper Floor
  const u0: WallNode = { id: 'u0', x: -4.8, y: -3.4 };
  const u1: WallNode = { id: 'u1', x: 0.4, y: -3.4 };
  const u2: WallNode = { id: 'u2', x: 4.8, y: -3.4 };
  const u3: WallNode = { id: 'u3', x: 4.8, y: 0.4 };
  const u4: WallNode = { id: 'u4', x: 4.8, y: 3.4 };
  const u5: WallNode = { id: 'u5', x: 0.4, y: 3.4 };
  const u6: WallNode = { id: 'u6', x: -4.8, y: 3.4 };
  const u7: WallNode = { id: 'u7', x: 0.4, y: 0.4 };

  const uWalls: Wall[] = [
    makeWall(u0.id, u1.id, { thickness: 0.2, openings: [makeOpening('window', 0.5, { width: 1.8 })] }),
    makeWall(u1.id, u2.id, { thickness: 0.2, openings: [makeOpening('window', 0.5, { width: 1.5 })] }),
    makeWall(u2.id, u3.id, { thickness: 0.2 }),
    makeWall(u3.id, u4.id, { thickness: 0.2, openings: [makeOpening('window', 0.5, { width: 1.1 })] }),
    makeWall(u4.id, u5.id, { thickness: 0.2 }),
    makeWall(u5.id, u6.id, { thickness: 0.2, openings: [makeOpening('window', 0.5, { width: 1.6 })] }),
    makeWall(u6.id, u0.id, { thickness: 0.2 }),
    makeWall(u1.id, u7.id, { thickness: 0.14, openings: [makeOpening('door', 0.65, { width: 0.86 })] }),
    makeWall(u7.id, u3.id, { thickness: 0.14 }),
    makeWall(u7.id, u5.id, { thickness: 0.14, openings: [makeOpening('door', 0.5, { width: 0.82 })] }),
  ];

  const uItems: PlacedItem[] = [
    place('bed-king', 'King Platform Bed', -2.4, -0.5, 2.05, 2.18, 1.12, { price: 1640 }),
    place('wardrobe-double', 'Double Door Wardrobe', -2.4, 2.85, 1.5, 0.62, 2.2, { rotY: Math.PI, price: 1180 }),
    place('desk-studio', 'Studio Writing Desk', 2.4, -1.6, 1.45, 0.7, 0.75, { price: 520 }),
    place('office-chair', 'Ergonomic Task Chair', 2.4, -0.7, 0.62, 0.62, 1.02, { price: 420 }),
    place('bath-tub', 'Freestanding Soaking Tub', 3.4, 2.6, 1.72, 0.82, 0.6, { price: 1420 }),
    place('bath-vanity', 'Double Basin Vanity', 1.6, 2.85, 1.2, 0.52, 0.86, { rotY: Math.PI, price: 940 }),
  ];

  const floor1 = finalizeFloor(
    'Second Floor',
    1,
    2.95,
    [u0, u1, u2, u3, u4, u5, u6, u7],
    uWalls,
    uItems,
    [
      { matchX: -2.2, matchY: 0, patch: { name: 'Primary Suite', roomType: 'bedroom', floorMaterial: { materialId: 'wood-ash' } } },
      { matchX: 2.6, matchY: -1.5, patch: { name: 'Upper Study', roomType: 'office', floorMaterial: { materialId: 'wood-oak' } } },
      { matchX: 2.6, matchY: 1.9, patch: { name: 'Upstairs Bath', roomType: 'bathroom', floorMaterial: { materialId: 'stone-marble' } } },
    ],
    [],
    true
  );

  return {
    id: uid('proj'),
    name: 'Cedar Ridge Two Story',
    description: '130 m² two level family house connected by an interior timber staircase and gabled slate roof.',
    spaceId,
    units: 'metric',
    budgetTier: 'standard',
    activeFloorId: floor0.id,
    floors: [floor0, floor1],
    groups: [],
    customTextures: [],
    customModels: [],
    cameras: [
      { id: uid('cam'), name: 'Two Story Exterior', position: { x: 11, y: 10, z: 11.5 }, target: { x: 0, y: 2.2, z: 0 }, fov: 46, mode: 'orbit' },
    ],
    moodboard: [],
    snapshots: [],
    environment: { ...DEFAULT_ENVIRONMENT },
    createdAt: now,
    updatedAt: now,
  };
}

export function createBlankProject(spaceId: string, name = 'Untitled Floor Plan'): Project {
  const now = new Date().toISOString();
  const floor: Floor = {
    id: uid('floor'),
    name: 'Ground Floor',
    levelIndex: 0,
    elevationY: 0,
    defaultWallHeight: 2.8,
    showRoof: false,
    roofStyle: 'gabled',
    roofMaterial: { materialId: 'outdoor-roof-slate' },
    nodes: [],
    walls: [],
    rooms: [],
    items: [],
    stairs: [],
  };
  return {
    id: uid('proj'),
    name,
    description: 'Blank architectural grid ready for custom walls, rooms, and 3D furnishings.',
    spaceId,
    units: 'metric',
    budgetTier: 'standard',
    activeFloorId: floor.id,
    floors: [floor],
    groups: [],
    customTextures: [],
    customModels: [],
    cameras: [],
    moodboard: [],
    snapshots: [],
    environment: { ...DEFAULT_ENVIRONMENT },
    createdAt: now,
    updatedAt: now,
  };
}

export const STARTER_TEMPLATES: TemplateMeta[] = [
  {
    id: 'tpl-studio',
    name: 'Modern Loft Studio',
    subtitle: 'Curved timber wall, kitchen island, living lounge & bath',
    areaLabel: '58 m²',
    floorsLabel: '1 Floor',
    build: createStudioProject,
  },
  {
    id: 'tpl-apartment',
    name: 'Parkview One Bedroom',
    subtitle: 'Living & dining, master bedroom, office nook & balcony',
    areaLabel: '85 m²',
    floorsLabel: '1 Floor',
    build: createApartmentProject,
  },
  {
    id: 'tpl-twostory',
    name: 'Cedar Ridge Two Story',
    subtitle: 'Two levels with stairs, primary suite, study & roof',
    areaLabel: '130 m²',
    floorsLabel: '2 Floors',
    build: createTwoStoryProject,
  },
  {
    id: 'tpl-blank',
    name: 'Blank Canvas',
    subtitle: 'Start from an empty precision CAD grid',
    areaLabel: 'Custom',
    floorsLabel: '1+ Floors',
    build: createBlankProject,
  },
];
