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

function openDb(): Promise<IDBDatabase> {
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
    req.onsuccess = () => resolve(req.result);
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

    db.close();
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

export async function saveProjectToDb(project: Project): Promise<void> {
  try {
    const db = await openDb();
    const tx = db.transaction(STORE_PROJECTS, 'readwrite');
    tx.objectStore(STORE_PROJECTS).put(project);
    await new Promise<void>((res, rej) => {
      tx.oncomplete = () => res();
      tx.onerror = () => rej(tx.error);
    });
    db.close();
  } catch {
    // Fallback handled by saveWorkspaceMeta
  }
}

export async function deleteProjectFromDb(projectId: string): Promise<void> {
  try {
    const db = await openDb();
    const tx = db.transaction(STORE_PROJECTS, 'readwrite');
    tx.objectStore(STORE_PROJECTS).delete(projectId);
    await new Promise<void>((res, rej) => {
      tx.oncomplete = () => res();
      tx.onerror = () => rej(tx.error);
    });
    db.close();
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
    db.close();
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
