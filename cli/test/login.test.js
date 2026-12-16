import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const cliEntry = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");
const setupPath = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "web", "public", "setup.js");

test("lott login reads token from LOTT_TOKEN env var when --token is omitted", async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "lott-login-"));
  const cfgPath = path.join(tmpDir, "config.json");
  const env = {
    ...process.env,
    HOME: tmpDir,
    USERPROFILE: tmpDir,
    LOTT_CONFIG: cfgPath,
    LOTT_TOKEN: "env-secret-token",
  };

  try {
    const res = spawnSync(
      process.execPath,
      [cliEntry, "login", "--url", "https://example.supabase.co", "--key", "anon-key"],
      { env, encoding: "utf8" }
    );
    assert.equal(res.status, 0, res.stderr);
    const saved = JSON.parse(await fs.readFile(cfgPath, "utf8"));
    assert.deepEqual(saved, {
      url: "https://example.supabase.co",
      anonKey: "anon-key",
      token: "env-secret-token",
    });
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});

test("lott login fails when both --token and LOTT_TOKEN are missing", async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "lott-login-"));
  const cfgPath = path.join(tmpDir, "config.json");
  const env = { ...process.env, HOME: tmpDir, USERPROFILE: tmpDir, LOTT_CONFIG: cfgPath };
  delete env.LOTT_TOKEN;

  try {
    const res = spawnSync(
      process.execPath,
      [cliEntry, "login", "--url", "https://example.supabase.co", "--key", "anon-key"],
      { env, encoding: "utf8" }
    );
    assert.equal(res.status, 1);
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});

test("setup.js piped to node - accepts LOTT_TOKEN from env without --token in argv", async () => {
  const tmpHome = await fs.mkdtemp(path.join(os.tmpdir(), "lott-setup-env-"));
  const setupSource = await fs.readFile(setupPath, "utf8");
  const env = {
    ...process.env,
    HOME: tmpHome,
    USERPROFILE: tmpHome,
    LOTT_TOKEN: "env-setup-tok",
    LOTT_SKIP_SCHEDULER: "1",
  };
  delete env.LOTT_CONFIG;

  try {
    const res = spawnSync(
      process.execPath,
      ["-", "--url", "http://127.0.0.1:1", "--key", "anon-test", "--skip-sync"],
      { input: setupSource, env, encoding: "utf8" }
    );
    assert.equal(res.status, 0, res.stderr);
    const cfg = JSON.parse(await fs.readFile(path.join(tmpHome, ".config", "lott", "config.json"), "utf8"));
    assert.deepEqual(cfg, { url: "http://127.0.0.1:1", anonKey: "anon-test", token: "env-setup-tok" });
  } finally {
    await fs.rm(tmpHome, { recursive: true, force: true });
  }
});
