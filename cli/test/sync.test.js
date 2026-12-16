import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { saveConfig } from "../src/config.js";
import { CHUNK_SIZE, syncUsage } from "../src/sync.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const cliEntry = path.join(__dirname, "..", "src", "index.js");
const fixtureRoot = path.join(__dirname, "fixtures", "projects");

const sampleRows = [
  {
    date: "2026-12-02",
    tool: "claude-code",
    model: "claude-opus-5-5",
    input_tokens: 10,
    output_tokens: 20,
    cache_tokens: 150,
  },
  {
    date: "2026-12-03",
    tool: "claude-code",
    model: "claude-opus-5-5",
    input_tokens: 1,
    output_tokens: 2,
    cache_tokens: 0,
  },
];

const sampleCfg = {
  url: "https://proj.supabase.co",
  anonKey: "anon-key",
  token: "tok-secret-64",
};

test("posts rows to upload_usage with token", async () => {
  let capturedUrl = null;
  let capturedInit = null;

  const fakeFetch = async (url, init) => {
    capturedUrl = url;
    capturedInit = init;
    return {
      ok: true,
      status: 200,
      async json() {
        return 2;
      },
      async text() {
        return "2";
      },
    };
  };

  const res = await syncUsage({
    rows: sampleRows,
    cfg: sampleCfg,
    fetchImpl: fakeFetch,
  });

  assert.ok(capturedUrl.endsWith("/rest/v1/rpc/upload_usage"));
  assert.equal(capturedInit.method, "POST");
  assert.equal(capturedInit.headers.apikey, sampleCfg.anonKey);
  assert.equal(
    capturedInit.headers.Authorization,
    `Bearer ${sampleCfg.anonKey}`
  );
  const body = JSON.parse(capturedInit.body);
  assert.equal(body.p_token, sampleCfg.token);
  assert.equal(body.p_rows.length, 2);
  assert.deepEqual(res, { sent: 2 });
});

test("dry run sends nothing", async () => {
  let called = false;
  const fakeFetch = async () => {
    called = true;
    throw new Error("should not be called");
  };

  const logs = [];
  const res = await syncUsage({
    rows: sampleRows,
    cfg: sampleCfg,
    dryRun: true,
    fetchImpl: fakeFetch,
    log: (msg) => logs.push(msg),
  });

  assert.equal(called, false);
  assert.deepEqual(res, { sent: 0 });
  assert.ok(logs.length > 0);
});

test("throws on http error", async () => {
  const fakeFetch = async () => ({
    ok: false,
    status: 400,
    async text() {
      return JSON.stringify({ message: "invalid token" });
    },
  });

  await assert.rejects(
    () =>
      syncUsage({
        rows: sampleRows,
        cfg: sampleCfg,
        fetchImpl: fakeFetch,
      }),
    /invalid token/
  );
});

test("CLI sync --quiet exits 0 silently on network error, logs it to last-error.log; sync exits 1", async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "lott-sync-cli-"));
  const cfgPath = path.join(tmpDir, "config.json");

  try {
    await saveConfig(
      {
        url: "http://127.0.0.1:1",
        anonKey: "anon",
        token: "tok",
      },
      cfgPath
    );

    const emptyDir = path.join(tmpDir, "empty");
    const env = {
      ...process.env,
      LOTT_CONFIG: cfgPath,
      LOTT_LOG_ROOT: fixtureRoot,
      LOTT_ANTIGRAVITY_ROOT: emptyDir,
      LOTT_CODEX_ROOT: emptyDir,
      LOTT_GROK_ROOT: emptyDir,
    };

    const quietRes = spawnSync(process.execPath, [cliEntry, "sync", "--quiet"], {
      env,
      encoding: "utf8",
    });
    assert.equal(quietRes.status, 0);
    assert.equal(quietRes.stdout, "");
    assert.equal(quietRes.stderr, "");

    const logPath = path.join(tmpDir, "last-error.log");
    const firstLog = await fs.readFile(logPath, "utf8");
    assert.match(firstLog, /^\d{4}-\d{2}-\d{2}T[\d:.]+Z \S.*\n$/);
    assert.equal(firstLog.split("\n").length, 2, "exactly one line");

    spawnSync(process.execPath, [cliEntry, "sync", "--quiet"], { env, encoding: "utf8" });
    const secondLog = await fs.readFile(logPath, "utf8");
    assert.equal(secondLog.split("\n").length, 2, "log is overwritten, not appended");

    const loudRes = spawnSync(process.execPath, [cliEntry, "sync"], {
      env,
      encoding: "utf8",
    });
    assert.equal(loudRes.status, 1);
    assert.notEqual(loudRes.stderr.trim(), "");
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});

test("splits uploads into chunks of CHUNK_SIZE rows and sums the results", async () => {
  const rows = Array.from({ length: CHUNK_SIZE * 2 + 1 }, (_, i) => ({
    ...sampleRows[0],
    model: `m${i}`,
  }));
  const sizes = [];
  const fakeFetch = async (_url, init) => {
    const n = JSON.parse(init.body).p_rows.length;
    sizes.push(n);
    return { ok: true, status: 200, async json() { return n; } };
  };

  const res = await syncUsage({ rows, cfg: sampleCfg, fetchImpl: fakeFetch });

  assert.deepEqual(sizes, [CHUNK_SIZE, CHUNK_SIZE, 1]);
  assert.deepEqual(res, { sent: rows.length });
});
