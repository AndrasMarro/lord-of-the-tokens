import { describe, expect, it } from "vitest";
import { toSeries, type DailyRow } from "./series";
import { niceCeiling } from "./components/UsageChart";

describe("toSeries", () => {
  it("sums models per day and fills missing days ascending", () => {
    const rows: DailyRow[] = [
      {
        date: "2026-12-01",
        model: "claude-opus-5-5",
        input_tokens: 1,
        output_tokens: 2,
        cache_tokens: 3,
      },
      {
        date: "2026-12-01",
        model: "claude-sonnet-4",
        input_tokens: 10,
        output_tokens: 0,
        cache_tokens: 0,
      },
      {
        date: "2026-12-03",
        model: "claude-opus-5-5",
        input_tokens: 5,
        output_tokens: 7,
        cache_tokens: 8,
      },
    ];

    expect(toSeries(rows, 3, "2026-12-03")).toEqual([
      { date: "2026-12-01", tokens: 16 },
      { date: "2026-12-02", tokens: 0 },
      { date: "2026-12-03", tokens: 20 },
    ]);
  });

  it("ignores rows outside the window and returns zeroes when empty", () => {
    const rows: DailyRow[] = [
      {
        date: "2026-11-30",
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

describe("niceCeiling", () => {
  it("rounds chart ceilings up to clean quartile-divisible values", () => {
    expect(niceCeiling(0)).toBe(4);
    expect(niceCeiling(1_890_000)).toBe(2_000_000);
    expect(niceCeiling(900)).toBe(1_000);
  });
});
