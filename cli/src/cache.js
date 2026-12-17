import fs from "node:fs/promises";
import path from "node:path";
import { configPath } from "./config.js";

// Bump when parser output changes, so old caches are rebuilt instead of reused.
const CACHE_VERSION = 4; // 4: Antigravity CLI skips chunks/ via isUsageLog; 3: cold-cache re-sends count as cache; 2: items carry the Swiss hour

/**
 * Returns the parse cache path, next to the config file (~/.config/lott/cache.json).
 * @returns {string}
 */
function cachePath() {
  return path.join(path.dirname(configPath()), "cache.json");
}

/**
 * Loads a versioned per-file parse cache. A missing, corrupt or outdated file gives an empty cache.
 * `prev` holds the stored entries, `next` collects this run's entries, `touched` the re-parsed dates,
 * and `dirty` tracks whether the cache needs to be written back to disk.
 * @param {{full?: boolean, filePath?: string, version?: number}} [opts] full ignores the stored entries
 * @returns {Promise<{prev: Record<string, any>, next: Record<string, any>, touched: Set<string>, dirty: boolean}>}
 */
export async function loadCache({ full = false, filePath = cachePath(), version = CACHE_VERSION } = {}) {
  const cache = { prev: {}, next: {}, touched: new Set(), dirty: full };
  if (full) return cache;
  try {
    const parsed = JSON.parse(await fs.readFile(filePath, "utf8"));
    if (
      parsed?.version === version &&
      parsed.files &&
      typeof parsed.files === "object" &&
      !Array.isArray(parsed.files)
    ) {
      cache.prev = parsed.files;
    } else {
      cache.dirty = true;
    }
  } catch {
    // Missing or corrupt: rebuild from the logs.
    cache.dirty = true;
  }
  return cache;
}

/**
 * True when at least one file was re-parsed, added, or removed since `loadCache`,
 * or when the cache file was missing/outdated and needs to be written.
 * @param {{prev: Record<string, any>, next: Record<string, any>, dirty?: boolean}} cache
 * @returns {boolean}
 */
export function isCacheDirty(cache) {
  if (cache.dirty) return true;
  const prevKeys = Object.keys(cache.prev);
  const nextKeys = Object.keys(cache.next);
  if (prevKeys.length !== nextKeys.length) return true;
  return prevKeys.some((k) => !Object.prototype.hasOwnProperty.call(cache.next, k));
}

/**
 * Writes this run's entries (files no longer on disk drop out) with 0600 permissions.
 * The temp file plus rename keeps a concurrent hook and timer from leaving half a file.
 * @param {{next: object}} cache
 * @param {string} [filePath]
 * @param {number} [version]
 */
export async function saveCache(cache, filePath = cachePath(), version = CACHE_VERSION) {
  await fs.mkdir(path.dirname(filePath), { recursive: true, mode: 0o700 });
  const tmp = `${filePath}.${process.pid}.tmp`;
  await fs.writeFile(tmp, JSON.stringify({ version, files: cache.next }), {
    encoding: "utf8",
    mode: 0o600,
  });
  await fs.chmod(tmp, 0o600);
  await fs.rename(tmp, filePath);
}

/** Deletes the cache, so the next sync uploads everything (e.g. after a new login). */
export async function clearCache(filePath = cachePath()) {
  await fs.rm(filePath, { force: true });
}
