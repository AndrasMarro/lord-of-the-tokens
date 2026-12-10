import { describe, expect, it } from "vitest";
import { streakOf } from "./streak";

// 1 = a day with usage, 0 = nothing. The last entry is today.
const days = (bits: string) => [...bits].map((b, i) => ({ date: `2026-12-${String(i + 1).padStart(2, "0")}`, tokens: b === "1" ? 100 : 0 }));

describe("streakOf", () => {
  it("counts the days in a row up to today", () => {
    expect(streakOf(days("0110111"))).toMatchObject({ current: 3, longest: 3, atRisk: false, capped: false });
  });

  it("keeps the flame alive while today is still empty, but flags it", () => {
    expect(streakOf(days("0111110"))).toMatchObject({ current: 5, longest: 5, atRisk: true });
  });

  it("is out after a missed day, and starts again with the next active one", () => {
    expect(streakOf(days("1110000"))).toMatchObject({ current: 0, longest: 3, atRisk: true });
    expect(streakOf(days("1110010"))).toMatchObject({ current: 1, longest: 3, atRisk: true });
    expect(streakOf(days("1110001"))).toMatchObject({ current: 1, longest: 3, atRisk: false });
  });

  it("says when the run reaches the start of the window, so the real streak may be longer", () => {
    expect(streakOf(days("1111"))).toMatchObject({ current: 4, capped: true });
    expect(streakOf(days("0111"))).toMatchObject({ current: 3, capped: false });
  });

  it("handles an empty window", () => {
    expect(streakOf([])).toEqual({ current: 0, longest: 0, atRisk: false, capped: false });
  });
});
