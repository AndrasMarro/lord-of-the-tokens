import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  parseAllLogs,
  parseAntigravityLogs,
  parseClaudeLogs,
  parseCodexLogs,
  parseGrokLogs,
  toZurichHour,
} from "../src/parse.js";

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
    hours: { 9: 30 },
  });
});

test("buckets by Europe/Zurich day", async () => {
  const rows = await parseClaudeLogs(fixtureRoot);
  assert.equal(rows.length, 2);
  assert.deepEqual(rows[1], {
    date: "2026-12-03",
    tool: "claude-code",
    model: "claude-opus-5-5",
    input_tokens: 1,
    output_tokens: 2,
    cache_tokens: 0,
    hours: { 2: 3 },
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

test("parses Antigravity transcript.jsonl, dedupes step_index and ignores transcript_full.jsonl", async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "lott-ag-"));
  const logDir = path.join(tmpDir, "conv-1", ".system_generated", "logs");
  await fs.mkdir(logDir, { recursive: true });

  try {
    const transcriptLines = [
      JSON.stringify({
        step_index: 0,
        type: "USER_INPUT",
        status: "DONE",
        created_at: "2026-12-10T09:00:00Z",
      }),
      JSON.stringify({
        step_index: 1,
        type: "PLANNER_RESPONSE",
        status: "RUNNING",
        created_at: "2026-12-10T09:00:05Z",
        model: "gemini-4-neon",
        input_tokens: 9999,
        output_tokens: 9999,
      }),
      JSON.stringify({
        step_index: 1,
        type: "PLANNER_RESPONSE",
        status: "DONE",
        created_at: "2026-12-10T09:00:10Z",
        model: "gemini-4-neon",
        input_tokens: 100,
        output_tokens: 50,
        cache_read_tokens: 300,
      }),
      JSON.stringify({
        step_index: 1,
        type: "PLANNER_RESPONSE",
        status: "DONE",
        created_at: "2026-12-10T09:00:10Z",
        model: "gemini-4-neon",
        input_tokens: 100,
        output_tokens: 75,
        cache_read_tokens: 300,
      }),
      "{broken",
    ].join("\n");

    await fs.writeFile(path.join(logDir, "transcript.jsonl"), transcriptLines);
    await fs.writeFile(path.join(logDir, "transcript_full.jsonl"), transcriptLines);

    const rows = await parseAntigravityLogs(tmpDir);
    assert.deepEqual(rows, [
      {
        date: "2026-12-10",
        tool: "antigravity",
        model: "gemini-4-neon",
        input_tokens: 100,
        output_tokens: 75,
        cache_tokens: 300,
        hours: { 10: 175 },
      },
    ]);
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});

test("Antigravity: a large request without cache read counts as cache, small and cached ones stay input", async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "lott-ag-resend-"));
  const logDir = path.join(tmpDir, "conv-1", ".system_generated", "logs");
  await fs.mkdir(logDir, { recursive: true });
  const step = (i, input, cache) =>
    JSON.stringify({
      step_index: i,
      type: "PLANNER_RESPONSE",
      status: "DONE",
      created_at: "2026-12-10T10:00:00Z",
      model: "gemini-4-neon",
      input_tokens: input,
      output_tokens: 10,
      cache_read_tokens: cache,
    });

  try {
    await fs.writeFile(
      path.join(logDir, "transcript.jsonl"),
      [step(1, 320000, 0), step(2, 3000, 318000), step(3, 5000, 0), step(4, 20000, 0), step(5, 19999, 0)].join("\n")
    );
    const rows = await parseAntigravityLogs(tmpDir);
    assert.equal(rows.length, 1);
    // cold re-sends (320000 and 20000) -> cache; 3000 has a cache read, 5000 and 19999 are below the threshold
    assert.equal(rows[0].input_tokens, 3000 + 5000 + 19999);
    assert.equal(rows[0].cache_tokens, 318000 + 320000 + 20000);
    assert.equal(rows[0].output_tokens, 50);
    assert.deepEqual(rows[0].hours, { 11: 3000 + 5000 + 19999 + 50 }); // 10:00 UTC = 11 Uhr in Zürich
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});

test("parses Codex session logs with total_token_usage deltas and cached_input_tokens split", async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "lott-codex-"));
  const dayDir = path.join(tmpDir, "2026", "12", "10");
  await fs.mkdir(dayDir, { recursive: true });

  try {
    const lines = [
      JSON.stringify({
        timestamp: "2026-12-10T10:00:00Z",
        type: "turn_context",
        payload: { model: "gpt-5-codex" },
      }),
      JSON.stringify({
        timestamp: "2026-12-10T10:01:00Z",
        type: "event_msg",
        payload: {
          type: "token_count",
          info: {
            total_token_usage: {
              input_tokens: 500,
              cached_input_tokens: 200,
              output_tokens: 40,
            },
          },
        },
      }),
      // Duplicate cumulative snapshot -> zero delta
      JSON.stringify({
        timestamp: "2026-12-10T10:01:05Z",
        type: "event_msg",
        payload: {
          type: "token_count",
          info: {
            total_token_usage: {
              input_tokens: 500,
              cached_input_tokens: 200,
              output_tokens: 40,
            },
          },
        },
      }),
      JSON.stringify({
        timestamp: "2026-12-10T10:02:00Z",
        type: "event_msg",
        payload: {
          type: "token_count",
          info: {
            total_token_usage: {
              input_tokens: 800,
              cached_input_tokens: 450,
              output_tokens: 90,
            },
          },
        },
      }),
    ].join("\n");

    await fs.writeFile(path.join(dayDir, "rollout-1.jsonl"), lines);

    const rows = await parseCodexLogs(tmpDir);
    assert.deepEqual(rows, [
      {
        date: "2026-12-10",
        tool: "codex",
        model: "gpt-5-codex",
        input_tokens: 350, // (500-200) + ((800-500)-(450-200)) = 300 + 50
        output_tokens: 90,
        cache_tokens: 450,
        hours: { 11: 440 }, // all events fall into 11:00 Swiss time; the zero-delta duplicate adds nothing
      },
    ]);
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});

test("parseAllLogs combines claude-code, antigravity, and codex sorted by date, tool, model", async () => {
  const tmpAg = await fs.mkdtemp(path.join(os.tmpdir(), "lott-all-ag-"));
  const tmpCodex = await fs.mkdtemp(path.join(os.tmpdir(), "lott-all-codex-"));

  try {
    const agDir = path.join(tmpAg, "c1", ".system_generated", "logs");
    await fs.mkdir(agDir, { recursive: true });
    await fs.writeFile(
      path.join(agDir, "transcript.jsonl"),
      JSON.stringify({
        step_index: 0,
        type: "PLANNER_RESPONSE",
        status: "DONE",
        created_at: "2026-12-02T12:00:00Z",
        model: "gemini-4-neon",
        input_tokens: 5,
        output_tokens: 6,
        cache_read_tokens: 7,
      })
    );

    const codexDir = path.join(tmpCodex, "2026", "12", "02");
    await fs.mkdir(codexDir, { recursive: true });
    await fs.writeFile(
      path.join(codexDir, "s.jsonl"),
      [
        JSON.stringify({ type: "turn_context", payload: { model: "gpt-5-codex" } }),
        JSON.stringify({
          timestamp: "2026-12-02T15:00:00Z",
          type: "event_msg",
          payload: {
            type: "token_count",
            info: {
              last_token_usage: {
                input_tokens: 15,
                cached_input_tokens: 5,
                output_tokens: 4,
              },
            },
          },
        }),
      ].join("\n")
    );

    const rows = await parseAllLogs({
      claudeRoot: fixtureRoot,
      antigravityRoot: tmpAg,
      codexRoot: tmpCodex,
      grokRoot: path.join(tmpAg, "no-grok"),
    });

    assert.equal(rows.length, 4);
    assert.deepEqual(
      rows.map((r) => `${r.date}:${r.tool}`),
      [
        "2026-12-02:antigravity",
        "2026-12-02:claude-code",
        "2026-12-02:codex",
        "2026-12-03:claude-code",
      ]
    );
  } finally {
    await fs.rm(tmpAg, { recursive: true, force: true });
    await fs.rm(tmpCodex, { recursive: true, force: true });
  }
});

test("rolls late-evening UTC timestamps to next Swiss day (CET and CEST)", async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "lott-zurich-"));
  try {
    await fs.writeFile(
      path.join(tmpDir, "s.jsonl"),
      [
        // 23:30 UTC in December = 00:30 CET next day
        JSON.stringify({
          type: "assistant",
          timestamp: "2026-12-02T23:30:00Z",
          requestId: "r-cet",
          message: { id: "m-cet", model: "claude-opus-5-5", usage: { input_tokens: 10, output_tokens: 5 } },
        }),
        // 22:30 UTC in July = 00:30 CEST next day
        JSON.stringify({
          type: "assistant",
          timestamp: "2026-07-02T22:30:00Z",
          requestId: "r-cest",
          message: { id: "m-cest", model: "claude-opus-5-5", usage: { input_tokens: 20, output_tokens: 7 } },
        }),
      ].join("\n")
    );

    const rows = await parseClaudeLogs(tmpDir);
    assert.deepEqual(
      rows.map((r) => ({ date: r.date, input: r.input_tokens })),
      [
        { date: "2026-07-03", input: 20 },
        { date: "2026-12-03", input: 10 },
      ]
    );
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});

test("splits a day into Europe/Zurich hours: input + output only, hour 0 at midnight, no cache-only hours", async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "lott-hours-"));
  try {
    const msg = (id, ts, usage) =>
      JSON.stringify({
        type: "assistant",
        timestamp: ts,
        requestId: `r-${id}`,
        message: { id, model: "claude-opus-5-5", usage },
      });
    await fs.writeFile(
      path.join(tmpDir, "s.jsonl"),
      [
        msg("a", "2026-12-02T08:30:00Z", { input_tokens: 10, output_tokens: 5, cache_read_input_tokens: 999 }),
        msg("b", "2026-12-02T08:45:00Z", { input_tokens: 1, output_tokens: 1 }),
        msg("c", "2026-12-02T09:30:00Z", { input_tokens: 4, output_tokens: 4 }),
        msg("d", "2026-12-02T10:00:00Z", { cache_read_input_tokens: 500 }),
        // 23:00 UTC in December is 00:00 CET the next day: hour 0, not 24
        msg("e", "2026-12-02T23:00:00Z", { input_tokens: 3 }),
      ].join("\n")
    );
    const rows = await parseClaudeLogs(tmpDir);
    assert.deepEqual(
      rows.map((r) => [r.date, r.hours]),
      [
        ["2026-12-02", { 9: 17, 10: 8 }],
        ["2026-12-03", { 0: 3 }],
      ]
    );
    assert.equal(rows[0].cache_tokens, 1499);
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});

test("toZurichHour handles winter time, summer time and bad input", () => {
  assert.equal(toZurichHour("2026-12-02T08:00:00Z"), 9);
  assert.equal(toZurichHour("2026-07-02T08:00:00Z"), 10);
  assert.equal(toZurichHour("2026-12-02"), null);
  assert.equal(toZurichHour("garbage-timestamp"), null);
  assert.equal(toZurichHour(undefined), null);
});

test("parseGrokLogs counts one record per finished turn, splits models, treats cached input as cache", async () => {
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), "lott-grok-"));
  try {
    // 2026-12-02T09:30:00Z = 10:30 in Zurich
    const ts = Date.UTC(2026, 11, 2, 9, 30) / 1000;
    const turn = (eventId, modelUsage, extra = {}) =>
      JSON.stringify({
        timestamp: ts,
        method: "session/update",
        params: {
          update: { sessionUpdate: "turn_completed", usage: { inputTokens: 0, ...extra, modelUsage } },
          _meta: { eventId },
        },
      });
    const dir = path.join(tmp, "%2Fhome%2Fx", "session-1");
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(
      path.join(dir, "updates.jsonl"),
      [
        turn("e1", {
          "grok-4.6": { inputTokens: 1000, outputTokens: 50, cachedReadTokens: 800, cacheCreationTokens: 0 },
          "grok-4.6-build": { inputTokens: 300, outputTokens: 20, cachedReadTokens: 0 },
        }),
        turn("e1", { "grok-4.6": { inputTokens: 1000, outputTokens: 50, cachedReadTokens: 800 } }), // replayed
        JSON.stringify({ timestamp: ts, params: { update: { sessionUpdate: "agent_message_chunk" } } }),
        "not json",
      ].join("\n")
    );
    // Same file name elsewhere must not matter; other files are ignored.
    await fs.writeFile(path.join(dir, "chat_history.jsonl"), turn("e9", { "grok-4.6": { inputTokens: 5, outputTokens: 5 } }));

    const rows = await parseGrokLogs(tmp);
    assert.deepEqual(rows, [
      {
        date: "2026-12-02",
        tool: "grok",
        model: "grok-4.6",
        input_tokens: 200,
        output_tokens: 50,
        cache_tokens: 800,
        hours: { 10: 250 },
      },
      {
        date: "2026-12-02",
        tool: "grok",
        model: "grok-4.6-build",
        input_tokens: 300,
        output_tokens: 20,
        cache_tokens: 0,
        hours: { 10: 320 },
      },
    ]);
  } finally {
    await fs.rm(tmp, { recursive: true, force: true });
  }
});
