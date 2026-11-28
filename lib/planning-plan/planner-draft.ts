import type {PlannerScene} from './planner-sync';

export type PlannerSnapshot = {scene: PlannerScene; baseline: PlannerScene};

const storeName = 'sheets';

export function plannerDraftKey(projectId: string, sheetId: string) {
  return `roomdesign-pascal-linked:${projectId}:${sheetId}`;
}

function openDrafts(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('room-design-planner-drafts', 1);
    request.onupgradeneeded = () => request.result.createObjectStore(storeName);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function readLegacyDraft(key: string): PlannerSnapshot | null {
  const saved = localStorage.getItem(key);
  return saved ? JSON.parse(saved) : null;
}

export async function readPlannerDraft(key: string): Promise<PlannerSnapshot | null> {
  let draft: PlannerSnapshot | undefined;
  try {
    const db = await openDrafts();
    try {
      draft = await new Promise<PlannerSnapshot | undefined>((resolve, reject) => {
        const request = db.transaction(storeName).objectStore(storeName).get(key);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
    } finally {
      db.close();
    }
  } catch (error) {
    const legacy = readLegacyDraft(key);
    if (legacy) return legacy;
    throw error;
  }
  return draft ?? readLegacyDraft(key);
}

export async function writePlannerDraft(key: string, draft: PlannerSnapshot) {
  const db = await openDrafts();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error);
      tx.objectStore(storeName).put(draft, key);
    });
  } finally {
    db.close();
  }
  // Preserve the old draft until its replacement has been committed.
  try { localStorage.removeItem(key); } catch { /* IndexedDB already has the draft. */ }
}
