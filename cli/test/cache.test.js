import test from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import fs from "node:fs/promises";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import { loadCache, saveCache } from "../src/cache.js";
import { parseAllLogs, parseClaudeLogs } from "../src/parse.js";

const cliEntry = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");

function claudeLine(id, timestamp, input) {
  return JSON.stringify({
    type: "assistant",
    timestamp,
    requestId: id,
    message: { id, model: "claude-opus-5-5", usage: { input_tokens: input, output_tokens: 1 } },
  });
}

function codexLines(date, totalInput) {
  return [
    JSON.stringify({ type: "turn_context", payload: { model: "gpt-6" } }),
    JSON.stringify({
      type: "event_msg",
      timestamp: `${date}T10:00:00Z`,
      payload: {
        type: "token_count",
        info: { total_token_usage: { input_tokens: totalInput, output_tokens: 2, cached_input_tokens: 0 } },
      },
    }),
  ].join("\n");
}

async function setupRoots() {
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), "lott-cache-"));
  const roots = {
    claudeRoot: path.join(tmp, "claude"),
    antigravityRoot: path.join(tmp, "ag"),
    codexRoot: path.join(tmp, "codex"),
    grokRoot: path.join(tmp, "grok"),
  };
  await fs.mkdir(roots.claudeRoot, { recursive: true });
  await fs.mkdir(path.join(roots.codexRoot, "2026", "12", "05"), { recursive: true });
  await fs.writeFile(path.join(roots.claudeRoot, "a.jsonl"), claudeLine("m1", "2026-12-04T10:00:00Z", 10));
  await fs.writeFile(
    path.join(roots.codexRoot, "2026", "12", "05", "s.jsonl"),
    codexLines("2026-12-05", 100)
  );
  return { tmp, roots };
}

const inputOf = (rows, date, tool) => rows.find((r) => r.date === date && r.tool === tool)?.input_tokens;

test("unchanged files are served from the cache, not re-parsed", async () => {
  const { tmp, roots } = await setupRoots();
  try {
    const first = await loadCache({ full: true });
    await parseAllLogs({ ...roots, cache: first });
    assert.deepEqual([...first.touched].sort(), ["2026-12-04", "2026-12-05"]);

    // Tamper with the stored items: if the file were re-read, the real value 10 would come back.
    const key = `claude-code:${path.join(roots.claudeRoot, "a.jsonl")}`;
    first.next[key].items[0].input = 999;
    const second = { prev: first.next, next: {}, touched: new Set() };
    const rows = await parseAllLogs({ ...roots, cache: second });

    assert.equal(inputOf(rows, "2026-12-04", "claude-code"), 999);
    assert.equal(second.touched.size, 0);
  } finally {
    await fs.rm(tmp, { recursive: true, force: true });
  }
});

test("modified and new files update totals and touch only their dates", async () => {
  const { tmp, roots } = await setupRoots();
  try {
    const first = await loadCache({ full: true });
    await parseAllLogs({ ...roots, cache: first });

    // Codex: the session grows (cumulative total 100 -> 250). Size changes, so it is re-parsed.
    const codexFile = path.join(roots.codexRoot, "2026", "12", "05", "s.jsonl");
    await fs.appendFile(
      codexFile,
      "\n" +
        JSON.stringify({
          type: "event_msg",
          timestamp: "2026-12-05T11:00:00Z",
          payload: {
            type: "token_count",
            info: { total_token_usage: { input_tokens: 250, output_tokens: 3, cached_input_tokens: 0 } },
          },
        })
    );
    // Claude: a new file that repeats m1 (resumed session) and adds m2 on a new day.
    await fs.writeFile(
      path.join(roots.claudeRoot, "b.jsonl"),
      [claudeLine("m1", "2026-12-04T10:00:00Z", 10), claudeLine("m2", "2026-12-06T10:00:00Z", 5)].join("\n")
    );

    const second = { prev: first.next, next: {}, touched: new Set() };
    const rows = await parseAllLogs({ ...roots, cache: second });

    assert.equal(inputOf(rows, "2026-12-05", "codex"), 250);
    assert.equal(inputOf(rows, "2026-12-04", "claude-code"), 10, "m1 still counted once across files");
    assert.equal(inputOf(rows, "2026-12-06", "claude-code"), 5);
    assert.deepEqual([...second.touched].sort(), ["2026-12-04", "2026-12-05", "2026-12-06"]);
    assert.deepEqual(rows, await parseAllLogs(roots), "cached result equals an uncached parse");
  } finally {
    await fs.rm(tmp, { recursive: true, force: true });
  }
});

test("deleted files drop out of the saved cache", async () => {
  const { tmp, roots } = await setupRoots();
  try {
    const cache = await loadCache({ full: true });
    await parseClaudeLogs(roots.claudeRoot, cache);
    await fs.rm(path.join(roots.claudeRoot, "a.jsonl"));
    const next = { prev: cache.next, next: {}, touched: new Set() };
    await parseClaudeLogs(roots.claudeRoot, next);
    assert.deepEqual(next.next, {});
  } finally {
    await fs.rm(tmp, { recursive: true, force: true });
  }
});

test("cache file is 0600, round-trips, and a corrupt or missing file loads empty", async () => {
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), "lott-cache-"));
  const filePath = path.join(tmp, "lott", "cache.json");
  try {
    assert.deepEqual((await loadCache({ filePath })).prev, {});
    const entry = { mtimeMs: 1, size: 2, items: [] };
    await saveCache({ next: { k: entry } }, filePath);
    if (process.platform !== "win32") {
      assert.equal((await fs.stat(filePath)).mode & 0o777, 0o600);
    }
    assert.deepEqual((await loadCache({ filePath })).prev, { k: entry });
    assert.deepEqual((await loadCache({ filePath, full: true })).prev, {});
    await fs.writeFile(filePath, "{not json");
    assert.deepEqual((await loadCache({ filePath })).prev, {});
  } finally {
    await fs.rm(tmp, { recursive: true, force: true });
  }
});

test("CLI sync uploads only touched dates; --full re-uploads everything", async () => {
  const { tmp, roots } = await setupRoots();
  const uploads = [];
  const server = http.createServer((req, res) => {
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => {
      uploads.push(JSON.parse(body).p_rows);
      res.end("0");
    });
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    const cfgPath = path.join(tmp, "cfg", "config.json");
    await fs.mkdir(path.dirname(cfgPath), { recursive: true });
    await fs.writeFile(
      cfgPath,
      JSON.stringify({ url: `http://127.0.0.1:${server.address().port}`, anonKey: "k", token: "t" })
    );
    const env = {
      ...process.env,
      LOTT_CONFIG: cfgPath,
      LOTT_LOG_ROOT: roots.claudeRoot,
      LOTT_ANTIGRAVITY_ROOT: roots.antigravityRoot,
      LOTT_CODEX_ROOT: roots.codexRoot,
      LOTT_GROK_ROOT: roots.grokRoot,
    };
    const sync = (...args) => promisify(execFile)(process.execPath, [cliEntry, "sync", ...args], { env });
    const dates = (rows) => rows.map((r) => r.date).sort();

    await sync();
    assert.deepEqual(dates(uploads[0]), ["2026-12-04", "2026-12-05"]);

    const cacheFilePath = path.join(path.dirname(cfgPath), "cache.json");
    const statAfterFirst = await fs.stat(cacheFilePath);
    await new Promise((r) => setTimeout(r, 25));

    await sync();
    assert.equal(uploads.length, 1, "nothing changed, nothing uploaded");
    const statAfterIdle = await fs.stat(cacheFilePath);
    assert.equal(statAfterIdle.mtimeMs, statAfterFirst.mtimeMs, "idle sync does not rewrite cache.json");

    await fs.writeFile(path.join(roots.claudeRoot, "c.jsonl"), claudeLine("m3", "2026-12-07T10:00:00Z", 3));
    await sync();
    assert.deepEqual(dates(uploads[1]), ["2026-12-07"]);
    const statAfterNew = await fs.stat(cacheFilePath);
    assert.ok(statAfterNew.mtimeMs > statAfterIdle.mtimeMs, "new file rewrites cache.json");

    await fs.rm(path.join(roots.claudeRoot, "c.jsonl"));
    await new Promise((r) => setTimeout(r, 25));
    await sync();
    const statAfterDelete = await fs.stat(cacheFilePath);
    assert.ok(statAfterDelete.mtimeMs > statAfterNew.mtimeMs, "deleted file rewrites cache.json");

    await fs.writeFile(path.join(roots.claudeRoot, "c.jsonl"), claudeLine("m3", "2026-12-07T10:00:00Z", 3));
    await sync("--full");
    assert.deepEqual(dates(uploads[2]), ["2026-12-04", "2026-12-05", "2026-12-07"]);
  } finally {
    server.close();
    await fs.rm(tmp, { recursive: true, force: true });
  }
});
