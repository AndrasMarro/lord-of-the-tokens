import { describe, expect, it } from "vitest";
import { bucketSeries, canonModel, mergeModelSpellings, summarizeSeries, toBreakdown, toSeries, type DailyRow, rangeDays, rowsInRange } from "./series";
import { formatCompactTokens, niceCeiling } from "./components/UsageChart";

describe("toSeries", () => {
  it("sums models per day and fills missing days ascending", () => {
    const rows: DailyRow[] = [
      {
        date: "2026-12-01",
        tool: "claude-code",
        model: "claude-opus-5-5",
        input_tokens: 1,
        output_tokens: 2,
        cache_tokens: 3,
      },
      {
        date: "2026-12-01",
        tool: "claude-code",
        model: "claude-sonnet-4",
        input_tokens: 10,
        output_tokens: 0,
        cache_tokens: 0,
      },
      {
        date: "2026-12-03",
        tool: "claude-code",
        model: "claude-opus-5-5",
        input_tokens: 5,
        output_tokens: 7,
        cache_tokens: 8,
      },
    ];

    expect(toSeries(rows, 3, "2026-12-03")).toEqual([
      { date: "2026-12-01", tokens: 13 }, // (1+2) + 10, cache ignored
      { date: "2026-12-02", tokens: 0 },
      { date: "2026-12-03", tokens: 12 }, // 5+7, cache 8 ignored
    ]);
  });

  it("ignores rows outside the window and returns zeroes when empty", () => {
    const rows: DailyRow[] = [
      {
        date: "2026-11-30",
        tool: "claude-code",
        model: "claude-opus-5-5",
        input_tokens: 100,
        output_tokens: 0,
        cache_tokens: 0,
      },
    ];

    expect(toSeries(rows, 2, "2026-12-03")).toEqual([
      { date: "2026-12-02", tokens: 0 },
      { date: "2026-12-03", tokens: 0 },
    ]);
  });
});

describe("toBreakdown", () => {
  const row = (tool: string, model: string, i: number, o: number, c: number): DailyRow => ({
    date: "2026-12-01",
    tool,
    model,
    input_tokens: i,
    output_tokens: o,
    cache_tokens: c,
  });

  it("totals by tool, token type and model, largest first", () => {
    const b = toBreakdown([
      row("claude-code", "opus", 1, 2, 3),
      row("codex", "gpt", 10, 20, 30),
      row("claude-code", "sonnet", 4, 0, 0),
      row("claude-code", "opus", 0, 0, 100),
    ]);
    expect(b.byTool).toEqual([
      { key: "codex", tokens: 30 },
      { key: "claude-code", tokens: 7 },
    ]);
    expect(b.byType).toEqual({ input: 15, output: 22, cache: 133 });
    expect(b.topModels).toEqual([
      { key: "gpt", tokens: 30 },
      { key: "sonnet", tokens: 4 },
      { key: "opus", tokens: 3 },
    ]);
  });

  it("caps models, drops zero totals and handles no rows", () => {
    const b = toBreakdown(
      [row("codex", "a", 3, 0, 0), row("codex", "b", 2, 0, 0), row("antigravity", "c", 0, 0, 0)],
      1
    );
    expect(b.topModels).toEqual([{ key: "a", tokens: 3 }]);
    expect(b.byTool).toEqual([{ key: "codex", tokens: 5 }]);
    expect(toBreakdown([])).toEqual({
      byTool: [],
      byType: { input: 0, output: 0, cache: 0 },
      topModels: [],
    });
  });
});

describe("niceCeiling", () => {
  it("rounds chart ceilings up to clean quartile-divisible values", () => {
    expect(niceCeiling(0)).toBe(4);
    expect(niceCeiling(1_890_000)).toBe(2_000_000);
    expect(niceCeiling(900)).toBe(1_000);
  });
});

describe("formatCompactTokens", () => {
  it("switches unit where rounding would print 1000 of the smaller one", () => {
    expect(formatCompactTokens(999)).toBe("999");
    expect(formatCompactTokens(999_949)).toBe("999.9k");
    expect(formatCompactTokens(999_950)).toBe("1M");
    expect(formatCompactTokens(1_250_000)).toBe("1.3M");
    expect(formatCompactTokens(999_950_000)).toBe("1B");
    expect(formatCompactTokens(2_340_000_000)).toBe("2.34B");
    expect(formatCompactTokens(1_043_200_000)).toBe("1.04B");
    expect(formatCompactTokens(2_500_000_000)).toBe("2.5B");
  });
});

describe("summarizeSeries", () => {
  it("sums, counts active days and picks the strongest day (later one on a tie)", () => {
    const series = [
      { date: "2026-12-01", tokens: 5 },
      { date: "2026-12-02", tokens: 0 },
      { date: "2026-12-03", tokens: 9 },
      { date: "2026-12-04", tokens: 9 },
    ];
    expect(summarizeSeries(series)).toEqual({ score: 23, activeDays: 3, best: { date: "2026-12-04", tokens: 9 } });
  });

  it("returns no best day for an empty or all-zero series", () => {
    expect(summarizeSeries([])).toEqual({ score: 0, activeDays: 0, best: null });
    expect(summarizeSeries([{ date: "2026-12-01", tokens: 0 }]).best).toBeNull();
  });
});

describe("ranges of the overview", () => {
  const row = (date: string, n = 1): DailyRow => ({ date, tool: "claude-code", model: "m", input_tokens: n, output_tokens: n, cache_tokens: 0 });
  const rows = [row("2026-09-01"), row("2026-11-20"), row("2026-12-03"), row("2026-12-10")];

  it("covers one, seven and thirty days, and all of them back to the first day with data", () => {
    expect(rangeDays("today", rows, "2026-12-10")).toBe(1);
    expect(rangeDays("7d", rows, "2026-12-10")).toBe(7);
    expect(rangeDays("30d", rows, "2026-12-10")).toBe(30);
    expect(rangeDays("all", rows, "2026-12-10")).toBe(101);
  });

  it("shows at least 30 days for all time, also with little or no data", () => {
    expect(rangeDays("all", [row("2026-12-08")], "2026-12-10")).toBe(30);
    expect(rangeDays("all", [], "2026-12-10")).toBe(30);
  });

  it("keeps only the rows inside the range", () => {
    expect(rowsInRange(rows, "today", "2026-12-10").map((r) => r.date)).toEqual(["2026-12-10"]);
    expect(rowsInRange(rows, "7d", "2026-12-10").map((r) => r.date)).toEqual(["2026-12-10"]);
    expect(rowsInRange(rows, "30d", "2026-12-10").map((r) => r.date)).toEqual(["2026-11-20", "2026-12-03", "2026-12-10"]);
    expect(rowsInRange(rows, "all", "2026-12-10")).toHaveLength(4);
  });
});

describe("bucketSeries", () => {
  // 2026-11-29 is a Sunday, 2026-12-07 a Monday.
  const days = ["2026-11-29", "2026-11-30", "2026-12-01", "2026-12-06", "2026-12-07", "2026-12-08"].map((date, i) => ({ date, tokens: (i + 1) * 10 }));

  it("keeps days as they are", () => {
    expect(bucketSeries(days, "day")).toEqual(days);
  });

  it("sums weeks that start on Monday and names them by their Monday", () => {
    expect(bucketSeries(days, "week")).toEqual([
      { date: "2026-11-23", tokens: 10 }, // Sunday 29 Nov belongs to the week of 23 Nov
      { date: "2026-11-30", tokens: 20 + 30 + 40 }, // Mon 30 Nov .. Sun 6 Dec
      { date: "2026-12-07", tokens: 50 + 60 },
    ]);
  });

  it("sums calendar months and names them by their first day", () => {
    expect(bucketSeries(days, "month")).toEqual([
      { date: "2026-11-01", tokens: 30 },
      { date: "2026-12-01", tokens: 30 + 40 + 50 + 60 + 0 },
    ]);
  });

  it("does not change the total", () => {
    const total = (s: { tokens: number }[]) => s.reduce((n, p) => n + p.tokens, 0);
    expect(total(bucketSeries(days, "week"))).toBe(total(days));
    expect(total(bucketSeries(days, "month"))).toBe(total(days));
  });
});

describe("model spellings", () => {
  const row = (model: string, input: number): DailyRow => ({ date: "2026-12-10", tool: "claude-code", model, input_tokens: input, output_tokens: 1, cache_tokens: 2 });

  it("unifies dots, underscores and case, and leaves real differences alone", () => {
    expect(canonModel("claude-opus-5.5")).toBe("claude-opus-5-5");
    expect(canonModel("Claude_Opus 4.6")).toBe("claude-opus-4-6");
    expect(canonModel("gpt-5.2-codex")).toBe("gpt-5-2-codex");
    expect(canonModel("claude-opus-5")).not.toBe(canonModel("claude-opus-5-5"));
    expect(canonModel("google/gemma-4-e4b")).toBe("google/gemma-4-e4b");
  });

  it("adds up rows that only differ in the spelling, per day and tool", () => {
    const merged = mergeModelSpellings([row("claude-opus-5.5", 10), row("claude-opus-5-5", 5), { ...row("claude-opus-5.5", 1), date: "2026-12-09" }, { ...row("claude-opus-5.5", 7), tool: "codex" }]);
    expect(merged).toHaveLength(3);
    expect(merged[0]).toMatchObject({ model: "claude-opus-5-5", input_tokens: 15, output_tokens: 2, cache_tokens: 4 });
  });

  it("does not change its input and copes with numbers that arrive as strings", () => {
    const input = [row("a.b", 1), { ...row("a-b", 1), input_tokens: "4" as unknown as number }];
    const merged = mergeModelSpellings(input);
    expect(merged[0].input_tokens).toBe(5);
    expect(input[0].input_tokens).toBe(1);
    expect(input[0].model).toBe("a.b");
  });
});
