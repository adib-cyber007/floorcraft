import { detectRooms, uid } from '../../core/geometry/planar';
import {
  createApartmentProject,
  createStudioProject,
  createTwoStoryProject,
  DEFAULT_ENVIRONMENT,
} from '../../core/schema/templates';
import type { Floor, PlacedItem, Project, Wall, WallNode } from '../../core/schema/types';

export type GalleryCategory = 'all' | 'studio' | 'apartment' | 'house' | 'office' | 'outdoor';

export interface GalleryEntry {
  id: string;
  title: string;
  category: Exclude<GalleryCategory, 'all'>;
  author: string;
  location: string;
  publishedAt: string;
  likes: number;
  views: number;
  tags: string[];
  notes: string;
  project: Project;
}

function makeSimpleBlueprint(
  name: string,
  description: string,
  nodes: WallNode[],
  walls: Wall[],
  items: PlacedItem[],
  roomPatches: Array<{ x: number; y: number; name: string; floorMat: string; roomType: Floor['rooms'][number]['roomType'] }>,
  showRoof = false
): Project {
  const now = new Date().toISOString();
  const rooms = detectRooms(nodes, walls, [], 2.85).map((r) => {
    const match = roomPatches.find((p) => Math.hypot(r.centroid.x - p.x, r.centroid.y - p.y) < 2.5);
    return match
      ? {
          ...r,
          name: match.name,
          roomType: match.roomType,
          floorMaterial: { materialId: match.floorMat },
        }
      : r;
  });
  const floor: Floor = {
    id: uid('fl'),
    name: 'Ground Floor',
    levelIndex: 0,
    elevationY: 0,
    defaultWallHeight: 2.85,
    showRoof,
    roofStyle: 'flat',
    roofMaterial: { materialId: 'outdoor-roof-slate' },
    nodes,
    walls,
    rooms,
    items,
    stairs: [],
  };
  return {
    id: uid('gal'),
    name,
    description,
    spaceId: 'space_default',
    units: 'metric',
    budgetTier: 'standard',
    activeFloorId: floor.id,
    floors: [floor],
    groups: [],
    customTextures: [],
    customModels: [],
    cameras: [
      {
        id: uid('cam'),
        name: 'Overview',
        position: { x: 10, y: 8.5, z: 10 },
        target: { x: 0, y: 1, z: 0 },
        fov: 46,
        mode: 'orbit',
      },
    ],
    moodboard: [],
    snapshots: [],
    comments: [],
    environment: { ...DEFAULT_ENVIRONMENT },
    createdAt: now,
    updatedAt: now,
  };
}

function buildCourtyardVilla(): Project {
  const n0 = { id: 'cv0', x: -5.5, y: -4.0 };
  const n1 = { id: 'cv1', x: 1.0, y: -4.0 };
  const n2 = { id: 'cv2', x: 5.5, y: -4.0 };
  const n3 = { id: 'cv3', x: 5.5, y: 4.0 };
  const n4 = { id: 'cv4', x: 1.0, y: 4.0 };
  const n5 = { id: 'cv5', x: -5.5, y: 4.0 };
  const n6 = { id: 'cv6', x: 1.0, y: 0.2 };
  const n7 = { id: 'cv7', x: 5.5, y: 0.2 };
  const w = (a: string, b: string, openings: Wall['openings'] = [], h = 2.9): Wall => ({
    id: uid('w'),
    startNodeId: a,
    endNodeId: b,
    curveOffset: 0,
    thickness: 0.2,
    height: h,
    frontMaterial: { materialId: 'paint-chalk' },
    backMaterial: { materialId: 'paint-white' },
    openings,
  });
  const walls: Wall[] = [
    w('cv0', 'cv1', [{ id: uid('o'), kind: 'sliding-door', t: 0.5, width: 2.6, height: 2.35, sillHeight: 0, swing: 'left', flip: false, openAngle: 0, frameColor: '#25292e' }]),
    w('cv1', 'cv2', [{ id: uid('o'), kind: 'floor-window', t: 0.5, width: 2.2, height: 2.35, sillHeight: 0.1, swing: 'left', flip: false, openAngle: 0, frameColor: '#25292e' }]),
    w('cv2', 'cv7'),
    w('cv7', 'cv3', [{ id: uid('o'), kind: 'window', t: 0.5, width: 1.5, height: 1.35, sillHeight: 0.9, swing: 'left', flip: false, openAngle: 0, frameColor: '#25292e' }]),
    w('cv3', 'cv4'),
    w('cv4', 'cv5', [{ id: uid('o'), kind: 'double-door', t: 0.35, width: 1.6, height: 2.2, sillHeight: 0, swing: 'left', flip: false, openAngle: 25, frameColor: '#25292e' }]),
    w('cv5', 'cv0', [{ id: uid('o'), kind: 'floor-window', t: 0.5, width: 2.4, height: 2.35, sillHeight: 0.1, swing: 'left', flip: false, openAngle: 0, frameColor: '#25292e' }]),
    w('cv1', 'cv6', [{ id: uid('o'), kind: 'arch', t: 0.5, width: 1.5, height: 2.3, sillHeight: 0, swing: 'left', flip: false, openAngle: 0, frameColor: '#25292e' }]),
    w('cv6', 'cv7'),
    w('cv6', 'cv4', [{ id: uid('o'), kind: 'door', t: 0.45, width: 0.9, height: 2.1, sillHeight: 0, swing: 'left', flip: false, openAngle: 30, frameColor: '#25292e' }]),
  ];
  const items: PlacedItem[] = [
    { id: uid('i'), catalogId: 'outdoor-pool', name: 'Plunge Swimming Pool', x: -2.2, y: -6.1, z: 0, rotX: 0, rotY: 0, rotZ: 0, width: 4.6, depth: 2.6, height: 0.28, primaryColor: '#45b8d6', secondaryColor: '#dfdcd5', price: 9800 },
    { id: uid('i'), catalogId: 'outdoor-lounger', name: 'Poolside Sun Lounger', x: 2.2, y: -6.1, z: 0, rotX: 0, rotY: 0, rotZ: 0, width: 0.76, depth: 1.96, height: 0.58, primaryColor: '#f0ede7', secondaryColor: '#8d623b', price: 390 },
    { id: uid('i'), catalogId: 'outdoor-lounger', name: 'Poolside Sun Lounger', x: 3.4, y: -6.1, z: 0, rotX: 0, rotY: 0, rotZ: 0, width: 0.76, depth: 1.96, height: 0.58, primaryColor: '#f0ede7', secondaryColor: '#8d623b', price: 390 },
    { id: uid('i'), catalogId: 'outdoor-tree', name: 'Ornamental Olive Tree', x: -5.2, y: -6.2, z: 0, rotX: 0, rotY: 0, rotZ: 0, width: 1.5, depth: 1.5, height: 2.75, primaryColor: '#5c8549', secondaryColor: '#735338', price: 310 },
    { id: uid('i'), catalogId: 'sofa-sectional', name: 'L Shaped Sectional Sofa', x: -2.6, y: -1.1, z: 0, rotX: 0, rotY: 0, rotZ: 0, width: 2.7, depth: 1.85, height: 0.84, primaryColor: '#e2dcd2', secondaryColor: '#594735', price: 2450 },
    { id: uid('i'), catalogId: 'coffee-table-marble', name: 'Marble Plinth Coffee Table', x: -2.2, y: 0.1, z: 0, rotX: 0, rotY: 0, rotZ: 0, width: 1.2, depth: 0.72, height: 0.36, primaryColor: '#ebe9e4', price: 780 },
    { id: uid('i'), catalogId: 'kitchen-island', name: 'Waterfall Kitchen Island', x: -2.2, y: 2.1, z: 0, rotX: 0, rotY: 0, rotZ: 0, width: 2.4, depth: 0.96, height: 0.92, primaryColor: '#36414b', secondaryColor: '#f1f0ec', price: 1850 },
    { id: uid('i'), catalogId: 'bed-king', name: 'King Platform Bed', x: 3.4, y: -1.9, z: 0, rotX: 0, rotY: 0, rotZ: 0, width: 2.05, depth: 2.18, height: 1.12, primaryColor: '#f1eee8', secondaryColor: '#9e8468', price: 1640 },
    { id: uid('i'), catalogId: 'bath-tub', name: 'Freestanding Soaking Tub', x: 4.1, y: 2.8, z: 0, rotX: 0, rotY: 0, rotZ: 0, width: 1.72, depth: 0.82, height: 0.6, primaryColor: '#f8f9fa', secondaryColor: '#c4cad1', price: 1420 },
  ];
  return makeSimpleBlueprint(
    'Nordic Courtyard Villa',
    'Indoor outdoor single level pavilion with plunge pool terrace, sliding glass walls, and spa wing.',
    [n0, n1, n2, n3, n4, n5, n6, n7],
    walls,
    items,
    [
      { x: -2.2, y: 0, name: 'Pavilion Living', floorMat: 'stone-terrazzo', roomType: 'living' },
      { x: 3.2, y: -1.8, name: 'Courtyard Suite', floorMat: 'wood-ash', roomType: 'bedroom' },
      { x: 3.2, y: 2.1, name: 'Spa Bath', floorMat: 'stone-marble', roomType: 'bathroom' },
    ]
  );
}

function buildCreativeOffice(): Project {
  const n0 = { id: 'of0', x: -4.4, y: -3.0 };
  const n1 = { id: 'of1', x: 0.8, y: -3.0 };
  const n2 = { id: 'of2', x: 4.4, y: -3.0 };
  const n3 = { id: 'of3', x: 4.4, y: 3.0 };
  const n4 = { id: 'of4', x: 0.8, y: 3.0 };
  const n5 = { id: 'of5', x: -4.4, y: 3.0 };
  const w = (a: string, b: string, openings: Wall['openings'] = []): Wall => ({
    id: uid('w'),
    startNodeId: a,
    endNodeId: b,
    curveOffset: 0,
    thickness: 0.16,
    height: 2.9,
    frontMaterial: { materialId: 'paint-white' },
    backMaterial: { materialId: 'paint-white' },
    openings,
  });
  const walls = [
    w('of0', 'of1', [{ id: uid('o'), kind: 'floor-window', t: 0.5, width: 2.6, height: 2.35, sillHeight: 0.15, swing: 'left', flip: false, openAngle: 0, frameColor: '#1f2328' }]),
    w('of1', 'of2', [{ id: uid('o'), kind: 'window', t: 0.5, width: 1.6, height: 1.4, sillHeight: 0.9, swing: 'left', flip: false, openAngle: 0, frameColor: '#1f2328' }]),
    w('of2', 'of3'),
    w('of3', 'of4'),
    w('of4', 'of5', [{ id: uid('o'), kind: 'door', t: 0.25, width: 0.95, height: 2.15, sillHeight: 0, swing: 'right', flip: false, openAngle: 25, frameColor: '#1f2328' }]),
    w('of5', 'of0', [{ id: uid('o'), kind: 'window', t: 0.5, width: 1.8, height: 1.4, sillHeight: 0.9, swing: 'left', flip: false, openAngle: 0, frameColor: '#1f2328' }]),
    w('of1', 'of4', [{ id: uid('o'), kind: 'sliding-door', t: 0.5, width: 2.0, height: 2.25, sillHeight: 0, swing: 'left', flip: false, openAngle: 0, frameColor: '#1f2328' }]),
  ];
  const items: PlacedItem[] = [
    { id: uid('i'), catalogId: 'desk-studio', name: 'Studio Writing Desk', x: -2.4, y: -1.4, z: 0, rotX: 0, rotY: 0, rotZ: 0, width: 1.6, depth: 0.75, height: 0.75, primaryColor: '#c69e6d', secondaryColor: '#23262b', price: 520 },
    { id: uid('i'), catalogId: 'office-chair', name: 'Ergonomic Task Chair', x: -2.4, y: -0.5, z: 0, rotX: 0, rotY: 0, rotZ: 0, width: 0.62, depth: 0.62, height: 1.02, primaryColor: '#32373e', secondaryColor: '#a7afb8', price: 420 },
    { id: uid('i'), catalogId: 'desk-studio', name: 'Studio Writing Desk', x: -2.4, y: 1.1, z: 0, rotX: 0, rotY: Math.PI, rotZ: 0, width: 1.6, depth: 0.75, height: 0.75, primaryColor: '#c69e6d', secondaryColor: '#23262b', price: 520 },
    { id: uid('i'), catalogId: 'office-chair', name: 'Ergonomic Task Chair', x: -2.4, y: 0.25, z: 0, rotX: 0, rotY: Math.PI, rotZ: 0, width: 0.62, depth: 0.62, height: 1.02, primaryColor: '#32373e', secondaryColor: '#a7afb8', price: 420 },
    { id: uid('i'), catalogId: 'bookshelf-tall', name: 'Architectural Bookshelf', x: -4.05, y: 0, z: 0, rotX: 0, rotY: Math.PI / 2, rotZ: 0, width: 2.2, depth: 0.36, height: 2.1, primaryColor: '#b99364', secondaryColor: '#26292e', price: 580 },
    { id: uid('i'), catalogId: 'dining-table-6', name: 'Conference Table', x: 2.6, y: 0, z: 0, rotX: 0, rotY: Math.PI / 2, rotZ: 0, width: 2.2, depth: 1.05, height: 0.76, primaryColor: '#6b4a33', secondaryColor: '#23262b', price: 1120 },
    { id: uid('i'), catalogId: 'decor-plant-large', name: 'Potted Fiddle Leaf Fig', x: 3.7, y: -2.2, z: 0, rotX: 0, rotY: 0, rotZ: 0, width: 0.58, depth: 0.58, height: 1.5, primaryColor: '#3f7647', secondaryColor: '#d9d1c4', price: 155 },
  ];
  return makeSimpleBlueprint(
    'Atelier Design Studio',
    'Dual workstation creative office separated from an acoustic meeting room by a sliding glass partition.',
    [n0, n1, n2, n3, n4, n5],
    walls,
    items,
    [
      { x: -1.8, y: 0, name: 'Work Studio', floorMat: 'stone-concrete', roomType: 'office' },
      { x: 2.6, y: 0, name: 'Meeting Room', floorMat: 'wood-oak', roomType: 'office' },
    ]
  );
}

function buildGardenKitchen(): Project {
  const n0 = { id: 'gk0', x: -4.2, y: -3.2 };
  const n1 = { id: 'gk1', x: 4.2, y: -3.2 };
  const n2 = { id: 'gk2', x: 4.2, y: 2.2 };
  const n3 = { id: 'gk3', x: -4.2, y: 2.2 };
  const w = (a: string, b: string, openings: Wall['openings'] = [], curveOffset = 0): Wall => ({
    id: uid('w'),
    startNodeId: a,
    endNodeId: b,
    curveOffset,
    thickness: 0.18,
    height: 2.8,
    frontMaterial: { materialId: 'stone-white-brick' },
    backMaterial: { materialId: 'paint-chalk' },
    openings,
  });
  const walls = [
    w('gk0', 'gk1', [{ id: uid('o'), kind: 'window', t: 0.5, width: 2.4, height: 1.35, sillHeight: 0.95, swing: 'left', flip: false, openAngle: 0, frameColor: '#25292e' }]),
    w('gk1', 'gk2', [], 0.35),
    w('gk2', 'gk3', [{ id: uid('o'), kind: 'sliding-door', t: 0.5, width: 2.8, height: 2.25, sillHeight: 0, swing: 'left', flip: false, openAngle: 0, frameColor: '#25292e' }]),
    w('gk3', 'gk0', [{ id: uid('o'), kind: 'door', t: 0.35, width: 0.92, height: 2.1, sillHeight: 0, swing: 'left', flip: false, openAngle: 25, frameColor: '#25292e' }]),
  ];
  const items: PlacedItem[] = [
    { id: uid('i'), catalogId: 'kitchen-sink', name: 'Kitchen Sink Unit', x: -1.8, y: -2.7, z: 0, rotX: 0, rotY: 0, rotZ: 0, width: 1.3, depth: 0.62, height: 0.9, primaryColor: '#f2f1ed', secondaryColor: '#b8bec6', price: 790 },
    { id: uid('i'), catalogId: 'appliance-stove', name: 'Induction Range & Oven', x: -0.5, y: -2.7, z: 0, rotX: 0, rotY: 0, rotZ: 0, width: 0.8, depth: 0.65, height: 0.92, primaryColor: '#343940', secondaryColor: '#b7bec6', price: 1380 },
    { id: uid('i'), catalogId: 'appliance-fridge', name: 'French Door Refrigerator', x: 0.7, y: -2.65, z: 0, rotX: 0, rotY: 0, rotZ: 0, width: 0.92, depth: 0.74, height: 1.85, primaryColor: '#cfd5dc', secondaryColor: '#8f98a3', price: 1950 },
    { id: uid('i'), catalogId: 'kitchen-island', name: 'Waterfall Kitchen Island', x: -0.7, y: -0.8, z: 0, rotX: 0, rotY: 0, rotZ: 0, width: 2.4, depth: 0.98, height: 0.92, primaryColor: '#2b5e49', secondaryColor: '#f1f0ec', price: 1850 },
    { id: uid('i'), catalogId: 'dining-table-6', name: 'Six Seat Oak Dining Table', x: 2.2, y: 0.4, z: 0, rotX: 0, rotY: Math.PI / 2, rotZ: 0, width: 1.9, depth: 0.96, height: 0.76, primaryColor: '#be9565', secondaryColor: '#2f3237', price: 1120 },
    { id: uid('i'), catalogId: 'outdoor-pergola', name: 'Timber Garden Pergola', x: 0, y: 4.1, z: 0, rotX: 0, rotY: 0, rotZ: 0, width: 3.8, depth: 2.6, height: 2.55, primaryColor: '#8c603a', secondaryColor: '#6d4829', price: 2650 },
    { id: uid('i'), catalogId: 'outdoor-bbq', name: 'Stainless BBQ Grill Station', x: -2.8, y: 3.7, z: 0, rotX: 0, rotY: Math.PI, rotZ: 0, width: 1.35, depth: 0.62, height: 1.16, primaryColor: '#b7bec6', secondaryColor: '#25292e', price: 880 },
  ];
  return makeSimpleBlueprint(
    'Terrace Kitchen & Pergola',
    'Open entertainer kitchen with emerald waterfall island flowing onto a cedar garden pergola and grill deck.',
    [n0, n1, n2, n3],
    walls,
    items,
    [{ x: 0, y: -0.5, name: 'Kitchen & Dining', floorMat: 'wood-herringbone', roomType: 'kitchen' }]
  );
}

let cachedEntries: GalleryEntry[] | null = null;

export function getGalleryEntries(): GalleryEntry[] {
  if (cachedEntries) return cachedEntries;
  cachedEntries = [
    {
      id: 'gal-loft-studio',
      title: 'Modern Loft Studio',
      category: 'studio',
      author: 'Hannah Lindqvist',
      location: 'Copenhagen, DK',
      publishedAt: 'Nov 19, 2026',
      likes: 418,
      views: 6824,
      tags: ['Curved Wall', 'Open Plan', 'Herringbone', 'Studio'],
      notes: 'Uses a sweeping fluted oak accent wall to anchor the lounge while keeping plumbing grouped along the east partition.',
      project: createStudioProject('space_default'),
    },
    {
      id: 'gal-courtyard-villa',
      title: 'Nordic Courtyard Villa',
      category: 'outdoor',
      author: 'Mateo Alvarez',
      location: 'Valencia, ES',
      publishedAt: 'Dec 02, 2026',
      likes: 639,
      views: 9412,
      tags: ['Pool', 'Courtyard', 'Terrazzo', 'Villa'],
      notes: 'Designed around a sunlit plunge pool deck accessed through wide sliding glass panels directly from the living pavilion.',
      project: buildCourtyardVilla(),
    },
    {
      id: 'gal-parkview-1br',
      title: 'Parkview One Bedroom',
      category: 'apartment',
      author: 'Priya Ramanathan',
      location: 'Toronto, CA',
      publishedAt: 'Nov 27, 2026',
      likes: 312,
      views: 5190,
      tags: ['Balcony', 'Home Office', 'Apartment', 'Spa Bath'],
      notes: 'Balances a full six seat dining table, recessed work desk, and private cedar terrace inside an 85 m² urban footprint.',
      project: createApartmentProject('space_default'),
    },
    {
      id: 'gal-cedar-twostory',
      title: 'Cedar Ridge Two Story',
      category: 'house',
      author: 'Daniel Okafor',
      location: 'Portland, US',
      publishedAt: 'Nov 11, 2026',
      likes: 527,
      views: 8340,
      tags: ['Two Story', 'Staircase', 'Gabled Roof', 'Family Home'],
      notes: 'Separates entertaining spaces on the ground level from a quiet primary suite and upper study connected by an oak stair run.',
      project: createTwoStoryProject('space_default'),
    },
    {
      id: 'gal-atelier-office',
      title: 'Atelier Design Studio',
      category: 'office',
      author: 'Claire Beaulieu',
      location: 'Lyon, FR',
      publishedAt: 'Dec 05, 2026',
      likes: 244,
      views: 3785,
      tags: ['Workspace', 'Glass Partition', 'Concrete', 'Office'],
      notes: 'Pairs dual collaborative drafting desks with a glazed acoustic conference room and full height shelving wall.',
      project: buildCreativeOffice(),
    },
    {
      id: 'gal-terrace-kitchen',
      title: 'Terrace Kitchen & Pergola',
      category: 'outdoor',
      author: 'Kenji Takahashi',
      location: 'Osaka, JP',
      publishedAt: 'Dec 07, 2026',
      likes: 389,
      views: 6103,
      tags: ['Kitchen Island', 'Pergola', 'BBQ Deck', 'Curved Wall'],
      notes: 'Connects an emerald waterfall kitchen island straight to a shaded timber garden pergola for year round hosting.',
      project: buildGardenKitchen(),
    },
  ];
  return cachedEntries;
}
