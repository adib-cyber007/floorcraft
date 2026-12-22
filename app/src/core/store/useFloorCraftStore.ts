import { create } from 'zustand';
import { produce } from 'immer';
import { getCatalogItem } from '../../catalog/registry';
import {
  buildRoomShapeVertices,
  clamp,
  computeFloorBounds,
  detectRooms,
  dist2,
  evaluateWallPoint,
  getNodeMap,
  getWallEndpoints,
  pointInPolygon,
  projectPointOnWall,
  uid,
} from '../geometry/planar';
import type { VectorizedWallSegment } from '../ai/floorPlanVectorizer';
import {
  createApartmentProject,
  createBlankProject,
  createStudioProject,
  createTwoStoryProject,
  DEFAULT_ENVIRONMENT,
  STARTER_TEMPLATES,
} from '../schema/templates';
import type {
  AppScreen,
  BlueprintUnderlay,
  CameraBookmark,
  CameraMode,
  CollabRole,
  CollaboratorPresence,
  CommentPin,
  CustomModelAsset,
  CustomTexture,
  DeletedRecord,
  EnvironmentSettings,
  EyedropperSample,
  Floor,
  Folder,
  MaterialRef,
  MoodboardCard,
  Opening,
  OpeningKind,
  PlacedItem,
  Project,
  RenderSnapshot,
  Room,
  RoomShapePreset,
  SelectionState,
  Space,
  Stair,
  StairStyle,
  ToolId,
  UnitSystem,
  Vec2,
  ViewMode,
  Wall,
  WallCutawayMode,
  WallNode,
} from '../schema/types';
import {
  deleteProjectFromDb,
  loadWorkspace,
  saveProjectToDb,
  saveWorkspaceMeta,
} from './persistence';

export type TransformMode3D = 'translate' | 'rotate' | 'scale';

export interface ToastNotice {
  id: string;
  message: string;
  tone: 'info' | 'success' | 'error';
}

interface FloorCraftStore {
  hydrated: boolean;
  appScreen: AppScreen;
  spaces: Space[];
  folders: Folder[];
  projects: Project[];
  activeProjectId: string | null;

  // History & trash for active project
  past: Project[];
  future: Project[];
  deletedRecords: DeletedRecord[];

  // Editor runtime UI state
  viewMode: ViewMode;
  cameraMode: CameraMode;
  wallCutawayMode: WallCutawayMode;
  activeTool: ToolId;
  roomPreset: RoomShapePreset;
  activeOpeningKind: OpeningKind;
  pendingCatalogId: string | null;
  pendingCustomModelId: string | null;
  transformMode3D: TransformMode3D;
  selection: SelectionState;
  eyedropperSample: EyedropperSample | null;
  cameraRequest: CameraBookmark | null;
  showUnderlayModal: boolean;
  showBudgetModal: boolean;
  showRenderModal: boolean;
  showExportModal: boolean;
  showImportModelModal: boolean;
  showShortcutsModal: boolean;
  showTrashDrawer: boolean;
  showAiModal: boolean;
  showCollabModal: boolean;
  toast: ToastNotice | null;

  // Live Collaboration runtime state
  collabStatus: 'disconnected' | 'connecting' | 'connected';
  collabServerUrl: string;
  collabUserName: string;
  collabUserColor: string;
  collabRole: CollabRole;
  collabRoomId: string | null;
  collabClientId: string | null;
  collabPeers: CollaboratorPresence[];

  // Derived helper
  getActiveProject: () => Project | null;
  getActiveFloor: () => Floor | null;
  setAppScreen: (screen: AppScreen) => void;

  // Workspace lifecycle
  initWorkspace: () => Promise<void>;
  openProject: (projectId: string) => void;
  closeProject: () => void;
  createProjectFromTemplate: (templateId: string, spaceId?: string, folderId?: string) => Project;
  duplicateProject: (projectId: string) => void;
  deleteProject: (projectId: string) => void;
  renameProject: (projectId: string, name: string) => void;
  moveProject: (projectId: string, spaceId: string, folderId?: string) => void;
  mergeProjectIntoActive: (sourceProjectId: string) => void;
  importProjectJson: (project: Project) => void;
  createSpace: (name: string, color?: string) => void;
  createFolder: (spaceId: string, name: string) => void;

  // History
  pushHistoryCheckpoint: () => void;
  undo: () => void;
  redo: () => void;
  restoreDeletedRecord: (recordId: string) => void;

  // UI toggles
  setViewMode: (mode: ViewMode) => void;
  setCameraMode: (mode: CameraMode) => void;
  setWallCutawayMode: (mode: WallCutawayMode) => void;
  setActiveTool: (tool: ToolId) => void;
  setRoomPreset: (preset: RoomShapePreset) => void;
  setActiveOpeningKind: (kind: OpeningKind) => void;
  setPendingCatalogId: (id: string | null) => void;
  setPendingCustomModelId: (id: string | null) => void;
  setTransformMode3D: (mode: TransformMode3D) => void;
  setSelection: (sel: SelectionState) => void;
  clearSelection: () => void;
  setEyedropperSample: (sample: EyedropperSample | null) => void;
  requestCamera: (cam: CameraBookmark | null) => void;
  setModal: (
    modal:
      | 'underlay'
      | 'budget'
      | 'render'
      | 'export'
      | 'importModel'
      | 'shortcuts'
      | 'trash'
      | 'ai'
      | 'collab',
    open: boolean
  ) => void;
  notify: (message: string, tone?: 'info' | 'success' | 'error') => void;
  clearToast: () => void;

  // Project settings
  setUnits: (units: UnitSystem) => void;
  setBudgetTier: (tier: Project['budgetTier']) => void;
  updateEnvironment: (patch: Partial<EnvironmentSettings>) => void;

  // Floors
  setActiveFloor: (floorId: string) => void;
  addFloor: (copyStructure?: boolean) => void;
  renameFloor: (floorId: string, name: string) => void;
  deleteFloor: (floorId: string) => void;
  updateFloor: (floorId: string, patch: Partial<Floor>) => void;
  setUnderlay: (underlay: BlueprintUnderlay | undefined) => void;
  rotateActiveFloor: (angleDeg: number) => void;

  // Structural CAD
  addWall: (start: Vec2, end: Vec2, opts?: { curveOffset?: number; thickness?: number; height?: number }) => string | null;
  stampRoom: (preset: RoomShapePreset, cx: number, cy: number, width?: number, depth?: number) => void;
  splitWall: (wallId: string, t: number) => void;
  moveNode: (nodeId: string, x: number, y: number, commitHistory?: boolean) => void;
  updateWall: (wallId: string, patch: Partial<Wall>, commitHistory?: boolean) => void;
  deleteWall: (wallId: string) => void;
  addOpening: (wallId: string, kind: OpeningKind, t: number) => string | null;
  updateOpening: (wallId: string, openingId: string, patch: Partial<Opening>, commitHistory?: boolean) => void;
  deleteOpening: (wallId: string, openingId: string) => void;
  updateRoom: (roomId: string, patch: Partial<Room>, commitHistory?: boolean) => void;
  rotateRoom: (roomId: string, angleDeg: number) => void;
  addStair: (x: number, y: number, style?: StairStyle) => string | null;
  updateStair: (stairId: string, patch: Partial<Stair>, commitHistory?: boolean) => void;
  deleteStair: (stairId: string) => void;

  // Furniture / Items / Groups / Custom assets
  addCatalogItem: (catalogId: string, x: number, y: number) => string | null;
  addCustomModelItem: (assetId: string, x: number, y: number) => string | null;
  updateItem: (itemId: string, patch: Partial<PlacedItem>, commitHistory?: boolean) => void;
  moveSelectedItemsBy: (dx: number, dy: number, commitHistory?: boolean) => void;
  deleteSelected: () => void;
  duplicateSelected: () => void;
  groupSelected: () => void;
  ungroupSelected: () => void;
  toggleLockSelected: () => void;
  toggleHideSelected: () => void;
  unhideAll: () => void;
  addCustomTexture: (tex: CustomTexture) => void;
  addCustomModel: (model: CustomModelAsset) => void;
  applyMaterialRef: (targetKind: 'wall-front' | 'wall-back' | 'room-floor' | 'room-ceiling' | 'item', targetId: string, ref: MaterialRef) => void;

  // Cameras, Snapshots & Moodboard
  addCameraBookmark: (cam: Omit<CameraBookmark, 'id'>) => void;
  deleteCameraBookmark: (id: string) => void;
  addSnapshot: (snap: Omit<RenderSnapshot, 'id' | 'createdAt'>) => void;
  deleteSnapshot: (id: string) => void;
  addMoodboardCard: (card: Omit<MoodboardCard, 'id' | 'zIndex'>) => void;
  updateMoodboardCard: (id: string, patch: Partial<MoodboardCard>) => void;
  deleteMoodboardCard: (id: string) => void;

  // Phase 6B: AI Spatial Operations
  applyVectorizedWalls: (
    segments: VectorizedWallSegment[],
    replaceCurrent: boolean,
    sourceImageUrl?: string,
    widthMeters?: number
  ) => void;
  applySmartFurnishToRoom: (
    roomId: string,
    newItems: PlacedItem[],
    floorMaterial: MaterialRef,
    replaceExisting: boolean
  ) => void;
  applyMaterialToAllWalls: (materialRef: MaterialRef) => void;

  // Phase 6C: Spatial Comments & Live Collaboration
  addCommentPin: (floorId: string, x: number, y: number, text: string) => CommentPin | null;
  replyCommentPin: (commentId: string, text: string) => CommentPin | null;
  toggleResolveComment: (commentId: string) => CommentPin | null;
  deleteCommentPin: (commentId: string) => void;
  syncCommentsFromRemote: (projectId: string, comments: CommentPin[]) => void;
  applyRemoteProject: (projectId: string, project: Project) => void;
  openSharedProject: (projectId: string, project: Project) => void;
  setCollabState: (
    patch: Partial<
      Pick<
        FloorCraftStore,
        | 'collabStatus'
        | 'collabServerUrl'
        | 'collabUserName'
        | 'collabUserColor'
        | 'collabRole'
        | 'collabRoomId'
        | 'collabClientId'
        | 'collabPeers'
      >
    >
  ) => void;
}

const MAX_HISTORY = 55;

type ProjectBroadcastHook = (project: Project) => void;
let projectBroadcastHook: ProjectBroadcastHook | null = null;
export function registerProjectBroadcastHook(fn: ProjectBroadcastHook | null) {
  projectBroadcastHook = fn;
}

let saveTimer: ReturnType<typeof setTimeout> | null = null;
function schedulePersistProject(project: Project) {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    void saveProjectToDb(project);
  }, 250);
}

function getOrCreateNode(floor: Floor, pt: Vec2, tolerance = 0.12): WallNode {
  for (const n of floor.nodes) {
    if (dist2(n, pt) <= tolerance) return n;
  }
  const node: WallNode = { id: uid('node'), x: Number(pt.x.toFixed(4)), y: Number(pt.y.toFixed(4)) };
  floor.nodes.push(node);
  return node;
}

function splitWallAtNodeIfNeeded(floor: Floor, pt: Vec2): WallNode | null {
  const nodeMap = getNodeMap(floor.nodes);
  for (let i = 0; i < floor.walls.length; i++) {
    const w = floor.walls[i];
    const ep = getWallEndpoints(w, nodeMap);
    if (!ep) continue;
    const proj = projectPointOnWall(pt, ep.start, ep.end, w.curveOffset);
    if (proj.dist < 0.08 && proj.t > 0.04 && proj.t < 0.96) {
      const midNode: WallNode = {
        id: uid('node'),
        x: Number(proj.point.x.toFixed(4)),
        y: Number(proj.point.y.toFixed(4)),
      };
      floor.nodes.push(midNode);
      const tSplit = proj.t;
      const openingsA: Opening[] = [];
      const openingsB: Opening[] = [];
      for (const op of w.openings) {
        if (op.t < tSplit) {
          openingsA.push({ ...op, t: clamp(op.t / tSplit, 0.1, 0.9) });
        } else {
          openingsB.push({ ...op, t: clamp((op.t - tSplit) / (1 - tSplit), 0.1, 0.9) });
        }
      }
      const wallA: Wall = {
        ...w,
        id: uid('wall'),
        endNodeId: midNode.id,
        curveOffset: w.curveOffset * 0.5,
        openings: openingsA,
      };
      const wallB: Wall = {
        ...w,
        id: uid('wall'),
        startNodeId: midNode.id,
        curveOffset: w.curveOffset * 0.5,
        openings: openingsB,
      };
      floor.walls.splice(i, 1, wallA, wallB);
      return midNode;
    }
  }
  return null;
}

function recomputeRooms(floor: Floor) {
  floor.rooms = detectRooms(floor.nodes, floor.walls, floor.rooms, floor.defaultWallHeight);
}

function pruneOrphanNodes(floor: Floor) {
  const used = new Set<string>();
  for (const w of floor.walls) {
    used.add(w.startNodeId);
    used.add(w.endNodeId);
  }
  floor.nodes = floor.nodes.filter((n) => used.has(n.id));
}

function defaultOpeningSpec(kind: OpeningKind): { width: number; height: number; sillHeight: number } {
  switch (kind) {
    case 'door':
      return { width: 0.9, height: 2.1, sillHeight: 0 };
    case 'double-door':
      return { width: 1.55, height: 2.15, sillHeight: 0 };
    case 'sliding-door':
      return { width: 2.1, height: 2.2, sillHeight: 0 };
    case 'window':
      return { width: 1.45, height: 1.35, sillHeight: 0.9 };
    case 'bay-window':
      return { width: 2.1, height: 1.5, sillHeight: 0.75 };
    case 'floor-window':
      return { width: 2.0, height: 2.35, sillHeight: 0.12 };
    case 'arch':
      return { width: 1.4, height: 2.25, sillHeight: 0 };
  }
}

export const useFloorCraftStore = create<FloorCraftStore>((set, get) => {
  const roleInActiveRoom = (): CollabRole => {
    const { collabRoomId, activeProjectId, collabRole } = get();
    return collabRoomId !== null && collabRoomId === activeProjectId ? collabRole : 'edit';
  };

  const mutateActiveProject = (
    mutator: (draft: Project, floor: Floor) => void,
    commitHistory = true
  ) => {
    if (roleInActiveRoom() !== 'edit') {
      get().notify('You can view this shared plan but not change it.', 'info');
      return false;
    }
    applyMutation(mutator, commitHistory);
    return true;
  };

  // For changes a viewer may also make in their own copy, such as switching floors or lighting.
  const mutateViewState = (mutator: (draft: Project, floor: Floor) => void) =>
    applyMutation(mutator, false);

  const canComment = () => {
    if (roleInActiveRoom() !== 'view') return true;
    get().notify('You need comment access to do that on this shared plan.', 'info');
    return false;
  };

  const applyMutation = (
    mutator: (draft: Project, floor: Floor) => void,
    commitHistory: boolean
  ) => {
    const state = get();
    const idx = state.projects.findIndex((p) => p.id === state.activeProjectId);
    if (idx === -1) return;
    const prev = state.projects[idx];
    const next = produce(prev, (draft) => {
      const floor = draft.floors.find((f) => f.id === draft.activeFloorId) ?? draft.floors[0];
      if (!floor) return;
      mutator(draft, floor);
      draft.updatedAt = new Date().toISOString();
    });
    if (next === prev) return;
    const nextProjects = [...state.projects];
    nextProjects[idx] = next;
    set({
      projects: nextProjects,
      ...(commitHistory
        ? {
            past: [...state.past.slice(-(MAX_HISTORY - 1)), prev],
            future: [],
          }
        : {}),
    });
    schedulePersistProject(next);
    if (projectBroadcastHook) projectBroadcastHook(next);
  };

  // Uses the edit timer for the open plan, so a queued older copy cannot be saved over this one.
  const persistRemoteChange = (project: Project) => {
    if (project.id === get().activeProjectId) schedulePersistProject(project);
    else void saveProjectToDb(project);
  };

  return {
    hydrated: false,
    appScreen: 'dashboard',
    spaces: [],
    folders: [],
    projects: [],
    activeProjectId: null,
    past: [],
    future: [],
    deletedRecords: [],

    viewMode: '2d',
    cameraMode: 'orbit',
    wallCutawayMode: 'auto',
    activeTool: 'select',
    roomPreset: 'rectangle',
    activeOpeningKind: 'door',
    pendingCatalogId: null,
    pendingCustomModelId: null,
    transformMode3D: 'translate',
    selection: { kind: 'none', ids: [] },
    eyedropperSample: null,
    cameraRequest: null,
    showUnderlayModal: false,
    showBudgetModal: false,
    showRenderModal: false,
    showExportModal: false,
    showImportModelModal: false,
    showShortcutsModal: false,
    showTrashDrawer: false,
    showAiModal: false,
    showCollabModal: false,
    toast: null,

    collabStatus: 'disconnected',
    collabServerUrl: 'http://127.0.0.1:4175',
    collabUserName: 'Studio Lead',
    collabUserColor: '#20bd57',
    collabRole: 'edit',
    collabRoomId: null,
    collabClientId: null,
    collabPeers: [],

    setAppScreen: (appScreen) => set({ appScreen }),

    getActiveProject: () => {
      const s = get();
      return s.projects.find((p) => p.id === s.activeProjectId) ?? null;
    },

    getActiveFloor: () => {
      const proj = get().getActiveProject();
      if (!proj) return null;
      return proj.floors.find((f) => f.id === proj.activeFloorId) ?? proj.floors[0] ?? null;
    },

    initWorkspace: async () => {
      if (get().hydrated) return;
      const loaded = await loadWorkspace();
      if (loaded && loaded.projects.length > 0) {
        const spaces =
          loaded.spaces.length > 0
            ? loaded.spaces
            : [
                {
                  id: 'space_default',
                  name: 'Residential Studio',
                  description: 'Primary residential projects and client concepts',
                  color: '#20bd57',
                  createdAt: new Date().toISOString(),
                },
              ];
        set({
          hydrated: true,
          spaces,
          folders: loaded.folders,
          projects: loaded.projects,
        });
        return;
      }

      const now = new Date().toISOString();
      const defaultSpace: Space = {
        id: 'space_default',
        name: 'Residential Studio',
        description: 'Primary home layouts and interior studies',
        color: '#20bd57',
        createdAt: now,
      };
      const commercialSpace: Space = {
        id: 'space_commercial',
        name: 'Client Concepts',
        description: 'Multi unit and renovation proposals',
        color: '#2563eb',
        createdAt: now,
      };
      const defaultFolder: Folder = {
        id: 'folder_active',
        spaceId: defaultSpace.id,
        name: 'Active Plans',
        createdAt: now,
      };

      const p1 = createStudioProject(defaultSpace.id);
      p1.folderId = defaultFolder.id;
      const p2 = createApartmentProject(defaultSpace.id);
      p2.folderId = defaultFolder.id;
      const p3 = createTwoStoryProject(commercialSpace.id);

      const projects = [p1, p2, p3];
      const spaces = [defaultSpace, commercialSpace];
      const folders = [defaultFolder];

      set({ hydrated: true, spaces, folders, projects });
      void saveWorkspaceMeta(spaces, folders, projects);
      for (const p of projects) void saveProjectToDb(p);
    },

    openProject: (projectId) => {
      set({
        appScreen: 'studio',
        activeProjectId: projectId,
        past: [],
        future: [],
        deletedRecords: [],
        selection: { kind: 'none', ids: [] },
        activeTool: 'select',
        pendingCatalogId: null,
        pendingCustomModelId: null,
        viewMode: '2d',
        cameraMode: 'orbit',
      });
    },

    closeProject: () => {
      const proj = get().getActiveProject();
      if (proj) void saveProjectToDb(proj);
      set({
        appScreen: 'dashboard',
        activeProjectId: null,
        selection: { kind: 'none', ids: [] },
        pendingCatalogId: null,
        pendingCustomModelId: null,
      });
    },

    createProjectFromTemplate: (templateId, spaceId, folderId) => {
      const state = get();
      const targetSpace = spaceId || state.spaces[0]?.id || 'space_default';
      const tpl = STARTER_TEMPLATES.find((t) => t.id === templateId);
      const proj = tpl ? tpl.build(targetSpace) : createBlankProject(targetSpace);
      if (folderId) proj.folderId = folderId;
      const nextProjects = [proj, ...state.projects];
      set({ projects: nextProjects });
      void saveProjectToDb(proj);
      void saveWorkspaceMeta(state.spaces, state.folders, nextProjects);
      get().openProject(proj.id);
      get().notify(`Created ${proj.name}`, 'success');
      return proj;
    },

    duplicateProject: (projectId) => {
      const state = get();
      const orig = state.projects.find((p) => p.id === projectId);
      if (!orig) return;
      const now = new Date().toISOString();
      const copy: Project = {
        ...JSON.parse(JSON.stringify(orig)),
        id: uid('proj'),
        name: `${orig.name} Copy`,
        createdAt: now,
        updatedAt: now,
      };
      const nextProjects = [copy, ...state.projects];
      set({ projects: nextProjects });
      void saveProjectToDb(copy);
      void saveWorkspaceMeta(state.spaces, state.folders, nextProjects);
      get().notify(`Duplicated ${orig.name}`, 'success');
    },

    deleteProject: (projectId) => {
      const state = get();
      const target = state.projects.find((p) => p.id === projectId);
      const nextProjects = state.projects.filter((p) => p.id !== projectId);
      set({
        projects: nextProjects,
        activeProjectId: state.activeProjectId === projectId ? null : state.activeProjectId,
      });
      void deleteProjectFromDb(projectId);
      void saveWorkspaceMeta(state.spaces, state.folders, nextProjects);
      if (target) get().notify(`Deleted ${target.name}`, 'info');
    },

    renameProject: (projectId, name) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      const state = get();
      const nextProjects = state.projects.map((p) =>
        p.id === projectId ? { ...p, name: trimmed, updatedAt: new Date().toISOString() } : p
      );
      set({ projects: nextProjects });
      const updated = nextProjects.find((p) => p.id === projectId);
      if (updated) void saveProjectToDb(updated);
    },

    moveProject: (projectId, spaceId, folderId) => {
      const state = get();
      const nextProjects = state.projects.map((p) =>
        p.id === projectId ? { ...p, spaceId, folderId, updatedAt: new Date().toISOString() } : p
      );
      set({ projects: nextProjects });
      const updated = nextProjects.find((p) => p.id === projectId);
      if (updated) void saveProjectToDb(updated);
      get().notify('Moved project to selected space', 'info');
    },

    mergeProjectIntoActive: (sourceProjectId) => {
      const state = get();
      const src = state.projects.find((p) => p.id === sourceProjectId);
      if (!src || src.id === state.activeProjectId) return;
      const srcFloor = src.floors[0];
      if (!srcFloor) return;

      const changed = mutateActiveProject((_draft, floor) => {
        const curBounds = computeFloorBounds(floor);
        const srcBounds = computeFloorBounds(srcFloor);
        const offsetX = floor.nodes.length > 0 ? curBounds.maxX - srcBounds.minX + 1.5 : 0;
        const offsetY = 0;

        const nodeIdMap = new Map<string, string>();
        for (const n of srcFloor.nodes) {
          const newId = uid('node');
          nodeIdMap.set(n.id, newId);
          floor.nodes.push({ id: newId, x: n.x + offsetX, y: n.y + offsetY });
        }
        for (const w of srcFloor.walls) {
          const s = nodeIdMap.get(w.startNodeId);
          const e = nodeIdMap.get(w.endNodeId);
          if (!s || !e) continue;
          floor.walls.push({
            ...JSON.parse(JSON.stringify(w)),
            id: uid('wall'),
            startNodeId: s,
            endNodeId: e,
            openings: w.openings.map((o) => ({ ...o, id: uid('open') })),
          });
        }
        for (const item of srcFloor.items) {
          floor.items.push({
            ...JSON.parse(JSON.stringify(item)),
            id: uid('item'),
            x: item.x + offsetX,
            y: item.y + offsetY,
            groupId: undefined,
          });
        }
        for (const st of srcFloor.stairs) {
          floor.stairs.push({ ...st, id: uid('stair'), x: st.x + offsetX, y: st.y + offsetY });
        }
        recomputeRooms(floor);
      });
      if (changed) get().notify(`Merged ${src.name} into current floor`, 'success');
    },

    importProjectJson: (project) => {
      const state = get();
      const now = new Date().toISOString();
      const imported: Project = {
        ...project,
        id: uid('proj'),
        spaceId: project.spaceId || state.spaces[0]?.id || 'space_default',
        environment: { ...DEFAULT_ENVIRONMENT, ...(project.environment || {}) },
        groups: project.groups || [],
        customTextures: project.customTextures || [],
        customModels: project.customModels || [],
        cameras: project.cameras || [],
        moodboard: project.moodboard || [],
        snapshots: project.snapshots || [],
        createdAt: now,
        updatedAt: now,
      };
      const nextProjects = [imported, ...state.projects];
      set({ projects: nextProjects });
      void saveProjectToDb(imported);
      void saveWorkspaceMeta(state.spaces, state.folders, nextProjects);
      get().openProject(imported.id);
      get().notify(`Imported ${imported.name}`, 'success');
    },

    createSpace: (name, color = '#20bd57') => {
      const trimmed = name.trim();
      if (!trimmed) return;
      const state = get();
      const space: Space = {
        id: uid('space'),
        name: trimmed,
        description: 'Custom project space',
        color,
        createdAt: new Date().toISOString(),
      };
      const spaces = [...state.spaces, space];
      set({ spaces });
      void saveWorkspaceMeta(spaces, state.folders, state.projects);
      get().notify(`Created space ${trimmed}`, 'success');
    },

    createFolder: (spaceId, name) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      const state = get();
      const folder: Folder = {
        id: uid('folder'),
        spaceId,
        name: trimmed,
        createdAt: new Date().toISOString(),
      };
      const folders = [...state.folders, folder];
      set({ folders });
      void saveWorkspaceMeta(state.spaces, folders, state.projects);
      get().notify(`Created folder ${trimmed}`, 'success');
    },

    pushHistoryCheckpoint: () => {
      const proj = get().getActiveProject();
      if (!proj) return;
      set((s) => ({
        past: [...s.past.slice(-(MAX_HISTORY - 1)), proj],
        future: [],
      }));
    },

    undo: () => {
      const state = get();
      if (state.past.length === 0 || !state.activeProjectId) return;
      const idx = state.projects.findIndex((p) => p.id === state.activeProjectId);
      if (idx === -1) return;
      const current = state.projects[idx];
      const previous = state.past[state.past.length - 1];
      const nextProjects = [...state.projects];
      nextProjects[idx] = previous;
      set({
        projects: nextProjects,
        past: state.past.slice(0, -1),
        future: [current, ...state.future.slice(0, MAX_HISTORY - 1)],
        selection: { kind: 'none', ids: [] },
      });
      schedulePersistProject(previous);
    },

    redo: () => {
      const state = get();
      if (state.future.length === 0 || !state.activeProjectId) return;
      const idx = state.projects.findIndex((p) => p.id === state.activeProjectId);
      if (idx === -1) return;
      const current = state.projects[idx];
      const restored = state.future[0];
      const nextProjects = [...state.projects];
      nextProjects[idx] = restored;
      set({
        projects: nextProjects,
        past: [...state.past, current],
        future: state.future.slice(1),
        selection: { kind: 'none', ids: [] },
      });
      schedulePersistProject(restored);
    },

    restoreDeletedRecord: (recordId) => {
      const state = get();
      const rec = state.deletedRecords.find((r) => r.id === recordId);
      if (!rec) return;
      const changed = mutateActiveProject((draft) => {
        const floor = draft.floors.find((f) => f.id === rec.floorId) ?? draft.floors[0];
        if (!floor) return;
        if (rec.kind === 'item') {
          floor.items.push(rec.payload as PlacedItem);
        } else if (rec.kind === 'stair') {
          floor.stairs.push(rec.payload as Stair);
        } else if (rec.kind === 'wall') {
          if (rec.extraNodes) {
            for (const n of rec.extraNodes) {
              if (!floor.nodes.some((ex) => ex.id === n.id)) floor.nodes.push(n);
            }
          }
          floor.walls.push(rec.payload as Wall);
          recomputeRooms(floor);
        }
      });
      if (!changed) return;
      set((s) => ({
        deletedRecords: s.deletedRecords.filter((r) => r.id !== recordId),
      }));
      get().notify(`Restored ${rec.label}`, 'success');
    },

    setViewMode: (viewMode) => set({ viewMode }),
    setCameraMode: (cameraMode) => set({ cameraMode }),
    setWallCutawayMode: (wallCutawayMode) => set({ wallCutawayMode }),
    setActiveTool: (activeTool) =>
      set({
        activeTool,
        pendingCatalogId: null,
        pendingCustomModelId: null,
      }),
    setRoomPreset: (roomPreset) => set({ roomPreset }),
    setActiveOpeningKind: (activeOpeningKind) => set({ activeOpeningKind }),
    setPendingCatalogId: (pendingCatalogId) =>
      set({
        pendingCatalogId,
        pendingCustomModelId: null,
        activeTool: pendingCatalogId ? 'select' : get().activeTool,
      }),
    setPendingCustomModelId: (pendingCustomModelId) =>
      set({
        pendingCustomModelId,
        pendingCatalogId: null,
        activeTool: pendingCustomModelId ? 'select' : get().activeTool,
      }),
    setTransformMode3D: (transformMode3D) => set({ transformMode3D }),
    setSelection: (selection) => set({ selection }),
    clearSelection: () => set({ selection: { kind: 'none', ids: [] } }),
    setEyedropperSample: (eyedropperSample) => set({ eyedropperSample }),
    requestCamera: (cameraRequest) => set({ cameraRequest }),
    setModal: (modal, open) => {
      if (modal === 'ai' && open && roleInActiveRoom() !== 'edit') {
        get().notify('You can view this shared plan but not change it.', 'info');
        return;
      }
      const map = {
        underlay: 'showUnderlayModal',
        budget: 'showBudgetModal',
        render: 'showRenderModal',
        export: 'showExportModal',
        importModel: 'showImportModelModal',
        shortcuts: 'showShortcutsModal',
        trash: 'showTrashDrawer',
        ai: 'showAiModal',
        collab: 'showCollabModal',
      } as const;
      set({ [map[modal]]: open } as Partial<FloorCraftStore>);
    },
    notify: (message, tone = 'info') => {
      const id = uid('toast');
      set({ toast: { id, message, tone } });
      setTimeout(() => {
        if (get().toast?.id === id) set({ toast: null });
      }, 3600);
    },
    clearToast: () => set({ toast: null }),

    setUnits: (units) => mutateViewState((draft) => { draft.units = units; }),
    setBudgetTier: (budgetTier) => mutateViewState((draft) => { draft.budgetTier = budgetTier; }),
    updateEnvironment: (patch) =>
      mutateViewState((draft) => {
        Object.assign(draft.environment, patch);
      }),

    setActiveFloor: (floorId) => {
      mutateViewState((draft) => {
        if (draft.floors.some((f) => f.id === floorId)) {
          draft.activeFloorId = floorId;
        }
      });
      set({ selection: { kind: 'none', ids: [] } });
    },

    addFloor: (copyStructure = true) => {
      let createdName = '';
      mutateActiveProject((draft, currentFloor) => {
        const nextIdx = draft.floors.length;
        const maxElevation = Math.max(...draft.floors.map((f) => f.elevationY + f.defaultWallHeight), 0);
        const name = nextIdx === 1 ? 'Second Floor' : `Floor ${nextIdx + 1}`;
        createdName = name;
        const nodeIdMap = new Map<string, string>();
        const nodes: WallNode[] = copyStructure
          ? currentFloor.nodes.map((n) => {
              const id = uid('node');
              nodeIdMap.set(n.id, id);
              return { id, x: n.x, y: n.y };
            })
          : [];
        const walls: Wall[] = copyStructure
          ? currentFloor.walls.map((w) => ({
              ...JSON.parse(JSON.stringify(w)),
              id: uid('wall'),
              startNodeId: nodeIdMap.get(w.startNodeId)!,
              endNodeId: nodeIdMap.get(w.endNodeId)!,
              openings: w.openings.map((o) => ({ ...o, id: uid('open') })),
            }))
          : [];
        const newFloor: Floor = {
          id: uid('floor'),
          name,
          levelIndex: nextIdx,
          elevationY: Number((maxElevation + 0.15).toFixed(2)),
          defaultWallHeight: currentFloor.defaultWallHeight,
          showRoof: false,
          roofStyle: 'gabled',
          roofMaterial: { materialId: 'outdoor-roof-slate' },
          nodes,
          walls,
          rooms: [],
          items: [],
          stairs: [],
        };
        recomputeRooms(newFloor);
        draft.floors.push(newFloor);
        draft.activeFloorId = newFloor.id;
      });
      if (createdName) get().notify(`Added ${createdName}`, 'success');
    },

    renameFloor: (floorId, name) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      mutateActiveProject((draft) => {
        const f = draft.floors.find((x) => x.id === floorId);
        if (f) f.name = trimmed;
      });
    },

    deleteFloor: (floorId) => {
      mutateActiveProject((draft) => {
        if (draft.floors.length <= 1) return;
        draft.floors = draft.floors.filter((f) => f.id !== floorId);
        draft.floors.forEach((f, i) => {
          f.levelIndex = i;
        });
        if (draft.activeFloorId === floorId) {
          draft.activeFloorId = draft.floors[0].id;
        }
      });
    },

    updateFloor: (floorId, patch) => {
      mutateActiveProject((draft) => {
        const f = draft.floors.find((x) => x.id === floorId);
        if (f) Object.assign(f, patch);
      });
    },

    setUnderlay: (underlay) => {
      mutateActiveProject((_draft, floor) => {
        floor.underlay = underlay;
      });
    },

    rotateActiveFloor: (angleDeg) => {
      const rad = (angleDeg * Math.PI) / 180;
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);
      const changed = mutateActiveProject((_draft, floor) => {
        const b = computeFloorBounds(floor);
        const cx = (b.minX + b.maxX) * 0.5;
        const cy = (b.minY + b.maxY) * 0.5;
        const rot = (x: number, y: number) => ({
          x: Number((cx + (x - cx) * cos - (y - cy) * sin).toFixed(4)),
          y: Number((cy + (x - cx) * sin + (y - cy) * cos).toFixed(4)),
        });
        for (const n of floor.nodes) {
          const r = rot(n.x, n.y);
          n.x = r.x;
          n.y = r.y;
        }
        for (const item of floor.items) {
          const r = rot(item.x, item.y);
          item.x = r.x;
          item.y = r.y;
          item.rotY += rad;
        }
        for (const st of floor.stairs) {
          const r = rot(st.x, st.y);
          st.x = r.x;
          st.y = r.y;
          st.rotY += rad;
        }
        recomputeRooms(floor);
      });
      if (changed) get().notify(`Rotated floor plan by ${angleDeg}°`, 'info');
    },

    addWall: (start, end, opts) => {
      if (dist2(start, end) < 0.15) return null;
      let createdId: string | null = null;
      mutateActiveProject((_draft, floor) => {
        const sNode = splitWallAtNodeIfNeeded(floor, start) ?? getOrCreateNode(floor, start);
        const eNode = splitWallAtNodeIfNeeded(floor, end) ?? getOrCreateNode(floor, end);
        if (sNode.id === eNode.id) return;
        const duplicate = floor.walls.find(
          (w) =>
            (w.startNodeId === sNode.id && w.endNodeId === eNode.id) ||
            (w.startNodeId === eNode.id && w.endNodeId === sNode.id)
        );
        if (duplicate) {
          createdId = duplicate.id;
          return;
        }
        const wall: Wall = {
          id: uid('wall'),
          startNodeId: sNode.id,
          endNodeId: eNode.id,
          curveOffset: opts?.curveOffset ?? 0,
          thickness: opts?.thickness ?? 0.16,
          height: opts?.height ?? floor.defaultWallHeight,
          frontMaterial: { materialId: 'paint-white' },
          backMaterial: { materialId: 'paint-white' },
          openings: [],
        };
        floor.walls.push(wall);
        createdId = wall.id;
        recomputeRooms(floor);
      });
      if (createdId) {
        set({ selection: { kind: 'wall', ids: [createdId] } });
      }
      return createdId;
    },

    stampRoom: (preset, cx, cy, width = 4.6, depth = 3.8) => {
      const verts = buildRoomShapeVertices(preset, cx, cy, width, depth);
      const changed = mutateActiveProject((_draft, floor) => {
        const nodes = verts.map((v) => getOrCreateNode(floor, v, 0.14));
        for (let i = 0; i < nodes.length; i++) {
          const a = nodes[i];
          const b = nodes[(i + 1) % nodes.length];
          if (a.id === b.id) continue;
          const exists = floor.walls.some(
            (w) =>
              (w.startNodeId === a.id && w.endNodeId === b.id) ||
              (w.startNodeId === b.id && w.endNodeId === a.id)
          );
          if (!exists) {
            floor.walls.push({
              id: uid('wall'),
              startNodeId: a.id,
              endNodeId: b.id,
              curveOffset: 0,
              thickness: 0.16,
              height: floor.defaultWallHeight,
              frontMaterial: { materialId: 'paint-white' },
              backMaterial: { materialId: 'paint-white' },
              openings: [],
            });
          }
        }
        recomputeRooms(floor);
      });
      if (changed) get().notify('Added room to floor plan', 'success');
    },

    splitWall: (wallId, t) => {
      const changed = mutateActiveProject((_draft, floor) => {
        const idx = floor.walls.findIndex((w) => w.id === wallId);
        if (idx === -1) return;
        const w = floor.walls[idx];
        if (w.locked) return;
        const nodeMap = getNodeMap(floor.nodes);
        const ep = getWallEndpoints(w, nodeMap);
        if (!ep) return;
        const clampedT = clamp(t, 0.1, 0.9);
        const pt = evaluateWallPoint(ep.start, ep.end, w.curveOffset, clampedT);
        const midNode: WallNode = { id: uid('node'), x: Number(pt.x.toFixed(4)), y: Number(pt.y.toFixed(4)) };
        floor.nodes.push(midNode);

        const openingsA: Opening[] = [];
        const openingsB: Opening[] = [];
        for (const op of w.openings) {
          if (op.t < clampedT) {
            openingsA.push({ ...op, t: clamp(op.t / clampedT, 0.12, 0.88) });
          } else {
            openingsB.push({ ...op, t: clamp((op.t - clampedT) / (1 - clampedT), 0.12, 0.88) });
          }
        }

        const wallA: Wall = {
          ...w,
          id: uid('wall'),
          endNodeId: midNode.id,
          curveOffset: w.curveOffset * 0.5,
          openings: openingsA,
        };
        const wallB: Wall = {
          ...w,
          id: uid('wall'),
          startNodeId: midNode.id,
          curveOffset: w.curveOffset * 0.5,
          openings: openingsB,
        };
        floor.walls.splice(idx, 1, wallA, wallB);
        recomputeRooms(floor);
      });
      if (changed) get().notify('Added corner vertex to wall', 'info');
    },

    moveNode: (nodeId, x, y, commitHistory = false) => {
      mutateActiveProject((_draft, floor) => {
        const node = floor.nodes.find((n) => n.id === nodeId);
        if (!node) return;
        const lockedWall = floor.walls.some(
          (w) => w.locked && (w.startNodeId === nodeId || w.endNodeId === nodeId)
        );
        if (lockedWall) return;
        node.x = Number(x.toFixed(4));
        node.y = Number(y.toFixed(4));
        recomputeRooms(floor);
      }, commitHistory);
    },

    updateWall: (wallId, patch, commitHistory = true) => {
      mutateActiveProject((_draft, floor) => {
        const w = floor.walls.find((x) => x.id === wallId);
        if (!w) return;
        Object.assign(w, patch);
        if (patch.curveOffset !== undefined) recomputeRooms(floor);
      }, commitHistory);
    },

    deleteWall: (wallId) => {
      const floor = get().getActiveFloor();
      const target = floor?.walls.find((w) => w.id === wallId);
      if (!floor || !target || target.locked) return;
      const extraNodes = floor.nodes.filter(
        (n) => n.id === target.startNodeId || n.id === target.endNodeId
      );
      const record: DeletedRecord = {
        id: uid('del'),
        kind: 'wall',
        floorId: floor.id,
        label: 'Wall segment',
        deletedAt: new Date().toISOString(),
        payload: JSON.parse(JSON.stringify(target)),
        extraNodes: JSON.parse(JSON.stringify(extraNodes)),
      };
      const changed = mutateActiveProject((_draft, f) => {
        f.walls = f.walls.filter((w) => w.id !== wallId);
        pruneOrphanNodes(f);
        recomputeRooms(f);
      });
      if (!changed) return;
      set((s) => ({
        selection: { kind: 'none', ids: [] },
        deletedRecords: [record, ...s.deletedRecords.slice(0, 29)],
      }));
    },

    addOpening: (wallId, kind, t) => {
      let createdId: string | null = null;
      mutateActiveProject((_draft, floor) => {
        const w = floor.walls.find((x) => x.id === wallId);
        if (!w || w.locked) return;
        const spec = defaultOpeningSpec(kind);
        const op: Opening = {
          id: uid('open'),
          kind,
          t: clamp(t, 0.12, 0.88),
          width: spec.width,
          height: Math.min(spec.height, w.height - 0.1),
          sillHeight: spec.sillHeight,
          swing: 'left',
          flip: false,
          openAngle: 25,
          frameColor: '#2a2e34',
        };
        w.openings.push(op);
        createdId = op.id;
      });
      if (createdId) {
        set({ selection: { kind: 'opening', ids: [createdId], parentWallId: wallId } });
      }
      return createdId;
    },

    updateOpening: (wallId, openingId, patch, commitHistory = true) => {
      mutateActiveProject((_draft, floor) => {
        const w = floor.walls.find((x) => x.id === wallId);
        const op = w?.openings.find((o) => o.id === openingId);
        if (!op) return;
        Object.assign(op, patch);
      }, commitHistory);
    },

    deleteOpening: (wallId, openingId) => {
      mutateActiveProject((_draft, floor) => {
        const w = floor.walls.find((x) => x.id === wallId);
        if (!w) return;
        w.openings = w.openings.filter((o) => o.id !== openingId);
      });
      set({ selection: { kind: 'none', ids: [] } });
    },

    updateRoom: (roomId, patch, commitHistory = true) => {
      mutateActiveProject((_draft, floor) => {
        const r = floor.rooms.find((x) => x.id === roomId);
        if (!r) return;
        Object.assign(r, patch);
      }, commitHistory);
    },

    rotateRoom: (roomId, angleDeg) => {
      const rad = (angleDeg * Math.PI) / 180;
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);
      mutateActiveProject((_draft, floor) => {
        const room = floor.rooms.find((r) => r.id === roomId);
        if (!room || room.locked) return;
        const setIds = new Set(room.nodeIds);
        const cx = room.centroid.x;
        const cy = room.centroid.y;
        for (const n of floor.nodes) {
          if (!setIds.has(n.id)) continue;
          const dx = n.x - cx;
          const dy = n.y - cy;
          n.x = Number((cx + dx * cos - dy * sin).toFixed(4));
          n.y = Number((cy + dx * sin + dy * cos).toFixed(4));
        }
        recomputeRooms(floor);
      });
    },

    addStair: (x, y, style = 'straight') => {
      let createdId: string | null = null;
      mutateActiveProject((_draft, floor) => {
        const st: Stair = {
          id: uid('stair'),
          x: Number(x.toFixed(3)),
          y: Number(y.toFixed(3)),
          rotY: 0,
          width: style === 'spiral' ? 1.6 : 1.05,
          length: style === 'spiral' ? 1.6 : 3.0,
          height: floor.defaultWallHeight + 0.15,
          steps: 14,
          style,
          materialId: 'wood-oak',
          railingColor: '#25292e',
        };
        floor.stairs.push(st);
        createdId = st.id;
      });
      if (createdId) {
        set({ selection: { kind: 'stair', ids: [createdId] } });
        get().notify('Placed staircase', 'success');
      }
      return createdId;
    },

    updateStair: (stairId, patch, commitHistory = true) => {
      mutateActiveProject((_draft, floor) => {
        const st = floor.stairs.find((x) => x.id === stairId);
        if (st) Object.assign(st, patch);
      }, commitHistory);
    },

    deleteStair: (stairId) => {
      const floor = get().getActiveFloor();
      const target = floor?.stairs.find((s) => s.id === stairId);
      if (!floor || !target || target.locked) return;
      const rec: DeletedRecord = {
        id: uid('del'),
        kind: 'stair',
        floorId: floor.id,
        label: 'Staircase',
        deletedAt: new Date().toISOString(),
        payload: JSON.parse(JSON.stringify(target)),
      };
      const changed = mutateActiveProject((_draft, f) => {
        f.stairs = f.stairs.filter((s) => s.id !== stairId);
      });
      if (!changed) return;
      set((s) => ({
        selection: { kind: 'none', ids: [] },
        deletedRecords: [rec, ...s.deletedRecords.slice(0, 29)],
      }));
    },

    addCatalogItem: (catalogId, x, y) => {
      const def = getCatalogItem(catalogId);
      if (!def) return null;
      let createdId: string | null = null;
      mutateActiveProject((_draft, floor) => {
        const item: PlacedItem = {
          id: uid('item'),
          catalogId: def.id,
          name: def.name,
          x: Number(x.toFixed(3)),
          y: Number(y.toFixed(3)),
          z: def.defaultZ,
          rotX: 0,
          rotY: 0,
          rotZ: 0,
          width: def.width,
          depth: def.depth,
          height: def.height,
          primaryColor: def.primaryColor,
          secondaryColor: def.secondaryColor,
          price: def.price,
        };
        floor.items.push(item);
        createdId = item.id;
      });
      if (createdId) {
        set({ selection: { kind: 'item', ids: [createdId] } });
      }
      return createdId;
    },

    addCustomModelItem: (assetId, x, y) => {
      const proj = get().getActiveProject();
      const asset = proj?.customModels.find((m) => m.id === assetId);
      if (!asset) return null;
      let createdId: string | null = null;
      mutateActiveProject((_draft, floor) => {
        const item: PlacedItem = {
          id: uid('item'),
          catalogId: 'custom-model',
          customModelId: asset.id,
          name: asset.name,
          x: Number(x.toFixed(3)),
          y: Number(y.toFixed(3)),
          z: 0,
          rotX: 0,
          rotY: 0,
          rotZ: 0,
          width: asset.width,
          depth: asset.depth,
          height: asset.height,
          price: asset.price,
        };
        floor.items.push(item);
        createdId = item.id;
      });
      if (createdId) {
        set({ selection: { kind: 'item', ids: [createdId] } });
      }
      return createdId;
    },

    updateItem: (itemId, patch, commitHistory = true) => {
      mutateActiveProject((_draft, floor) => {
        const item = floor.items.find((i) => i.id === itemId);
        if (!item) return;
        Object.assign(item, patch);
      }, commitHistory);
    },

    moveSelectedItemsBy: (dx, dy, commitHistory = false) => {
      const sel = get().selection;
      if (sel.kind !== 'item' || sel.ids.length === 0) return;
      const idSet = new Set(sel.ids);
      mutateActiveProject((draft, floor) => {
        // Expand to any grouped items
        for (const g of draft.groups) {
          if (g.itemIds.some((id) => idSet.has(id))) {
            g.itemIds.forEach((id) => idSet.add(id));
          }
        }
        for (const item of floor.items) {
          if (idSet.has(item.id) && !item.locked) {
            item.x = Number((item.x + dx).toFixed(4));
            item.y = Number((item.y + dy).toFixed(4));
          }
        }
      }, commitHistory);
    },

    deleteSelected: () => {
      const state = get();
      const sel = state.selection;
      const floor = state.getActiveFloor();
      if (!floor || sel.kind === 'none' || sel.ids.length === 0) return;

      if (sel.kind === 'wall') {
        state.deleteWall(sel.ids[0]);
        return;
      }
      if (sel.kind === 'opening' && sel.parentWallId) {
        state.deleteOpening(sel.parentWallId, sel.ids[0]);
        return;
      }
      if (sel.kind === 'stair') {
        state.deleteStair(sel.ids[0]);
        return;
      }
      if (sel.kind === 'item') {
        const idSet = new Set(sel.ids);
        const removed: DeletedRecord[] = [];
        for (const it of floor.items) {
          if (idSet.has(it.id) && !it.locked) {
            removed.push({
              id: uid('del'),
              kind: 'item',
              floorId: floor.id,
              label: it.name,
              deletedAt: new Date().toISOString(),
              payload: JSON.parse(JSON.stringify(it)),
            });
          }
        }
        if (removed.length === 0) return;
        const changed = mutateActiveProject((draft, f) => {
          f.items = f.items.filter((i) => !idSet.has(i.id) || i.locked);
          draft.groups = draft.groups
            .map((g) => ({ ...g, itemIds: g.itemIds.filter((id) => !idSet.has(id)) }))
            .filter((g) => g.itemIds.length > 1);
        });
        if (!changed) return;
        set((s) => ({
          selection: { kind: 'none', ids: [] },
          deletedRecords: [...removed, ...s.deletedRecords].slice(0, 30),
        }));
      }
    },

    duplicateSelected: () => {
      const sel = get().selection;
      if (sel.kind !== 'item' || sel.ids.length === 0) return;
      const newIds: string[] = [];
      mutateActiveProject((_draft, floor) => {
        const idSet = new Set(sel.ids);
        const clones: PlacedItem[] = [];
        for (const it of floor.items) {
          if (!idSet.has(it.id)) continue;
          const nid = uid('item');
          newIds.push(nid);
          clones.push({
            ...JSON.parse(JSON.stringify(it)),
            id: nid,
            x: Number((it.x + 0.35).toFixed(3)),
            y: Number((it.y + 0.35).toFixed(3)),
            groupId: undefined,
            locked: false,
          });
        }
        floor.items.push(...clones);
      });
      if (newIds.length > 0) {
        set({ selection: { kind: 'item', ids: newIds } });
      }
    },

    groupSelected: () => {
      const sel = get().selection;
      if (sel.kind !== 'item' || sel.ids.length < 2) {
        get().notify('Select two or more items with Shift click to group', 'info');
        return;
      }
      const changed = mutateActiveProject((draft, floor) => {
        const gid = uid('grp');
        const idSet = new Set(sel.ids);
        draft.groups.push({ id: gid, name: `Group ${draft.groups.length + 1}`, itemIds: [...idSet] });
        for (const it of floor.items) {
          if (idSet.has(it.id)) it.groupId = gid;
        }
      });
      if (changed) get().notify(`Grouped ${sel.ids.length} items`, 'success');
    },

    ungroupSelected: () => {
      const sel = get().selection;
      if (sel.kind !== 'item' || sel.ids.length === 0) return;
      const changed = mutateActiveProject((draft, floor) => {
        const idSet = new Set(sel.ids);
        const groupIds = new Set<string>();
        for (const it of floor.items) {
          if (idSet.has(it.id) && it.groupId) groupIds.add(it.groupId);
        }
        draft.groups = draft.groups.filter((g) => !groupIds.has(g.id));
        for (const it of floor.items) {
          if (it.groupId && groupIds.has(it.groupId)) it.groupId = undefined;
        }
      });
      if (changed) get().notify('Ungrouped selection', 'info');
    },

    toggleLockSelected: () => {
      const sel = get().selection;
      if (sel.kind === 'none' || sel.ids.length === 0) return;
      const idSet = new Set(sel.ids);
      mutateActiveProject((_draft, floor) => {
        if (sel.kind === 'item') {
          floor.items.forEach((i) => {
            if (idSet.has(i.id)) i.locked = !i.locked;
          });
        } else if (sel.kind === 'wall') {
          floor.walls.forEach((w) => {
            if (idSet.has(w.id)) w.locked = !w.locked;
          });
        } else if (sel.kind === 'room') {
          floor.rooms.forEach((r) => {
            if (idSet.has(r.id)) r.locked = !r.locked;
          });
        } else if (sel.kind === 'stair') {
          floor.stairs.forEach((s) => {
            if (idSet.has(s.id)) s.locked = !s.locked;
          });
        }
      });
    },

    toggleHideSelected: () => {
      const sel = get().selection;
      if (sel.kind !== 'item' && sel.kind !== 'wall' && sel.kind !== 'stair') return;
      const idSet = new Set(sel.ids);
      mutateActiveProject((_draft, floor) => {
        if (sel.kind === 'item') {
          floor.items.forEach((i) => {
            if (idSet.has(i.id)) i.hidden = !i.hidden;
          });
        } else if (sel.kind === 'wall') {
          floor.walls.forEach((w) => {
            if (idSet.has(w.id)) w.hidden = !w.hidden;
          });
        } else if (sel.kind === 'stair') {
          floor.stairs.forEach((s) => {
            if (idSet.has(s.id)) s.hidden = !s.hidden;
          });
        }
      });
      set({ selection: { kind: 'none', ids: [] } });
    },

    unhideAll: () => {
      const changed = mutateActiveProject((_draft, floor) => {
        floor.items.forEach((i) => { i.hidden = false; });
        floor.walls.forEach((w) => { w.hidden = false; });
        floor.stairs.forEach((s) => { s.hidden = false; });
      });
      if (changed) get().notify('All hidden objects restored to view', 'info');
    },

    addCustomTexture: (tex) => {
      const changed = mutateActiveProject((draft) => {
        draft.customTextures.push(tex);
      });
      if (changed) get().notify(`Added custom texture ${tex.name}`, 'success');
    },

    addCustomModel: (model) => {
      const changed = mutateActiveProject((draft) => {
        draft.customModels.push(model);
      });
      if (changed) get().notify(`Imported 3D model ${model.name}`, 'success');
    },

    applyMaterialRef: (targetKind, targetId, ref) => {
      mutateActiveProject((_draft, floor) => {
        if (targetKind === 'wall-front') {
          const w = floor.walls.find((x) => x.id === targetId);
          if (w) w.frontMaterial = { ...ref };
        } else if (targetKind === 'wall-back') {
          const w = floor.walls.find((x) => x.id === targetId);
          if (w) w.backMaterial = { ...ref };
        } else if (targetKind === 'room-floor') {
          const r = floor.rooms.find((x) => x.id === targetId);
          if (r) r.floorMaterial = { ...ref };
        } else if (targetKind === 'room-ceiling') {
          const r = floor.rooms.find((x) => x.id === targetId);
          if (r) r.ceilingMaterial = { ...ref };
        } else if (targetKind === 'item') {
          const it = floor.items.find((x) => x.id === targetId);
          if (it) {
            it.primaryMaterialId = ref.materialId;
            if (ref.colorOverride) it.primaryColor = ref.colorOverride;
          }
        }
      });
    },

    addCameraBookmark: (cam) => {
      mutateViewState((draft) => {
        draft.cameras.push({ ...cam, id: uid('cam') });
      });
      get().notify(`Saved viewpoint ${cam.name}`, 'success');
    },

    deleteCameraBookmark: (id) => {
      mutateViewState((draft) => {
        draft.cameras = draft.cameras.filter((c) => c.id !== id);
      });
    },

    addSnapshot: (snap) => {
      mutateViewState((draft) => {
        draft.snapshots.unshift({
          ...snap,
          id: uid('snap'),
          createdAt: new Date().toISOString(),
        });
      });
      get().notify(`Saved ${snap.name}`, 'success');
    },

    deleteSnapshot: (id) => {
      mutateViewState((draft) => {
        draft.snapshots = draft.snapshots.filter((s) => s.id !== id);
      });
    },

    addMoodboardCard: (card) => {
      mutateViewState((draft) => {
        const maxZ = draft.moodboard.reduce((m, c) => Math.max(m, c.zIndex), 0);
        draft.moodboard.push({ ...card, id: uid('mb'), zIndex: maxZ + 1 });
      });
    },

    updateMoodboardCard: (id, patch) => {
      mutateViewState((draft) => {
        const c = draft.moodboard.find((x) => x.id === id);
        if (c) Object.assign(c, patch);
      });
    },

    deleteMoodboardCard: (id) => {
      mutateViewState((draft) => {
        draft.moodboard = draft.moodboard.filter((x) => x.id !== id);
      });
    },

    applyVectorizedWalls: (segments, replaceCurrent, sourceImageUrl, widthMeters = 11) => {
      if (segments.length === 0) return;
      const changed = mutateActiveProject((draft, currentFloor) => {
        let targetFloor = currentFloor;
        if (!replaceCurrent) {
          const nextIdx = draft.floors.length;
          const maxEl = Math.max(...draft.floors.map((f) => f.elevationY + f.defaultWallHeight), 0);
          targetFloor = {
            id: uid('floor'),
            name: `Vectorized Level ${nextIdx + 1}`,
            levelIndex: nextIdx,
            elevationY: Number((maxEl + 0.15).toFixed(2)),
            defaultWallHeight: currentFloor.defaultWallHeight,
            showRoof: false,
            roofStyle: 'gabled',
            roofMaterial: { materialId: 'outdoor-roof-slate' },
            nodes: [],
            walls: [],
            rooms: [],
            items: [],
            stairs: [],
          };
          draft.floors.push(targetFloor);
          draft.activeFloorId = targetFloor.id;
        } else {
          targetFloor.nodes = [];
          targetFloor.walls = [];
          targetFloor.rooms = [];
          targetFloor.items = [];
          targetFloor.stairs = [];
        }

        for (const seg of segments) {
          const sNode = splitWallAtNodeIfNeeded(targetFloor, seg.start) ?? getOrCreateNode(targetFloor, seg.start, 0.2);
          const eNode = splitWallAtNodeIfNeeded(targetFloor, seg.end) ?? getOrCreateNode(targetFloor, seg.end, 0.2);
          if (sNode.id === eNode.id) continue;
          const dup = targetFloor.walls.some(
            (w) =>
              (w.startNodeId === sNode.id && w.endNodeId === eNode.id) ||
              (w.startNodeId === eNode.id && w.endNodeId === sNode.id)
          );
          if (!dup) {
            targetFloor.walls.push({
              id: uid('wall'),
              startNodeId: sNode.id,
              endNodeId: eNode.id,
              curveOffset: 0,
              thickness: seg.thickness,
              height: targetFloor.defaultWallHeight,
              frontMaterial: { materialId: 'paint-white' },
              backMaterial: { materialId: 'paint-white' },
              openings: [],
            });
          }
        }
        if (sourceImageUrl) {
          targetFloor.underlay = {
            dataUrl: sourceImageUrl,
            fileName: 'vectorized-blueprint.png',
            widthMeters,
            heightMeters: Number((widthMeters * 0.72).toFixed(2)),
            offsetX: 0,
            offsetY: 0,
            opacity: 0.22,
            rotation: 0,
            locked: true,
            visible: false,
          };
        }
        recomputeRooms(targetFloor);
      });
      if (changed) get().notify(`Converted blueprint into ${segments.length} editable 2D & 3D walls`, 'success');
    },

    applySmartFurnishToRoom: (roomId, newItems, floorMaterial, replaceExisting) => {
      mutateActiveProject((_draft, floor) => {
        const room = floor.rooms.find((r) => r.id === roomId);
        if (!room) return;
        if (replaceExisting) {
          floor.items = floor.items.filter(
            (it) => it.locked || !pointInPolygon({ x: it.x, y: it.y }, room.polygon)
          );
        }
        floor.items.push(...newItems);
        room.floorMaterial = { ...floorMaterial };
      });
    },

    applyMaterialToAllWalls: (materialRef) => {
      mutateActiveProject((_draft, floor) => {
        for (const w of floor.walls) {
          if (w.locked) continue;
          w.frontMaterial = { ...materialRef };
          w.backMaterial = { ...materialRef };
        }
      });
    },

    addCommentPin: (floorId, x, y, text) => {
      const trimmed = text.trim();
      if (!trimmed || !canComment()) return null;
      const s = get();
      const pin: CommentPin = {
        id: uid('cmt'),
        floorId,
        x: Number(x.toFixed(3)),
        y: Number(y.toFixed(3)),
        author: s.collabUserName || 'Designer',
        color: s.collabUserColor || '#20bd57',
        text: trimmed,
        resolved: false,
        replies: [],
        createdAt: new Date().toISOString(),
      };
      mutateViewState((draft) => {
        if (!draft.comments) draft.comments = [];
        draft.comments.push(pin);
      });
      return pin;
    },

    replyCommentPin: (commentId, text) => {
      const trimmed = text.trim();
      if (!trimmed || !canComment()) return null;
      const author = get().collabUserName || 'Designer';
      let updated: CommentPin | null = null;
      mutateViewState((draft) => {
        const c = draft.comments?.find((x) => x.id === commentId);
        if (!c) return;
        c.replies.push({
          id: uid('rep'),
          author,
          text: trimmed,
          createdAt: new Date().toISOString(),
        });
        updated = JSON.parse(JSON.stringify(c));
      });
      return updated;
    },

    toggleResolveComment: (commentId) => {
      if (!canComment()) return null;
      let updated: CommentPin | null = null;
      mutateViewState((draft) => {
        const c = draft.comments?.find((x) => x.id === commentId);
        if (!c) return;
        c.resolved = !c.resolved;
        updated = JSON.parse(JSON.stringify(c));
      });
      return updated;
    },

    deleteCommentPin: (commentId) => {
      if (!canComment()) return;
      mutateViewState((draft) => {
        if (draft.comments) {
          draft.comments = draft.comments.filter((c) => c.id !== commentId);
        }
      });
    },

    syncCommentsFromRemote: (projectId, comments) => {
      const state = get();
      const local = state.projects.find((p) => p.id === projectId);
      if (!local) return;
      const next = { ...local, comments };
      set({ projects: state.projects.map((p) => (p.id === projectId ? next : p)) });
      persistRemoteChange(next);
    },

    applyRemoteProject: (projectId, remoteProj) => {
      const state = get();
      const local = state.projects.find((p) => p.id === projectId);
      if (!local) return;
      const next: Project = {
        ...remoteProj,
        id: local.id,
        spaceId: local.spaceId,
        folderId: local.folderId,
      };
      set({ projects: state.projects.map((p) => (p.id === projectId ? next : p)) });
      persistRemoteChange(next);
    },

    openSharedProject: (projectId, remoteProj) => {
      const state = get();
      if (state.projects.some((p) => p.id === projectId)) {
        state.applyRemoteProject(projectId, remoteProj);
        if (state.activeProjectId === projectId) {
          // Undo steps from before joining would overwrite the room's plan.
          set({ past: [], future: [] });
          return;
        }
      } else {
        const shared: Project = {
          ...remoteProj,
          id: projectId,
          spaceId: state.spaces[0]?.id ?? 'space_default',
          folderId: undefined,
        };
        const projects = [shared, ...state.projects];
        set({ projects });
        void saveProjectToDb(shared);
        void saveWorkspaceMeta(state.spaces, state.folders, projects);
      }
      get().openProject(projectId);
    },

    setCollabState: (patch) => set(patch),
  };
});
