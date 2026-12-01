import type { ExpressionItem, RenderedClipPackage, StoryboardProject } from '../types';

const DB_NAME = 'movie-expression-clip-db';
const DB_VERSION = 1;
const STORE_CLIPS = 'rendered-clips';
const CUSTOM_EXPRESSIONS_KEY = 'mec_custom_expressions_v1';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_CLIPS)) {
        db.createObjectStore(STORE_CLIPS, { keyPath: 'projectKey' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export function computeProjectCacheKey(project: StoryboardProject): string {
  const lineSignature = project.beats
    .map(
      (b) =>
        `${b.beatNumber}:${b.lines.map((l) => `${l.speaker}=${l.text.trim()}`).join('|')}`,
    )
    .join('||');
  return `${project.id}::${project.scene.format}::${lineSignature}`;
}

export async function getCachedClip(
  projectKey: string,
): Promise<RenderedClipPackage | null> {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_CLIPS, 'readonly');
      const store = tx.objectStore(STORE_CLIPS);
      const req = store.get(projectKey);
      req.onsuccess = () => resolve((req.result as RenderedClipPackage) ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function saveCachedClip(pkg: RenderedClipPackage): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_CLIPS, 'readwrite');
      const store = tx.objectStore(STORE_CLIPS);
      store.put(pkg);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Cache is best-effort; ignore storage quota errors gracefully
  }
}

export function loadCustomExpressions(): ExpressionItem[] {
  try {
    const raw = localStorage.getItem(CUSTOM_EXPRESSIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCustomExpressions(items: ExpressionItem[]): void {
  try {
    localStorage.setItem(CUSTOM_EXPRESSIONS_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage errors
  }
}
