import { describe, expect, it } from "vitest";
import { UsageAggregator } from "./parseLogs";

const rec = (o: object) => JSON.stringify(o);
const asst = (id: string, req: string, ts: string, usage: object, model = "claude-opus-5-5") =>
  rec({ type: "assistant", timestamp: ts, requestId: req, message: { id, model, usage } });

function run(lines: string[]) {
  const a = new UsageAggregator();
  lines.forEach((l, i) => a.addLine(l, "f", i));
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

  it("buckets by UTC day", () => {
    const rows = run(lines);
    expect(rows).toHaveLength(2);
    expect(rows[1]).toMatchObject({ date: "2026-12-03", input_tokens: 1, output_tokens: 2, cache_tokens: 0 });
  });

  it("skips synthetic, non-assistant and malformed lines", () => {
    expect(run(lines).reduce((s, r) => s + r.input_tokens, 0)).toBe(11);
  });

  it("returns [] for no input", () => {
    expect(run([])).toEqual([]);
  });
});
