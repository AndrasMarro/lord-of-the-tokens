import { describe, expect, it } from "vitest";
import { buildCalendar } from "./calendar";

const pts = (o: Record<string, number>) => Object.entries(o).map(([date, tokens]) => ({ date, tokens }));

describe("buildCalendar", () => {
  // 2026-12-10 is a Thursday.
  it("ends with the week of today, Monday first, and leaves the days after today empty", () => {
    const c = buildCalendar(pts({}), "2026-12-10", 53);
    expect(c.weeks).toHaveLength(53);
    const last = c.weeks[52];
    expect(last[0]?.date).toBe("2026-12-07");
    expect(last[3]?.date).toBe("2026-12-10");
    expect(last[4]).toBeNull();
    expect(c.weeks[0][0]?.date).toBe("2025-12-08");
  });

  it("counts active days and the best day, and starts every column on a Monday", () => {
    const c = buildCalendar(pts({ "2026-12-10": 500, "2026-12-09": 100, "2026-01-05": 40 }), "2026-12-10", 53);
    expect(c.active).toBe(3);
    expect(c.best).toBe(500);
    expect(c.bestDate).toBe("2026-12-10");
    for (const w of c.weeks) expect(new Date(`${w[0]!.date}T00:00:00Z`).getUTCDay()).toBe(1);
  });

  it("uses quartiles of the days with usage, so one huge day does not wash out the rest", () => {
    const data = Object.fromEntries(Array.from({ length: 8 }, (_, i) => [`2026-12-0${i + 1}`, (i + 1) * 10]));
    data["2026-12-10"] = 1_000_000;
    const c = buildCalendar(pts(data), "2026-12-10", 4);
    const level = (d: string) => c.weeks.flat().find((x) => x?.date === d)!.level;
    expect(level("2026-12-01")).toBe(1);
    expect(level("2026-12-04")).toBe(2);
    expect(level("2026-12-07")).toBe(3);
    expect(level("2026-12-10")).toBe(4);
    expect(level("2026-11-30")).toBe(0);
  });

  it("handles no usage at all", () => {
    const c = buildCalendar([], "2026-12-10", 4);
    expect(c.active).toBe(0);
    expect(c.bestDate).toBeNull();
    expect(c.weeks.flat().every((d) => d === null || d.level === 0)).toBe(true);
  });
});
