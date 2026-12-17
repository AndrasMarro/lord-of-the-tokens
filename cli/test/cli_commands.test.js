import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { CLI_VERSION } from "../src/version.js";
import { todayZurichDate } from "../../shared/parseCore.js";

const cliEntry = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");

function isolatedEnv(tmp, extra = {}) {
  const empty = path.join(tmp, "empty");
  return {
    ...process.env,
    HOME: tmp,
    USERPROFILE: tmp,
    LOTT_CONFIG: path.join(tmp, "config.json"),
    LOTT_LOG_ROOT: path.join(tmp, "claude"),
    LOTT_ANTIGRAVITY_ROOT: empty,
    LOTT_CODEX_ROOT: path.join(tmp, "codex"),
    LOTT_GROK_ROOT: empty,
    ...extra,
  };
}

test("CLI --version, -v, version, and unknown command handling", () => {
  for (const flag of ["--version", "-v", "version"]) {
    const res = spawnSync(process.execPath, [cliEntry, flag], { encoding: "utf8" });
    assert.equal(res.status, 0);
    assert.equal(res.stdout.trim(), `lott ${CLI_VERSION}`);
  }
  const bad = spawnSync(process.execPath, [cliEntry, "nonexistent-cmd"], { encoding: "utf8" });
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /Unbekannter Befehl: nonexistent-cmd/);
});

test("lott daily --date validates dates and exits 1 on invalid input", async () => {
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), "lott-cmd-daily-"));
  try {
    const bad = spawnSync(process.execPath, [cliEntry, "daily", "--date", "not-a-date"], {
      env: isolatedEnv(tmp),
      encoding: "utf8",
    });
    assert.equal(bad.status, 1);
    assert.match(bad.stderr, /Verwendung: lott daily/);
  } finally {
    await fs.rm(tmp, { recursive: true, force: true });
  }
});

test("lott login writes config (via --token or LOTT_TOKEN) and clears existing cache.json; missing flags exit 1", async () => {
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), "lott-cmd-login-"));
  try {
    const env = isolatedEnv(tmp);
    delete env.LOTT_TOKEN;
    const bad = spawnSync(process.execPath, [cliEntry, "login", "--url", "https://x.test", "--key", "anon-1"], {
      env,
      encoding: "utf8",
    });
    assert.equal(bad.status, 1);

    const cachePath = path.join(tmp, "cache.json");
    await fs.writeFile(cachePath, JSON.stringify({ version: 1, files: { a: {} } }), "utf8");

    const ok = spawnSync(
      process.execPath,
      [cliEntry, "login", "--url", "https://x.test", "--key", "anon-1", "--token", "tok-1"],
      { env, encoding: "utf8" }
    );
    assert.equal(ok.status, 0, ok.stderr);
    const saved = JSON.parse(await fs.readFile(path.join(tmp, "config.json"), "utf8"));
    assert.deepEqual(saved, { url: "https://x.test", anonKey: "anon-1", token: "tok-1" });
    await assert.rejects(() => fs.stat(cachePath), { code: "ENOENT" });

    const fromEnv = spawnSync(
      process.execPath,
      [cliEntry, "login", "--url", "https://x.test", "--key", "anon-1"],
      { env: { ...env, LOTT_TOKEN: "env-secret-token" }, encoding: "utf8" }
    );
    assert.equal(fromEnv.status, 0, fromEnv.stderr);
    const savedEnv = JSON.parse(await fs.readFile(path.join(tmp, "config.json"), "utf8"));
    assert.deepEqual(savedEnv, { url: "https://x.test", anonKey: "anon-1", token: "env-secret-token" });
  } finally {
    await fs.rm(tmp, { recursive: true, force: true });
  }
});

test("lott statusline parses stdin JSON, persists limits, handles malformed stdin, and feeds lott limits --json + lott brief", async () => {
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), "lott-cmd-limits-"));
  try {
    const env = isolatedEnv(tmp);
    const futureReset = Math.floor(Date.now() / 1000) + 3600;
    const statusInput = JSON.stringify({
      session_id: "sess-cli-1",
      rate_limits: {
        five_hour: { used_percentage: 37, resets_at: futureReset },
        seven_day: { used_percentage: 14, resets_at: futureReset + 86400 },
      },
    });

    const sl = spawnSync(process.execPath, [cliEntry, "statusline"], {
      env,
      input: statusInput,
      encoding: "utf8",
    });
    assert.equal(sl.status, 0, sl.stderr);
    const plainSl = sl.stdout.replace(/\x1b\[[0-9;]*m/g, "");
    assert.match(plainSl, /5 h 37 %/);

    // Malformed stdin must still exit 0 silently without crashing Claude Code's statusLine
    const badSl = spawnSync(process.execPath, [cliEntry, "statusline"], {
      env,
      input: "{not json",
      encoding: "utf8",
    });
    assert.equal(badSl.status, 0);

    // Write a Claude log for today so `lott brief` includes today's tokens too
    const today = todayZurichDate();
    await fs.mkdir(path.join(tmp, "claude", "p1"), { recursive: true });
    await fs.writeFile(
      path.join(tmp, "claude", "p1", "s.jsonl"),
      JSON.stringify({
        type: "assistant",
        timestamp: `${today}T10:00:00Z`,
        requestId: "r-brief",
        message: { id: "m-brief", model: "claude-opus-5-5", usage: { input_tokens: 1500, output_tokens: 500 } },
      })
    );

    const limJson = spawnSync(process.execPath, [cliEntry, "limits", "--json"], { env, encoding: "utf8" });
    assert.equal(limJson.status, 0, limJson.stderr);
    const parsed = JSON.parse(limJson.stdout);
    assert.equal(parsed.claude.windows.length, 2);
    assert.equal(parsed.claude.windows[0].usedPct, 37);

    const brief = spawnSync(process.execPath, [cliEntry, "brief"], { env, encoding: "utf8" });
    assert.equal(brief.status, 0, brief.stderr);
    assert.match(brief.stdout, /5 h 37 %/);
    assert.match(brief.stdout, /heute 2 Tsd\./);
    assert.match(brief.stdout, /\$0,016/);
  } finally {
    await fs.rm(tmp, { recursive: true, force: true });
  }
});
