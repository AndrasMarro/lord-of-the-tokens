import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseClaudeLogs } from "../src/parse.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const fixtureRoot = path.join(__dirname, "fixtures", "projects");

test("deduplicates streaming snapshots and keeps max per field", async () => {
  const rows = await parseClaudeLogs(fixtureRoot);
  assert.deepEqual(rows[0], {
    date: "2026-12-02",
    tool: "claude-code",
    model: "claude-opus-5-5",
    input_tokens: 10,
    output_tokens: 20,
    cache_tokens: 150,
  });
});

test("buckets by UTC day", async () => {
  const rows = await parseClaudeLogs(fixtureRoot);
  assert.equal(rows.length, 2);
  assert.deepEqual(rows[1], {
    date: "2026-12-03",
    tool: "claude-code",
    model: "claude-opus-5-5",
    input_tokens: 1,
    output_tokens: 2,
    cache_tokens: 0,
  });
});

test("skips synthetic, non-assistant and malformed lines", async () => {
  const rows = await parseClaudeLogs(fixtureRoot);
  const totalInput = rows.reduce((sum, row) => sum + row.input_tokens, 0);
  assert.equal(totalInput, 11);
});

test("returns [] for missing root", async () => {
  const rows = await parseClaudeLogs("/nonexistent");
  assert.deepEqual(rows, []);
});
