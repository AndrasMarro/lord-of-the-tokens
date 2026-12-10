import { describe, expect, it } from "vitest";
import { buildDemoHours, matchesFilter, toDayDetail, toHourDetails, toHourly, mergeHourSpellings } from "./dayDetail";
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

describe("day filter and hour details", () => {
  const hours = [
    { hour: 9, tokens: 100, tool: "claude-code", model: "opus" },
    { hour: 9, tokens: 300, tool: "codex", model: "gpt" },
    { hour: 14, tokens: 50, tool: "codex", model: "gpt" },
    { hour: 14, tokens: 20, tool: "codex", model: "gpt-mini" },
  ];

  it("matches by tool and model, null means all", () => {
    const r = { tool: "codex", model: "gpt" };
    expect(matchesFilter({ tool: null, model: null }, r)).toBe(true);
    expect(matchesFilter({ tool: "codex", model: null }, r)).toBe(true);
    expect(matchesFilter({ tool: "codex", model: "gpt-mini" }, r)).toBe(false);
    expect(matchesFilter({ tool: "claude-code", model: null }, r)).toBe(false);
  });

  it("sums the hourly slots only for the rows that pass the filter", () => {
    const codex = toHourly(hours, (r) => matchesFilter({ tool: "codex", model: null }, r));
    expect(codex[9]).toBe(300);
    expect(codex[14]).toBe(70);
    expect(toHourly(hours).reduce((a, b) => a + b, 0)).toBe(470);
  });

  it("lists the active hours in order with their models by size", () => {
    const d = toHourDetails(hours);
    expect(d.map((h) => [h.hour, h.tokens])).toEqual([[9, 400], [14, 70]]);
    expect(d[0].models.map((m) => m.model)).toEqual(["gpt", "opus"]);
    expect(d[1].models.map((m) => m.model)).toEqual(["gpt", "gpt-mini"]);
  });

  it("ignores hours outside 0-23 and empty counters", () => {
    expect(toHourDetails([{ hour: 24, tokens: 5 }, { hour: 3, tokens: 0 }])).toEqual([]);
  });
});

describe("mergeHourSpellings", () => {
  it("adds up the hours of one model written two ways and keeps the rest apart", () => {
    const merged = mergeHourSpellings([
      { hour: 9, tokens: 10, tool: "claude-code", model: "claude-opus-5.5" },
      { hour: 9, tokens: 5, tool: "claude-code", model: "claude-opus-5-5" },
      { hour: 10, tokens: 1, tool: "claude-code", model: "claude-opus-5-5" },
      { hour: 9, tokens: 2, tool: "codex", model: "claude-opus-5-5" },
    ]);
    expect(merged).toHaveLength(3);
    expect(merged.find((r) => r.hour === 9 && r.tool === "claude-code")).toMatchObject({ tokens: 15, model: "claude-opus-5-5" });
  });
});
