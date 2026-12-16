import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { formatDaily } from "../src/daily.js";
import { formatLimits, latestCodexLimits } from "../src/limits.js";
import { formatReport } from "../src/report.js";
import { syncUsage } from "../src/sync.js";
import { CLI_VERSION, detectCliLang } from "../src/version.js";

test("CLI version header is sent on sync requests and detectCliLang defaults to de", async () => {
  let sentHeaders = null;
  await syncUsage({
    rows: [{ date: "2026-12-10", tool: "codex", model: "gpt-5-codex", input_tokens: 1, output_tokens: 2, cache_tokens: 0 }],
    cfg: { url: "https://example.supabase.co", anonKey: "k", token: "t" },
    fetchImpl: async (_url, opts) => {
      sentHeaders = opts.headers;
      return { ok: true, json: async () => 1 };
    },
    log: () => {},
  });
  assert.equal(sentHeaders["X-Lott-Cli-Version"], CLI_VERSION);
  assert.equal(detectCliLang({}, {}), "de");
  assert.equal(detectCliLang({ lang: "en" }, {}), "en");
  assert.equal(detectCliLang({}, { LOTT_LANG: "en-US" }), "en");
});

test("English CLI output works for report, daily, and limits", () => {
  const rows = [
    { date: "2026-12-10", tool: "claude-code", model: "claude-opus-5-5", input_tokens: 1000, output_tokens: 2000, cache_tokens: 500 },
  ];
  assert.match(formatReport(rows, { lang: "en" }), /Score = input \+ output/);
  assert.match(formatReport([], { lang: "en" }), /no logs found/);
  assert.match(formatDaily(rows, { date: "2026-12-10", today: "2026-12-10", lang: "en" }), /Today, 10\.12\.2026/);
  assert.match(formatDaily(rows, { date: "2026-12-10", today: "2026-12-10", lang: "en" }), /Streak: 1 day/);
  assert.match(formatLimits({ claude: null, codex: null }, 1_700_000_000, { lang: "en" }), /no data/);
});

test("latestCodexLimits caches unchanged session files by mtime and size", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "lott-codex-cache-"));
  const cacheFile = path.join(dir, "codex-limits-cache.json");
  const logFile = path.join(dir, "session.jsonl");
  try {
    await fs.writeFile(
      logFile,
      [
        JSON.stringify({
          timestamp: "2026-12-16T10:00:00Z",
          type: "event_msg",
          payload: {
            type: "token_count",
            rate_limits: { plan_type: "plus", primary: { used_percent: 25, window_minutes: 300, resets_at: 1800000000 } },
          },
        }),
      ].join("\n"),
    );

    const first = await latestCodexLimits(dir, cacheFile);
    assert.equal(first.planType, "plus");
    assert.equal(first.windows[0].usedPct, 25);

    if (process.platform !== "win32") {
      const stat = await fs.stat(cacheFile);
      assert.equal(stat.mode & 0o777, 0o600);
    }

    // Second call uses the cached result identically
    const second = await latestCodexLimits(dir, cacheFile);
    assert.deepEqual(second, first);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});
