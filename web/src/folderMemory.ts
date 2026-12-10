import { isUsageLog } from "./parseLogs";

/**
 * Remembering log folders between visits, so a refresh is one click instead of the folder dialog.
 * Needs the File System Access API (Chrome, Edge, Opera). Firefox and Safari do not have it, and Brave only behind
 * a flag, so `canRememberFolders` is false there and the page falls back to the plain folder input.
 * Only the folder handles are kept, in this browser's IndexedDB. Nothing is sent anywhere.
 */
export type Dir = FileSystemDirectoryHandle & {
  values(): AsyncIterable<FileSystemHandle>;
  queryPermission(o: { mode: "read" }): Promise<PermissionState>;
  requestPermission(o: { mode: "read" }): Promise<PermissionState>;
};

export const canRememberFolders = typeof window !== "undefined" && "showDirectoryPicker" in window && typeof indexedDB !== "undefined";

const DB = "lott";
const STORE = "folders";
const KEY = "dirs";

function idb<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(DB, 1);
    open.onupgradeneeded = () => open.result.createObjectStore(STORE);
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const req = run(open.result.transaction(STORE, mode).objectStore(STORE));
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    };
  });
}

export const loadFolders = (): Promise<Dir[]> => idb<Dir[] | undefined>("readonly", (s) => s.get(KEY)).then((v) => v ?? []);
export const forgetFolders = (): Promise<unknown> => idb("readwrite", (s) => s.put([], KEY));

export async function pickFolder(): Promise<Dir> {
  return (await (window as unknown as { showDirectoryPicker(o: { mode: "read" }): Promise<Dir> }).showDirectoryPicker({ mode: "read" }));
}

/** Adds the folder to the remembered ones, unless the same one is already there. */
export async function rememberFolder(dir: Dir): Promise<Dir[]> {
  const all = await loadFolders();
  for (const d of all) if (await d.isSameEntry(dir)) return all;
  const next = [...all, dir];
  await idb("readwrite", (s) => s.put(next, KEY));
  return next;
}

/** True when we may read the folder. Asking needs a click, so call this from a click handler. */
export async function ensureRead(dir: Dir): Promise<boolean> {
  if ((await dir.queryPermission({ mode: "read" })) === "granted") return true;
  return (await dir.requestPermission({ mode: "read" })) === "granted";
}

/** The usage logs inside a folder, with the same `webkitRelativePath` a folder input would give them. */
export async function filesOf(dir: Dir): Promise<File[]> {
  const out: File[] = [];
  async function walk(d: Dir, prefix: string) {
    for await (const e of d.values()) {
      const path = `${prefix}/${e.name}`;
      if (e.kind === "directory") await walk(e as Dir, path);
      else if (isUsageLog(path)) {
        const f = await (e as FileSystemFileHandle).getFile();
        Object.defineProperty(f, "webkitRelativePath", { value: path });
        out.push(f);
      }
    }
  }
  await walk(dir, dir.name);
  return out;
}
