import { describe, expect, it } from "vitest";
import { buildDemoHours, toDayDetail, toHourly } from "./dayDetail";
import type { DailyRow } from "./series";

const row = (date: string, tool: string, model: string, i: number, o: number, c: number): DailyRow => ({
  date, tool, model, input_tokens: i, output_tokens: o, cache_tokens: c,
});

describe("toDayDetail", () => {
  const rows = [
    row("2026-12-01", "claude-code", "opus", 100, 50, 9000),
    row("2026-12-01", "claude-code", "sonnet", 10, 5, 500),
    row("2026-12-01", "codex", "gpt", 400, 100, 0),
    row("2026-12-02", "codex", "gpt", 1, 1, 1),
  ];

  it("scores input + output only and keeps cache separate", () => {
    const d = toDayDetail(rows, "2026-12-01");
    expect(d.score).toBe(665);
    expect(d.input).toBe(510);
    expect(d.output).toBe(155);
    expect(d.cache).toBe(9500);
  });

  it("ignores other days and sorts models and tools by score", () => {
    const d = toDayDetail(rows, "2026-12-01");
    expect(d.models.map((m) => m.model)).toEqual(["gpt", "opus", "sonnet"]);
    expect(d.tools).toEqual([
      { tool: "codex", score: 500 },
      { tool: "claude-code", score: 165 },
    ]);
  });

  it("merges duplicate tool+model rows and returns empty for unknown days", () => {
    const d = toDayDetail([row("2026-12-03", "codex", "gpt", 1, 2, 3), row("2026-12-03", "codex", "gpt", 4, 5, 6)], "2026-12-03");
    expect(d.models).toHaveLength(1);
    expect(d.models[0]).toMatchObject({ input: 5, output: 7, cache: 9, score: 12 });
    expect(toDayDetail(rows, "2000-01-01").models).toEqual([]);
  });
});

describe("toHourly and buildDemoHours", () => {
  it("sums per hour and ignores out-of-range hours", () => {
    const h = toHourly([
      { hour: 9, tokens: 10 }, { hour: 9, tokens: 5 }, { hour: 0, tokens: 1 },
      { hour: 24, tokens: 99 }, { hour: -1, tokens: 99 }, { hour: 1.5, tokens: 99 },
    ]);
    expect(h).toHaveLength(24);
    expect(h[9]).toBe(15);
    expect(h[0]).toBe(1);
    expect(h.reduce((a, b) => a + b, 0)).toBe(16);
  });

  it("demo hours add up to the day's score", () => {
    for (const score of [0, 1, 306_180, 1_234_567]) {
      const h = buildDemoHours("2026-12-09", score);
      expect(h).toHaveLength(24);
      expect(h.reduce((a, b) => a + b, 0)).toBe(score);
      expect(h.every((n) => n >= 0)).toBe(true);
    }
  });
});
