import type { CatalogDomain } from '../core/schema/types';

export type FurnitureArchetype =
  | 'sofa'
  | 'sectional'
  | 'armchair'
  | 'ottoman'
  | 'coffee-table'
  | 'tv-console'
  | 'bookshelf'
  | 'dining-table'
  | 'chair'
  | 'bar-stool'
  | 'bed'
  | 'nightstand'
  | 'wardrobe'
  | 'dresser'
  | 'desk'
  | 'office-chair'
  | 'bench'
  | 'cabinet'
  | 'kitchen-island'
  | 'sink-counter'
  | 'fridge'
  | 'stove'
  | 'washer'
  | 'tv'
  | 'bathtub'
  | 'shower'
  | 'vanity'
  | 'toilet'
  | 'mirror'
  | 'chandelier'
  | 'pendant'
  | 'floor-lamp'
  | 'table-lamp'
  | 'sconce'
  | 'rug'
  | 'plant'
  | 'wall-art'
  | 'fireplace'
  | 'curtains'
  | 'patio-set'
  | 'lounger'
  | 'bbq'
  | 'pool'
  | 'pergola'
  | 'tree'
  | 'column';

export interface CatalogItemDef {
  id: string;
  name: string;
  domain: CatalogDomain;
  subcategory: string;
  archetype: FurnitureArchetype;
  width: number; // meters (X)
  depth: number; // meters (Y in 2D / Z in 3D)
  height: number; // meters (Z elevation / Y in 3D)
  defaultZ: number; // elevation from floor
  primaryColor: string;
  secondaryColor: string;
  price: number;
  emitsLight?: boolean;
  tags: string[];
}

export const CATALOG_ITEMS: CatalogItemDef[] = [
  // Furniture — Living
  { id: 'sofa-3seat', name: '3 Seater Linen Sofa', domain: 'furniture', subcategory: 'Seating', archetype: 'sofa', width: 2.2, depth: 0.94, height: 0.84, defaultZ: 0, primaryColor: '#dfd8cc', secondaryColor: '#5c4632', price: 1290, tags: ['living', 'sofa', 'couch'] },
  { id: 'sofa-velvet', name: 'Emerald Velvet Sofa', domain: 'furniture', subcategory: 'Seating', archetype: 'sofa', width: 2.1, depth: 0.9, height: 0.82, defaultZ: 0, primaryColor: '#2d634d', secondaryColor: '#c8a556', price: 1580, tags: ['living', 'sofa', 'velvet'] },
  { id: 'sofa-sectional', name: 'L Shaped Sectional Sofa', domain: 'furniture', subcategory: 'Seating', archetype: 'sectional', width: 2.7, depth: 1.85, height: 0.84, defaultZ: 0, primaryColor: '#c8c3ba', secondaryColor: '#3f3a35', price: 2450, tags: ['living', 'sectional', 'l-shape'] },
  { id: 'armchair-boucle', name: 'Boucle Lounge Armchair', domain: 'furniture', subcategory: 'Seating', archetype: 'armchair', width: 0.86, depth: 0.84, height: 0.8, defaultZ: 0, primaryColor: '#eee8dc', secondaryColor: '#7a593c', price: 540, tags: ['living', 'chair', 'accent'] },
  { id: 'armchair-leather', name: 'Cognac Leather Club Chair', domain: 'furniture', subcategory: 'Seating', archetype: 'armchair', width: 0.88, depth: 0.86, height: 0.82, defaultZ: 0, primaryColor: '#9c5a32', secondaryColor: '#2b2d30', price: 690, tags: ['living', 'leather', 'chair'] },
  { id: 'ottoman-round', name: 'Upholstered Ottoman', domain: 'furniture', subcategory: 'Seating', archetype: 'ottoman', width: 0.72, depth: 0.72, height: 0.42, defaultZ: 0, primaryColor: '#d9cfc0', secondaryColor: '#c8a556', price: 240, tags: ['living', 'ottoman', 'footstool'] },
  { id: 'coffee-table-oak', name: 'Oak Coffee Table', domain: 'furniture', subcategory: 'Tables', archetype: 'coffee-table', width: 1.25, depth: 0.68, height: 0.42, defaultZ: 0, primaryColor: '#c59d6c', secondaryColor: '#2a2d32', price: 410, tags: ['living', 'table'] },
  { id: 'coffee-table-marble', name: 'Marble Plinth Coffee Table', domain: 'furniture', subcategory: 'Tables', archetype: 'coffee-table', width: 1.15, depth: 0.72, height: 0.36, defaultZ: 0, primaryColor: '#ebe9e4', secondaryColor: '#d5d2ca', price: 780, tags: ['living', 'marble', 'table'] },
  { id: 'tv-console', name: 'Low Media Console', domain: 'furniture', subcategory: 'Storage', archetype: 'tv-console', width: 1.85, depth: 0.45, height: 0.52, defaultZ: 0, primaryColor: '#7b5539', secondaryColor: '#23262b', price: 620, tags: ['living', 'tv', 'storage'] },
  { id: 'bookshelf-tall', name: 'Architectural Bookshelf', domain: 'furniture', subcategory: 'Storage', archetype: 'bookshelf', width: 1.2, depth: 0.36, height: 2.05, defaultZ: 0, primaryColor: '#b99364', secondaryColor: '#26292e', price: 580, tags: ['living', 'office', 'shelf'] },

  // Furniture — Dining & Bedroom & Office
  { id: 'dining-table-6', name: 'Six Seat Oak Dining Table', domain: 'furniture', subcategory: 'Dining', archetype: 'dining-table', width: 1.95, depth: 0.96, height: 0.76, defaultZ: 0, primaryColor: '#be9565', secondaryColor: '#2f3237', price: 1120, tags: ['dining', 'table'] },
  { id: 'dining-table-4', name: 'Compact Bistro Table', domain: 'furniture', subcategory: 'Dining', archetype: 'dining-table', width: 1.2, depth: 0.85, height: 0.75, defaultZ: 0, primaryColor: '#d6c1a3', secondaryColor: '#2e3136', price: 640, tags: ['dining', 'kitchen', 'table'] },
  { id: 'dining-chair', name: 'Wishbone Dining Chair', domain: 'furniture', subcategory: 'Dining', archetype: 'chair', width: 0.52, depth: 0.54, height: 0.82, defaultZ: 0, primaryColor: '#b98f5c', secondaryColor: '#e9e2d4', price: 185, tags: ['dining', 'chair'] },
  { id: 'bar-stool', name: 'Counter Bar Stool', domain: 'furniture', subcategory: 'Dining', archetype: 'bar-stool', width: 0.44, depth: 0.44, height: 0.78, defaultZ: 0, primaryColor: '#8d5b3a', secondaryColor: '#23262a', price: 165, tags: ['kitchen', 'stool', 'island'] },
  { id: 'bed-king', name: 'King Platform Bed', domain: 'furniture', subcategory: 'Bedroom', archetype: 'bed', width: 2.05, depth: 2.18, height: 1.12, defaultZ: 0, primaryColor: '#f1eee8', secondaryColor: '#9e8468', price: 1640, tags: ['bedroom', 'bed', 'king'] },
  { id: 'bed-queen', name: 'Queen Upholstered Bed', domain: 'furniture', subcategory: 'Bedroom', archetype: 'bed', width: 1.68, depth: 2.12, height: 1.08, defaultZ: 0, primaryColor: '#eae7e1', secondaryColor: '#6f7982', price: 1280, tags: ['bedroom', 'bed', 'queen'] },
  { id: 'bed-single', name: 'Single Daybed', domain: 'furniture', subcategory: 'Bedroom', archetype: 'bed', width: 1.06, depth: 2.04, height: 0.92, defaultZ: 0, primaryColor: '#ebe8e0', secondaryColor: '#b89469', price: 720, tags: ['bedroom', 'kids', 'single'] },
  { id: 'nightstand', name: 'Fluted Bedside Nightstand', domain: 'furniture', subcategory: 'Bedroom', archetype: 'nightstand', width: 0.52, depth: 0.44, height: 0.56, defaultZ: 0, primaryColor: '#b88e5e', secondaryColor: '#c8a556', price: 245, tags: ['bedroom', 'table'] },
  { id: 'wardrobe-double', name: 'Double Door Wardrobe', domain: 'furniture', subcategory: 'Bedroom', archetype: 'wardrobe', width: 1.5, depth: 0.62, height: 2.2, defaultZ: 0, primaryColor: '#edeae4', secondaryColor: '#484d54', price: 1180, tags: ['bedroom', 'closet', 'storage'] },
  { id: 'dresser-6', name: 'Six Drawer Dresser', domain: 'furniture', subcategory: 'Bedroom', archetype: 'dresser', width: 1.45, depth: 0.5, height: 0.86, defaultZ: 0, primaryColor: '#a87d52', secondaryColor: '#2d3136', price: 740, tags: ['bedroom', 'dresser'] },
  { id: 'desk-studio', name: 'Studio Writing Desk', domain: 'furniture', subcategory: 'Office', archetype: 'desk', width: 1.45, depth: 0.7, height: 0.75, defaultZ: 0, primaryColor: '#c69e6d', secondaryColor: '#23262b', price: 520, tags: ['office', 'desk', 'work'] },
  { id: 'office-chair', name: 'Ergonomic Task Chair', domain: 'furniture', subcategory: 'Office', archetype: 'office-chair', width: 0.62, depth: 0.62, height: 1.02, defaultZ: 0, primaryColor: '#32373e', secondaryColor: '#a7afb8', price: 420, tags: ['office', 'chair'] },
  { id: 'entry-bench', name: 'Entryway Timber Bench', domain: 'furniture', subcategory: 'Seating', archetype: 'bench', width: 1.3, depth: 0.42, height: 0.46, defaultZ: 0, primaryColor: '#b58a5b', secondaryColor: '#2c3035', price: 290, tags: ['hallway', 'bench'] },

  // Kitchen & Appliances
  { id: 'kitchen-base', name: 'Base Kitchen Cabinet', domain: 'kitchen', subcategory: 'Cabinetry', archetype: 'cabinet', width: 0.9, depth: 0.62, height: 0.9, defaultZ: 0, primaryColor: '#f2f1ed', secondaryColor: '#d9d6cf', price: 460, tags: ['kitchen', 'cabinet'] },
  { id: 'kitchen-upper', name: 'Wall Upper Cabinet', domain: 'kitchen', subcategory: 'Cabinetry', archetype: 'cabinet', width: 0.9, depth: 0.36, height: 0.76, defaultZ: 1.48, primaryColor: '#f2f1ed', secondaryColor: '#c7a477', price: 320, tags: ['kitchen', 'upper', 'cabinet'] },
  { id: 'kitchen-island', name: 'Waterfall Kitchen Island', domain: 'kitchen', subcategory: 'Cabinetry', archetype: 'kitchen-island', width: 2.2, depth: 0.95, height: 0.92, defaultZ: 0, primaryColor: '#36414b', secondaryColor: '#f1f0ec', price: 1850, tags: ['kitchen', 'island'] },
  { id: 'kitchen-sink', name: 'Kitchen Sink Unit', domain: 'kitchen', subcategory: 'Cabinetry', archetype: 'sink-counter', width: 1.2, depth: 0.62, height: 0.9, defaultZ: 0, primaryColor: '#f2f1ed', secondaryColor: '#b8bec6', price: 790, tags: ['kitchen', 'sink'] },
  { id: 'appliance-fridge', name: 'French Door Refrigerator', domain: 'kitchen', subcategory: 'Appliances', archetype: 'fridge', width: 0.9, depth: 0.74, height: 1.85, defaultZ: 0, primaryColor: '#cfd5dc', secondaryColor: '#8f98a3', price: 1950, tags: ['kitchen', 'fridge', 'appliance'] },
  { id: 'appliance-stove', name: 'Induction Range & Oven', domain: 'kitchen', subcategory: 'Appliances', archetype: 'stove', width: 0.76, depth: 0.65, height: 0.92, defaultZ: 0, primaryColor: '#343940', secondaryColor: '#b7bec6', price: 1380, tags: ['kitchen', 'oven', 'stove'] },
  { id: 'appliance-washer', name: 'Front Load Washer Dryer', domain: 'kitchen', subcategory: 'Appliances', archetype: 'washer', width: 0.64, depth: 0.64, height: 0.86, defaultZ: 0, primaryColor: '#f4f5f6', secondaryColor: '#3b414a', price: 890, tags: ['laundry', 'appliance'] },
  { id: 'appliance-tv', name: '65 Inch OLED TV', domain: 'kitchen', subcategory: 'Electronics', archetype: 'tv', width: 1.45, depth: 0.14, height: 0.86, defaultZ: 0.54, primaryColor: '#17191c', secondaryColor: '#41474f', price: 1490, tags: ['living', 'tv', 'electronics'] },

  // Bathroom & Plumbing
  { id: 'bath-tub', name: 'Freestanding Soaking Tub', domain: 'bathroom', subcategory: 'Fixtures', archetype: 'bathtub', width: 1.72, depth: 0.82, height: 0.6, defaultZ: 0, primaryColor: '#f8f9fa', secondaryColor: '#c4cad1', price: 1420, tags: ['bathroom', 'tub'] },
  { id: 'bath-shower', name: 'Walk In Glass Shower', domain: 'bathroom', subcategory: 'Fixtures', archetype: 'shower', width: 1.15, depth: 0.95, height: 2.15, defaultZ: 0, primaryColor: '#e8ecef', secondaryColor: '#2b3036', price: 1260, tags: ['bathroom', 'shower'] },
  { id: 'bath-vanity', name: 'Double Basin Vanity', domain: 'bathroom', subcategory: 'Fixtures', archetype: 'vanity', width: 1.25, depth: 0.52, height: 0.86, defaultZ: 0, primaryColor: '#b58d60', secondaryColor: '#f5f6f7', price: 940, tags: ['bathroom', 'sink', 'vanity'] },
  { id: 'bath-toilet', name: 'Modern Wall Hung Toilet', domain: 'bathroom', subcategory: 'Fixtures', archetype: 'toilet', width: 0.42, depth: 0.64, height: 0.78, defaultZ: 0, primaryColor: '#f8f9fa', secondaryColor: '#d0d5dc', price: 480, tags: ['bathroom', 'toilet'] },
  { id: 'bath-mirror', name: 'Backlit Round Mirror', domain: 'bathroom', subcategory: 'Accessories', archetype: 'mirror', width: 0.82, depth: 0.06, height: 0.82, defaultZ: 1.2, primaryColor: '#d7e2ea', secondaryColor: '#c8a556', price: 260, tags: ['bathroom', 'mirror'] },

  // Lighting (emits real 3D interior point light when interiorLightsOn is enabled)
  { id: 'light-chandelier', name: 'Brass Globe Chandelier', domain: 'lighting', subcategory: 'Ceiling', archetype: 'chandelier', width: 0.78, depth: 0.78, height: 0.58, defaultZ: 2.18, primaryColor: '#c8a556', secondaryColor: '#fff6e0', price: 580, emitsLight: true, tags: ['lighting', 'dining', 'ceiling'] },
  { id: 'light-pendant', name: 'Dome Pendant Lamp', domain: 'lighting', subcategory: 'Ceiling', archetype: 'pendant', width: 0.42, depth: 0.42, height: 0.45, defaultZ: 2.25, primaryColor: '#2b3036', secondaryColor: '#fff5dc', price: 210, emitsLight: true, tags: ['lighting', 'kitchen', 'pendant'] },
  { id: 'light-floor', name: 'Arc Floor Lamp', domain: 'lighting', subcategory: 'Floor', archetype: 'floor-lamp', width: 0.55, depth: 0.55, height: 1.78, defaultZ: 0, primaryColor: '#2a2e33', secondaryColor: '#fff3d6', price: 320, emitsLight: true, tags: ['lighting', 'living', 'lamp'] },
  { id: 'light-table', name: 'Ceramic Table Lamp', domain: 'lighting', subcategory: 'Table', archetype: 'table-lamp', width: 0.32, depth: 0.32, height: 0.48, defaultZ: 0.56, primaryColor: '#dfd7c8', secondaryColor: '#fff5df', price: 140, emitsLight: true, tags: ['lighting', 'bedroom', 'lamp'] },
  { id: 'light-sconce', name: 'Linear Wall Sconce', domain: 'lighting', subcategory: 'Wall', archetype: 'sconce', width: 0.16, depth: 0.14, height: 0.42, defaultZ: 1.65, primaryColor: '#c8a556', secondaryColor: '#fff5dc', price: 160, emitsLight: true, tags: ['lighting', 'wall'] },

  // Home Decor
  { id: 'decor-rug-large', name: 'Woven Wool Area Rug', domain: 'decor', subcategory: 'Textiles', archetype: 'rug', width: 2.6, depth: 1.85, height: 0.025, defaultZ: 0, primaryColor: '#ddd5c7', secondaryColor: '#b7ab97', price: 420, tags: ['decor', 'rug', 'living'] },
  { id: 'decor-rug-runner', name: 'Hallway Runner Rug', domain: 'decor', subcategory: 'Textiles', archetype: 'rug', width: 2.4, depth: 0.8, height: 0.02, defaultZ: 0, primaryColor: '#cfc5b4', secondaryColor: '#8d7f6b', price: 195, tags: ['decor', 'rug', 'hallway'] },
  { id: 'decor-plant-large', name: 'Potted Fiddle Leaf Fig', domain: 'decor', subcategory: 'Plants', archetype: 'plant', width: 0.56, depth: 0.56, height: 1.48, defaultZ: 0, primaryColor: '#3f7647', secondaryColor: '#d9d1c4', price: 155, tags: ['decor', 'plant', 'green'] },
  { id: 'decor-plant-small', name: 'Tabletop Monstera Pot', domain: 'decor', subcategory: 'Plants', archetype: 'plant', width: 0.34, depth: 0.34, height: 0.56, defaultZ: 0, primaryColor: '#488652', secondaryColor: '#c47b60', price: 68, tags: ['decor', 'plant'] },
  { id: 'decor-art-large', name: 'Framed Canvas Artwork', domain: 'decor', subcategory: 'Wall Decor', archetype: 'wall-art', width: 1.25, depth: 0.05, height: 0.88, defaultZ: 1.25, primaryColor: '#e6dfd1', secondaryColor: '#2c3035', price: 280, tags: ['decor', 'art', 'wall'] },
  { id: 'decor-fireplace', name: 'Modern Hearth Fireplace', domain: 'decor', subcategory: 'Features', archetype: 'fireplace', width: 1.4, depth: 0.45, height: 1.15, defaultZ: 0, primaryColor: '#e4e1da', secondaryColor: '#22252a', price: 1680, emitsLight: true, tags: ['decor', 'living', 'fireplace'] },
  { id: 'decor-curtains', name: 'Sheer Linen Curtains', domain: 'decor', subcategory: 'Windows', archetype: 'curtains', width: 1.9, depth: 0.16, height: 2.55, defaultZ: 0, primaryColor: '#f0ede7', secondaryColor: '#363b42', price: 240, tags: ['decor', 'windows', 'curtains'] },

  // Outdoor & Structural Accents
  { id: 'outdoor-lounge', name: 'Teak Patio Lounge Set', domain: 'outdoor', subcategory: 'Patio', archetype: 'patio-set', width: 2.2, depth: 1.6, height: 0.78, defaultZ: 0, primaryColor: '#a47449', secondaryColor: '#ece8df', price: 1490, tags: ['outdoor', 'patio', 'terrace'] },
  { id: 'outdoor-lounger', name: 'Poolside Sun Lounger', domain: 'outdoor', subcategory: 'Patio', archetype: 'lounger', width: 0.76, depth: 1.96, height: 0.58, defaultZ: 0, primaryColor: '#f0ede7', secondaryColor: '#8d623b', price: 390, tags: ['outdoor', 'pool'] },
  { id: 'outdoor-bbq', name: 'Stainless BBQ Grill Station', domain: 'outdoor', subcategory: 'Patio', archetype: 'bbq', width: 1.35, depth: 0.62, height: 1.16, defaultZ: 0, primaryColor: '#b7bec6', secondaryColor: '#25292e', price: 880, tags: ['outdoor', 'bbq'] },
  { id: 'outdoor-pool', name: 'Plunge Swimming Pool', domain: 'outdoor', subcategory: 'Landscape', archetype: 'pool', width: 4.2, depth: 2.5, height: 0.28, defaultZ: 0, primaryColor: '#45b8d6', secondaryColor: '#dfdcd5', price: 9800, tags: ['outdoor', 'pool', 'water'] },
  { id: 'outdoor-pergola', name: 'Timber Garden Pergola', domain: 'outdoor', subcategory: 'Landscape', archetype: 'pergola', width: 3.4, depth: 2.8, height: 2.55, defaultZ: 0, primaryColor: '#8c603a', secondaryColor: '#6d4829', price: 2650, tags: ['outdoor', 'pergola'] },
  { id: 'outdoor-tree', name: 'Ornamental Olive Tree', domain: 'outdoor', subcategory: 'Landscape', archetype: 'tree', width: 1.5, depth: 1.5, height: 2.75, defaultZ: 0, primaryColor: '#5c8549', secondaryColor: '#735338', price: 310, tags: ['outdoor', 'tree', 'garden'] },
  { id: 'struct-column', name: 'Architectural Column', domain: 'construction', subcategory: 'Structure', archetype: 'column', width: 0.34, depth: 0.34, height: 2.8, defaultZ: 0, primaryColor: '#f0eee8', secondaryColor: '#d4d0c8', price: 340, tags: ['construction', 'column', 'pillar'] },
];

export const CATALOG_MAP = new Map<string, CatalogItemDef>(CATALOG_ITEMS.map((c) => [c.id, c]));

export function getCatalogItem(id: string): CatalogItemDef | undefined {
  return CATALOG_MAP.get(id);
}

export const DOMAIN_META: Array<{ id: CatalogDomain; label: string; description: string }> = [
  { id: 'construction', label: 'Build', description: 'Walls, rooms, doors, windows, stairs' },
  { id: 'furniture', label: 'Furniture', description: 'Sofas, beds, tables, chairs, desks' },
  { id: 'kitchen', label: 'Kitchen', description: 'Cabinets, islands, appliances, TV' },
  { id: 'bathroom', label: 'Bath', description: 'Tubs, showers, vanities, plumbing' },
  { id: 'lighting', label: 'Lighting', description: 'Chandeliers, pendants, lamps' },
  { id: 'decor', label: 'Decor', description: 'Rugs, plants, artwork, curtains' },
  { id: 'outdoor', label: 'Outdoor', description: 'Patio, pool, pergola, trees' },
  { id: 'materials', label: 'Finishes', description: 'Wood, tile, marble, paint, textures' },
];
