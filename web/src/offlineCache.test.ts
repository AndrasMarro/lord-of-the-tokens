import { afterEach, describe, expect, it, vi } from "vitest";
import { loadFolders, rememberFolder, type Dir } from "./folderMemory";
import { loadOwn, mergeQueue, saveOwn } from "./offlineCache";

const r = (date: string, tool: "codex" | "claude-code", model: string, i: number, o: number, c: number, hours?: Record<string, number>) => ({ date, tool, model, input_tokens: i, output_tokens: o, cache_tokens: c, ...(hours ? { hours } : {}) });

/** Minimal in-memory IndexedDB enforcing version upgrades and object-store existence checks. */
function makeFakeIndexedDB(seed?: { version: number; stores: Record<string, Record<string, unknown>> }) {
  let version = seed?.version ?? 0;
  const stores = new Map<string, Map<string, unknown>>(
    Object.entries(seed?.stores ?? {}).map(([name, entries]) => [name, new Map(Object.entries(entries))]),
  );
  let opens = 0;
  let closes = 0;

  const idbReq = <T,>(run: () => T) => {
    const req: { result?: T; error?: unknown; onsuccess?: () => void; onerror?: () => void } = {};
    queueMicrotask(() => {
      try {
        req.result = run();
        req.onsuccess?.();
      } catch (err) {
        req.error = err;
        req.onerror?.();
      }
    });
    return req as unknown as IDBRequest<T>;
  };

  const factory = {
    open(_name: string, targetVersion = 1) {
      opens++;
      const req: { result?: unknown; error?: unknown; onupgradeneeded?: () => void; onsuccess?: () => void; onerror?: () => void } = {};
      const db = {
        objectStoreNames: { contains: (s: string) => stores.has(s) },
        createObjectStore(s: string) {
          if (stores.has(s)) throw new Error(`Store ${s} already exists`);
          stores.set(s, new Map());
        },
        transaction(s: string) {
          const map = stores.get(s);
          if (!map) throw new Error(`NotFoundError: object store "${s}" not found`);
          return {
            objectStore: () => ({
              get: (k: string) => idbReq(() => map.get(k)),
              put: (v: unknown, k: string) => idbReq(() => { map.set(k, v); return k; }),
              delete: (k: string) => idbReq(() => { map.delete(k); }),
            }),
          };
        },
        close: () => { closes++; },
      };
      queueMicrotask(() => {
        try {
          req.result = db;
          if (targetVersion > version) {
            version = targetVersion;
            req.onupgradeneeded?.();
          }
          req.onsuccess?.();
        } catch (err) {
          req.error = err;
          req.onerror?.();
        }
      });
      return req as unknown as IDBOpenDBRequest;
    },
  };

  return { factory, getVersion: () => version, getCounts: () => ({ opens, closes }) };
}

const fakeDir = (name: string) =>
  ({ name, isSameEntry: async (other: { name: string }) => other.name === name }) as unknown as Dir;

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("mergeQueue", () => {
  it("keeps the larger counter per day, tool and model, and never lowers one", () => {
    const m = mergeQueue([r("2026-12-10", "codex", "m", 100, 50, 9)], [r("2026-12-10", "codex", "m", 80, 70, 9)]);
    expect(m).toEqual([r("2026-12-10", "codex", "m", 100, 70, 9)]);
  });
  it("keeps different days, tools and models apart", () => {
    const m = mergeQueue([r("2026-12-10", "codex", "m", 1, 1, 0)], [r("2026-12-10", "claude-code", "m", 2, 2, 0), r("2026-12-11", "codex", "m", 3, 3, 0), r("2026-12-10", "codex", "n", 4, 4, 0)]);
    expect(m).toHaveLength(4);
  });
  it("merges the hour counters with the larger value per hour and does not change its inputs", () => {
    const a = [r("2026-12-10", "codex", "m", 1, 1, 0, { "9": 5, "10": 1 })];
    const b = [r("2026-12-10", "codex", "m", 1, 1, 0, { "9": 2, "11": 7 })];
    const m = mergeQueue(a, b);
    expect(m[0].hours).toEqual({ "9": 5, "10": 1, "11": 7 });
    expect(a[0].hours).toEqual({ "9": 5, "10": 1 });
  });
});

describe("shared IndexedDB v2 store (offlineCache + folderMemory)", () => {
  const row = r("2026-12-10", "codex", "m", 10, 5, 0);

  it("works when offlineCache opens first and folderMemory second, closing all handles", async () => {
    const fake = makeFakeIndexedDB();
    vi.stubGlobal("indexedDB", fake.factory);

    await saveOwn("u1", [row], { username: "ada" });
    await rememberFolder(fakeDir("projects"));

    expect((await loadOwn("u1"))?.rows).toEqual([row]);
    expect((await loadFolders()).map((d) => d.name)).toEqual(["projects"]);
    expect(fake.getCounts().opens).toBe(fake.getCounts().closes);
  });

  it("works when folderMemory opens first and offlineCache second, closing all handles", async () => {
    const fake = makeFakeIndexedDB();
    vi.stubGlobal("indexedDB", fake.factory);

    await rememberFolder(fakeDir("sessions"));
    await saveOwn("u1", [row], { username: "ada" });

    expect((await loadFolders()).map((d) => d.name)).toEqual(["sessions"]);
    expect((await loadOwn("u1"))?.rows).toEqual([row]);
    expect(fake.getCounts().opens).toBe(fake.getCounts().closes);
  });

  it("upgrades an existing v1 DB with only 'folders' to v2 without losing folder handles", async () => {
    const fake = makeFakeIndexedDB({
      version: 1,
      stores: { folders: { dirs: [fakeDir("existing-logs")] } },
    });
    vi.stubGlobal("indexedDB", fake.factory);

    await saveOwn("u1", [row], { username: "ada" });
    expect(fake.getVersion()).toBe(2);
    expect((await loadOwn("u1"))?.rows).toEqual([row]);
    expect((await loadFolders()).map((d) => d.name)).toEqual(["existing-logs"]);
    expect(fake.getCounts().opens).toBe(fake.getCounts().closes);
  });

  it("upgrades an existing v1 DB with only 'kv' to v2 without losing cached usage", async () => {
    const fake = makeFakeIndexedDB({
      version: 1,
      stores: { kv: { own: { userId: "u1", savedAt: 1000, rows: [row], profile: { username: "ada" } } } },
    });
    vi.stubGlobal("indexedDB", fake.factory);

    await rememberFolder(fakeDir("projects"));
    expect(fake.getVersion()).toBe(2);
    expect((await loadOwn("u1"))?.rows).toEqual([row]);
    expect((await loadFolders()).map((d) => d.name)).toEqual(["projects"]);
    expect(fake.getCounts().opens).toBe(fake.getCounts().closes);
  });
});
