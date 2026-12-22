import type { Folder, Project, Space } from '../schema/types';

const DB_NAME = 'floorcraft_studio_db';
const DB_VERSION = 1;
const STORE_PROJECTS = 'projects';
const STORE_META = 'meta';
const LS_FALLBACK_KEY = 'floorcraft_workspace_v1';

export interface WorkspaceBundle {
  spaces: Space[];
  folders: Folder[];
  projects: Project[];
}

export type SaveStatus = 'saved' | 'saving' | 'error';

let pendingWrites = 0;
const failedProjects = new Map<string, Project>();
let statusListener: ((status: SaveStatus) => void) | null = null;

export function onSaveStatusChange(listener: ((status: SaveStatus) => void) | null) {
  statusListener = listener;
}

function reportStatus() {
  if (failedProjects.size > 0) statusListener?.('error');
  else statusListener?.(pendingWrites > 0 ? 'saving' : 'saved');
}

async function trackWrite(project: Project, write: () => Promise<void>): Promise<boolean> {
  pendingWrites++;
  // A newer write replaces the failed copy, so Retry cannot bring back older content.
  failedProjects.delete(project.id);
  reportStatus();
  let ok = true;
  try {
    await write();
  } catch {
    ok = false;
    failedProjects.set(project.id, project);
  }
  pendingWrites--;
  reportStatus();
  return ok;
}

export async function retryFailedSaves(): Promise<void> {
  await Promise.all([...failedProjects.values()].map(saveProjectToDb));
}

let dbPromise: Promise<IDBDatabase> | null = null;

// The connection stays open so a save issued while the page closes can start immediately.
function openDb(): Promise<IDBDatabase> {
  if (!dbPromise) {
    dbPromise = connect();
    dbPromise.catch(() => {
      dbPromise = null;
    });
  }
  return dbPromise;
}

function connect(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_PROJECTS)) {
        db.createObjectStore(STORE_PROJECTS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => {
      const db = req.result;
      db.onclose = () => {
        dbPromise = null;
      };
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      resolve(db);
    };
    req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB'));
  });
}

export async function loadWorkspace(): Promise<WorkspaceBundle | null> {
  try {
    const db = await openDb();
    const tx = db.transaction([STORE_PROJECTS, STORE_META], 'readonly');
    const projectsStore = tx.objectStore(STORE_PROJECTS);
    const metaStore = tx.objectStore(STORE_META);

    const [projects, spacesRec, foldersRec] = await Promise.all([
      new Promise<Project[]>((res, rej) => {
        const r = projectsStore.getAll();
        r.onsuccess = () => res((r.result as Project[]) || []);
        r.onerror = () => rej(r.error);
      }),
      new Promise<{ key: string; value: Space[] } | undefined>((res, rej) => {
        const r = metaStore.get('spaces');
        r.onsuccess = () => res(r.result);
        r.onerror = () => rej(r.error);
      }),
      new Promise<{ key: string; value: Folder[] } | undefined>((res, rej) => {
        const r = metaStore.get('folders');
        r.onsuccess = () => res(r.result);
        r.onerror = () => rej(r.error);
      }),
    ]);

    if (!spacesRec && projects.length === 0) return null;
    return {
      spaces: spacesRec?.value ?? [],
      folders: foldersRec?.value ?? [],
      projects,
    };
  } catch {
    try {
      const raw = localStorage.getItem(LS_FALLBACK_KEY);
      return raw ? (JSON.parse(raw) as WorkspaceBundle) : null;
    } catch {
      return null;
    }
  }
}

function saveProjectToFallback(project: Project) {
  const raw = localStorage.getItem(LS_FALLBACK_KEY);
  const bundle: WorkspaceBundle = raw ? JSON.parse(raw) : { spaces: [], folders: [], projects: [] };
  const others = bundle.projects.filter((p) => p.id !== project.id);
  localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify({ ...bundle, projects: [project, ...others] }));
}

export function saveProjectToDb(project: Project): Promise<boolean> {
  return trackWrite(project, async () => {
    let db: IDBDatabase;
    try {
      db = await openDb();
    } catch {
      saveProjectToFallback(project);
      return;
    }
    const tx = db.transaction(STORE_PROJECTS, 'readwrite');
    tx.objectStore(STORE_PROJECTS).put(project);
    const done = new Promise<void>((res, rej) => {
      tx.oncomplete = () => res();
      tx.onerror = () => rej(tx.error);
      tx.onabort = () => rej(tx.error);
    });
    tx.commit?.();
    await done;
  });
}

export async function deleteProjectFromDb(projectId: string): Promise<void> {
  failedProjects.delete(projectId);
  reportStatus();
  try {
    const db = await openDb();
    const tx = db.transaction(STORE_PROJECTS, 'readwrite');
    tx.objectStore(STORE_PROJECTS).delete(projectId);
    await new Promise<void>((res, rej) => {
      tx.oncomplete = () => res();
      tx.onerror = () => rej(tx.error);
    });
  } catch {
    // ignore
  }
}

export async function saveWorkspaceMeta(spaces: Space[], folders: Folder[], projects?: Project[]): Promise<void> {
  try {
    const db = await openDb();
    const tx = db.transaction(STORE_META, 'readwrite');
    const store = tx.objectStore(STORE_META);
    store.put({ key: 'spaces', value: spaces });
    store.put({ key: 'folders', value: folders });
    await new Promise<void>((res, rej) => {
      tx.oncomplete = () => res();
      tx.onerror = () => rej(tx.error);
    });
  } catch {
    if (projects) {
      try {
        localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify({ spaces, folders, projects }));
      } catch {
        // quota exceeded
      }
    }
  }
}

export function validateImportedProject(data: unknown): Project | null {
  if (!data || typeof data !== 'object') return null;
  const obj = data as Partial<Project>;
  if (!obj.name || !Array.isArray(obj.floors) || obj.floors.length === 0) return null;
  return obj as Project;
}
