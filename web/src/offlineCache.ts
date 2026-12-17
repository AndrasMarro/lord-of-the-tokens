import type { DailyRow } from "./series";
import type { UsageRow } from "./parseLogs";

/**
 * Offline help, kept in IndexedDB of this browser only (never in the service worker, which must not hold numbers):
 *  - "own": the last loaded daily rows and profile of the signed-in person, so the overview opens without a connection
 *  - "queue": counters read while offline (or when the upload failed), uploaded when the connection is back
 * Both belong to one user id and are removed on sign out and when the account is deleted. Other people's numbers
 * (the leaderboard) are deliberately never stored: they can be set to private at any time.
 */
const DB = "lott";
const DB_VERSION = 2;
const STORE = "kv";
export const FOLDERS_STORE = "folders";

export type OwnCache = { userId: string; savedAt: number; rows: DailyRow[]; profile: unknown };
export type Queue = { userId: string; rows: UsageRow[] };

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
      if (!db.objectStoreNames.contains(FOLDERS_STORE)) db.createObjectStore(FOLDERS_STORE);
    };
    // An old tab still holding a v1 connection blocks the upgrade; fail fast so callers fall back to the network instead of hanging.
    let blocked = false;
    req.onblocked = () => {
      blocked = true;
      reject(new Error("IndexedDB upgrade blocked by another tab"));
    };
    req.onsuccess = () => {
      if (blocked) return req.result.close(); // caller already gave up
      req.result.onversionchange = () => req.result.close();
      resolve(req.result);
    };
    req.onerror = () => reject(req.error);
  });
}

export async function runStore<T>(
  store: string,
  mode: IDBTransactionMode,
  f: (s: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const req = f(db.transaction(store, mode).objectStore(store));
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  } finally {
    db.close();
  }
}

// Every call is best effort: a browser without IndexedDB (or in private mode) just has no offline help.
const get = <T,>(key: string) => runStore<T | undefined>(STORE, "readonly", (s) => s.get(key)).catch(() => undefined);
const put = (key: string, value: unknown) => runStore(STORE, "readwrite", (s) => s.put(value, key)).then(() => undefined, () => undefined);
const del = (key: string) => runStore(STORE, "readwrite", (s) => s.delete(key)).then(() => undefined, () => undefined);

export const saveOwn = (userId: string, rows: DailyRow[], profile: unknown) => put("own", { userId, savedAt: Date.now(), rows, profile } satisfies OwnCache);

export async function loadOwn(userId: string): Promise<OwnCache | null> {
  const v = await get<OwnCache>("own");
  return v && v.userId === userId && Array.isArray(v.rows) ? v : null;
}

export async function loadQueue(userId: string): Promise<UsageRow[]> {
  const v = await get<Queue>("queue");
  return v && v.userId === userId && Array.isArray(v.rows) ? v.rows : [];
}

export const saveQueue = (userId: string, rows: UsageRow[]) => put("queue", { userId, rows } satisfies Queue);
export const clearQueue = () => del("queue");

/** Removes everything this file keeps (sign out, account deletion). */
export async function clearOffline(): Promise<void> {
  await Promise.all([del("own"), del("queue")]);
}

const keyOf = (r: UsageRow) => `${r.date}|${r.tool}|${r.model}`;

/**
 * Two lists of day rows as one. Rows are full day totals and the server never lowers a value, so for the same day, tool
 * and model the larger number wins: sending an older import again is harmless.
 */
export function mergeQueue(a: UsageRow[], b: UsageRow[]): UsageRow[] {
  const map = new Map<string, UsageRow>();
  for (const r of [...a, ...b]) {
    const k = keyOf(r);
    const prev = map.get(k);
    if (!prev) {
      map.set(k, { ...r, ...(r.hours ? { hours: { ...r.hours } } : {}) });
      continue;
    }
    prev.input_tokens = Math.max(prev.input_tokens, r.input_tokens);
    prev.output_tokens = Math.max(prev.output_tokens, r.output_tokens);
    prev.cache_tokens = Math.max(prev.cache_tokens, r.cache_tokens);
    if (r.hours) {
      prev.hours = { ...(prev.hours ?? {}) };
      for (const [h, n] of Object.entries(r.hours)) prev.hours[h] = Math.max(prev.hours[h] ?? 0, n);
    }
  }
  return [...map.values()];
}
