import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { loadConfig, saveConfig } from "../src/config.js";

test("saveConfig and loadConfig round-trip with 0600 permissions", async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "lott-cfg-"));
  const cfgPath = path.join(tmpDir, "nested", "config.json");
  const cfg = {
    url: "https://example.supabase.co",
    anonKey: "anon-key-123",
    token: "sync-token-abc",
  };

  try {
    await saveConfig(cfg, cfgPath);
    const loaded = await loadConfig(cfgPath);
    assert.deepEqual(loaded, cfg);

    if (process.platform !== "win32") {
      const stat = await fs.stat(cfgPath);
      assert.equal(stat.mode & 0o777, 0o600);
    }
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});
