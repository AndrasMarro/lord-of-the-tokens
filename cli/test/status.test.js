import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { saveConfig } from "../src/config.js";
import { hookCommand, installHook } from "../src/init.js";

const cliEntry = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");

test("lott status exits 1 until config and hook exist, then 0", async () => {
  const home = await fs.mkdtemp(path.join(os.tmpdir(), "lott-status-"));
  const cfgPath = path.join(home, "config.json");
  const env = { ...process.env, HOME: home, USERPROFILE: home, LOTT_CONFIG: cfgPath };
  const status = () => spawnSync(process.execPath, [cliEntry, "status"], { env, encoding: "utf8" });

  try {
    const missing = status();
    assert.equal(missing.status, 1);
    assert.match(missing.stdout, /Konfiguration: fehlt/);
    assert.match(missing.stdout, /SessionEnd-Hook: fehlt/);

    await saveConfig({ url: "https://proj.supabase.co", anonKey: "a", token: "t" }, cfgPath);
    await installHook(path.join(home, ".claude", "settings.json"), hookCommand(cliEntry));
    const ok = status();
    assert.equal(ok.status, 0, ok.stdout + ok.stderr);
    assert.match(ok.stdout, /proj\.supabase\.co/);
    assert.match(ok.stdout, /SessionEnd-Hook: installiert/);
    assert.match(ok.stdout, /Letzter Fehler: keiner/);
  } finally {
    await fs.rm(home, { recursive: true, force: true });
  }
});
