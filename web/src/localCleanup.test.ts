import { describe, expect, it, vi } from "vitest";
import { clearLocalAppData } from "./localCleanup";

function makeStorage(initial: Record<string, string>) {
  const map = new Map(Object.entries(initial));
  return {
    get length() {
      return map.size;
    },
    key: (i: number) => [...map.keys()][i] ?? null,
    getItem: (k: string) => map.get(k) ?? null,
    removeItem: (k: string) => void map.delete(k),
    keys: () => [...map.keys()],
  };
}

describe("clearLocalAppData", () => {
  it("removes all lott_* localStorage keys and forgets remembered folders, keeping unrelated keys", async () => {
    const storage = makeStorage({
      lott_gh_connections_alex: '{"t":1,"contacts":[]}',
      lott_last_upload: "2026-12-10T10:00:00.000Z",
      lott_range: "all",
      lott_gran: "week",
      lott_tutorial_seen: "1",
      lott_install_dismissed: "1",
      lott_theme: "dark",
      lott_lang: "en",
      unrelated_key: "keep",
    });
    const forget = vi.fn().mockResolvedValue(undefined);

    await clearLocalAppData({ storage, forgetFoldersFn: forget });

    expect(forget).toHaveBeenCalledTimes(1);
    expect(storage.keys()).toEqual(["unrelated_key"]);
  });

  it("does not throw if IndexedDB forgetFolders fails", async () => {
    const storage = makeStorage({ lott_last_upload: "2026-12-10T10:00:00.000Z" });
    const forget = vi.fn().mockRejectedValue(new Error("idb blocked"));

    await expect(clearLocalAppData({ storage, forgetFoldersFn: forget })).resolves.toBeUndefined();
    expect(storage.keys()).toEqual([]);
  });
});
