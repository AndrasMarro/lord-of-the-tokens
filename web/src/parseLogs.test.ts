import { describe, expect, it } from "vitest";
import { UsageAggregator } from "./parseLogs";

const rec = (o: object) => JSON.stringify(o);
const asst = (id: string, req: string, ts: string, usage: object, model = "claude-opus-5-5") =>
  rec({ type: "assistant", timestamp: ts, requestId: req, message: { id, model, usage } });

function run(lines: string[], fileKey = "f") {
  const a = new UsageAggregator();
  lines.forEach((l, i) => a.addLine(l, fileKey, i));
  return a.rows();
}

describe("UsageAggregator", () => {
  const lines = [
    asst("m1", "r1", "2026-12-02T08:00:00Z", { input_tokens: 10, output_tokens: 5, cache_creation_input_tokens: 100, cache_read_input_tokens: 50 }),
    asst("m1", "r1", "2026-12-02T08:00:01Z", { input_tokens: 10, output_tokens: 20, cache_creation_input_tokens: 100, cache_read_input_tokens: 50 }),
    asst("m2", "r2", "2026-12-03T01:00:00Z", { input_tokens: 1, output_tokens: 2 }),
    asst("m3", "r3", "2026-12-03T02:00:00Z", { input_tokens: 999, output_tokens: 999 }, "<synthetic>"),
    rec({ type: "user", timestamp: "2026-12-02T08:00:00Z" }),
    '{"type":"assist',
  ];

  it("dedupes streaming snapshots, keeping the max per field", () => {
    expect(run(lines)[0]).toEqual({
      date: "2026-12-02", tool: "claude-code", model: "claude-opus-5-5",
      input_tokens: 10, output_tokens: 20, cache_tokens: 150,
    });
  });

  it("buckets by Europe/Zurich day", () => {
    const rows = run(lines);
    expect(rows).toHaveLength(2);
    expect(rows[1]).toMatchObject({ date: "2026-12-03", input_tokens: 1, output_tokens: 2, cache_tokens: 0 });
  });

  it("rolls late-evening UTC timestamps to next Swiss day (CET and CEST)", () => {
    const rows = run([
      asst("m-cet", "r-cet", "2026-12-02T23:30:00Z", { input_tokens: 10, output_tokens: 5 }),
      asst("m-cest", "r-cest", "2026-07-02T22:30:00Z", { input_tokens: 20, output_tokens: 7 }),
    ]);
    expect(rows.map((r) => ({ date: r.date, input: r.input_tokens }))).toEqual([
      { date: "2026-07-03", input: 20 },
      { date: "2026-12-03", input: 10 },
    ]);
  });

  it("skips synthetic, non-assistant and malformed lines", () => {
    expect(run(lines).reduce((s, r) => s + r.input_tokens, 0)).toBe(11);
  });

  it("returns [] for no input", () => {
    expect(run([])).toEqual([]);
  });

  it("parses Antigravity PLANNER_RESPONSE DONE entries", () => {
    const agLines = [
      rec({ step_index: 1, type: "PLANNER_RESPONSE", status: "RUNNING", created_at: "2026-12-10T10:00:00Z", model: "gemini-4-neon", input_tokens: 999 }),
      rec({ step_index: 1, type: "PLANNER_RESPONSE", status: "DONE", created_at: "2026-12-10T10:00:02Z", model: "gemini-4-neon", input_tokens: 12, output_tokens: 8, cache_read_tokens: 40 }),
    ];
    expect(run(agLines, "conv-1/.system_generated/logs/transcript.jsonl")).toEqual([
      {
        date: "2026-12-10",
        tool: "antigravity",
        model: "gemini-4-neon",
        input_tokens: 12,
        output_tokens: 8,
        cache_tokens: 40,
      },
    ]);
  });

  it("parses Codex token_count deltas and splits cached_input_tokens", () => {
    const codexLines = [
      rec({ type: "turn_context", payload: { model: "gpt-5-codex" } }),
      rec({
        timestamp: "2026-12-10T11:00:00Z",
        type: "event_msg",
        payload: {
          type: "token_count",
          info: { total_token_usage: { input_tokens: 100, cached_input_tokens: 40, output_tokens: 10 } },
        },
      }),
      rec({
        timestamp: "2026-12-10T11:01:00Z",
        type: "event_msg",
        payload: {
          type: "token_count",
          info: { total_token_usage: { input_tokens: 150, cached_input_tokens: 60, output_tokens: 25 } },
        },
      }),
    ];
    expect(run(codexLines, "sessions/2026/12/10/rollout.jsonl")).toEqual([
      {
        date: "2026-12-10",
        tool: "codex",
        model: "gpt-5-codex",
        input_tokens: 90,
        output_tokens: 25,
        cache_tokens: 60,
      },
    ]);
  });
});
