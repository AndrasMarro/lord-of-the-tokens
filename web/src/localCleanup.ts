import { canRememberFolders, forgetFolders } from "./folderMemory";

type StorageLike = Pick<Storage, "length" | "key" | "removeItem">;

/**
 * Removes all local browser data written by Lord of the Tokens (used on account deletion):
 * every `lott_*` localStorage entry and any remembered folder handles in IndexedDB.
 */
export async function clearLocalAppData(opts?: {
  storage?: StorageLike;
  forgetFoldersFn?: () => Promise<unknown>;
}): Promise<void> {
  const storage = opts?.storage ?? (typeof localStorage !== "undefined" ? localStorage : null);
  if (storage) {
    try {
      const keys: string[] = [];
      for (let i = 0; i < storage.length; i++) {
        const k = storage.key(i);
        if (k && k.startsWith("lott_")) keys.push(k);
      }
      keys.forEach((k) => storage.removeItem(k));
    } catch {
      /* storage blocked */
    }
  }

  const forget = opts?.forgetFoldersFn ?? (canRememberFolders ? forgetFolders : null);
  if (forget) {
    try {
      await forget();
    } catch {
      /* IndexedDB unavailable or blocked */
    }
  }
}
