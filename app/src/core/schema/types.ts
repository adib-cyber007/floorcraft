export type UnitSystem = 'metric' | 'imperial';

export type AppScreen = 'portal' | 'gallery' | 'dashboard' | 'studio';

export type CollabRole = 'edit' | 'comment' | 'view';

export interface CommentReply {
  id: string;
  author: string;
  text: string;
  createdAt: string;
}

export interface CommentPin {
  id: string;
  floorId: string;
  x: number;
  y: number;
  author: string;
  color: string;
  text: string;
  resolved: boolean;
  replies: CommentReply[];
  createdAt: string;
}

export interface CollaboratorPresence {
  clientId: string;
  name: string;
  color: string;
  role: CollabRole;
  viewMode: ViewMode;
  cursor?: Vec2;
}

export type ViewMode = '2d' | '3d' | 'split' | 'moodboard';

export type CameraMode = 'orbit' | 'walkthrough';

export type WallCutawayMode = 'full' | 'auto' | 'low';

export type ToolId =
  | 'select'
  | 'pan'
  | 'wall'
  | 'curved-wall'
  | 'room'
  | 'split-wall'
  | 'door'
  | 'window'
  | 'arch'
  | 'stair'
  | 'ruler'
  | 'eyedropper'
  | 'comment';

export type RoomShapePreset = 'rectangle' | 'l-shape' | 't-shape' | 'octagon';

export type OpeningKind =
  | 'door'
  | 'double-door'
  | 'sliding-door'
  | 'window'
  | 'bay-window'
  | 'floor-window'
  | 'arch';

export type RoomType =
  | 'living'
  | 'bedroom'
  | 'kitchen'
  | 'bathroom'
  | 'dining'
  | 'office'
  | 'hallway'
  | 'balcony'
  | 'garage'
  | 'outdoor'
  | 'other';

export type CatalogDomain =
  | 'construction'
  | 'furniture'
  | 'kitchen'
  | 'bathroom'
  | 'lighting'
  | 'decor'
  | 'outdoor'
  | 'materials';

export interface Vec2 {
  x: number;
  y: number;
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface MaterialRef {
  materialId: string;
  colorOverride?: string;
  scale?: number;
}

export interface WallNode {
  id: string;
  x: number;
  y: number;
}

export interface Opening {
  id: string;
  kind: OpeningKind;
  t: number; // 0..1 parametric center along wall
  width: number; // meters
  height: number; // meters
  sillHeight: number; // meters from floor
  swing: 'left' | 'right';
  flip: boolean; // flip side of wall
  openAngle: number; // degrees for 3D door preview (0..110)
  frameColor: string;
}

export interface Wall {
  id: string;
  startNodeId: string;
  endNodeId: string;
  curveOffset: number; // perpendicular midpoint bulge in meters (0 = straight)
  thickness: number; // meters (default 0.16)
  height: number; // meters (default 2.8)
  frontMaterial: MaterialRef;
  backMaterial: MaterialRef;
  openings: Opening[];
  locked?: boolean;
  hidden?: boolean;
}

export interface Room {
  id: string;
  name: string;
  roomType: RoomType;
  nodeIds: string[];
  polygon: Vec2[];
  area: number; // m²
  perimeter: number; // m
  centroid: Vec2;
  floorElevation: number; // meters above floor base (for split levels / platforms)
  ceilingHeight: number; // meters
  floorMaterial: MaterialRef;
  ceilingMaterial: MaterialRef;
  showCeiling: boolean;
  locked?: boolean;
}

export interface PlacedItem {
  id: string;
  catalogId: string;
  customModelId?: string;
  name: string;
  x: number; // meters
  y: number; // meters (plan Y -> 3D Z)
  z: number; // elevation meters from floor
  rotX: number; // radians
  rotY: number; // radians (2D yaw)
  rotZ: number; // radians
  width: number; // meters
  depth: number; // meters
  height: number; // meters
  primaryColor?: string;
  secondaryColor?: string;
  primaryMaterialId?: string;
  groupId?: string;
  locked?: boolean;
  hidden?: boolean;
  price?: number;
}

export type StairStyle = 'straight' | 'l-shape' | 'spiral';

export interface Stair {
  id: string;
  x: number;
  y: number;
  rotY: number; // radians
  width: number; // meters
  length: number; // meters
  height: number; // meters
  steps: number;
  style: StairStyle;
  materialId: string;
  railingColor: string;
  locked?: boolean;
  hidden?: boolean;
}

export interface BlueprintUnderlay {
  dataUrl: string;
  fileName: string;
  widthMeters: number;
  heightMeters: number;
  offsetX: number;
  offsetY: number;
  opacity: number;
  rotation: number;
  locked: boolean;
  visible: boolean;
}

export interface Floor {
  id: string;
  name: string;
  levelIndex: number;
  elevationY: number; // meters
  defaultWallHeight: number;
  showRoof: boolean;
  roofStyle: 'flat' | 'gabled' | 'hipped';
  roofMaterial: MaterialRef;
  underlay?: BlueprintUnderlay;
  nodes: WallNode[];
  walls: Wall[];
  rooms: Room[];
  items: PlacedItem[];
  stairs: Stair[];
}

export interface ItemGroup {
  id: string;
  name: string;
  itemIds: string[];
}

export interface CustomTexture {
  id: string;
  name: string;
  dataUrl: string;
  repeatX: number;
  repeatY: number;
  roughness: number;
  metalness: number;
}

export interface CustomModelAsset {
  id: string;
  name: string;
  format: 'glb' | 'gltf' | 'obj';
  dataUrl: string;
  width: number;
  depth: number;
  height: number;
  price: number;
  createdAt: string;
}

export interface CameraBookmark {
  id: string;
  name: string;
  position: Vec3;
  target: Vec3;
  fov: number;
  mode: CameraMode;
}

export interface MoodboardCard {
  id: string;
  kind: 'note' | 'swatch' | 'image' | 'item' | 'snapshot';
  title: string;
  body?: string;
  color?: string;
  materialId?: string;
  imageUrl?: string;
  catalogId?: string;
  price?: number;
  x: number;
  y: number;
  width: number;
  height: number;
  zIndex: number;
}

export interface EnvironmentSettings {
  sunAzimuth: number; // degrees 0..360
  sunElevation: number; // degrees 5..85
  sunIntensity: number; // 0..2.5
  ambientIntensity: number; // 0..1.5
  interiorLightsOn: boolean;
  skyPreset: 'daylight' | 'golden' | 'overcast' | 'evening';
  canvasBgColor: string;
  gridSize: number; // meters (0.25, 0.5, 1.0)
  showGrid: boolean;
  showDimensions: boolean;
  showRoomLabels: boolean;
  snapToGrid: boolean;
  snapToObjects: boolean;
  snapAngleDeg: number;
}

export interface DeletedRecord {
  id: string;
  kind: 'item' | 'wall' | 'stair';
  floorId: string;
  label: string;
  deletedAt: string;
  payload: PlacedItem | Wall | Stair;
  extraNodes?: WallNode[];
}

export interface RenderSnapshot {
  id: string;
  name: string;
  dataUrl: string;
  width: number;
  height: number;
  isPanorama360?: boolean;
  createdAt: string;
}

export interface Space {
  id: string;
  name: string;
  description: string;
  color: string;
  createdAt: string;
}

export interface Folder {
  id: string;
  spaceId: string;
  name: string;
  createdAt: string;
}

export interface Project {
  id: string;
  name: string;
  description: string;
  spaceId: string;
  folderId?: string;
  units: UnitSystem;
  budgetTier: 'budget' | 'standard' | 'luxury';
  activeFloorId: string;
  floors: Floor[];
  groups: ItemGroup[];
  customTextures: CustomTexture[];
  customModels: CustomModelAsset[];
  cameras: CameraBookmark[];
  moodboard: MoodboardCard[];
  snapshots: RenderSnapshot[];
  comments?: CommentPin[];
  environment: EnvironmentSettings;
  createdAt: string;
  updatedAt: string;
}

export interface SelectionState {
  kind: 'none' | 'node' | 'wall' | 'opening' | 'room' | 'item' | 'stair';
  ids: string[];
  parentWallId?: string; // when selecting an opening
}

export interface EyedropperSample {
  materialId: string;
  colorOverride?: string;
  sourceLabel: string;
}
