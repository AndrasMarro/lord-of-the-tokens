import { describe, expect, it } from "vitest";
import { mergeQueue } from "./offlineCache";

const r = (date: string, tool: "codex" | "claude-code", model: string, i: number, o: number, c: number, hours?: Record<string, number>) => ({ date, tool, model, input_tokens: i, output_tokens: o, cache_tokens: c, ...(hours ? { hours } : {}) });

describe("mergeQueue", () => {
  it("keeps the larger counter per day, tool and model, and never lowers one", () => {
    const m = mergeQueue([r("2026-12-10", "codex", "m", 100, 50, 9)], [r("2026-12-10", "codex", "m", 80, 70, 9)]);
    expect(m).toEqual([r("2026-12-10", "codex", "m", 100, 70, 9)]);
  });
  it("keeps different days, tools and models apart", () => {
    const m = mergeQueue([r("2026-12-10", "codex", "m", 1, 1, 0)], [r("2026-12-10", "claude-code", "m", 2, 2, 0), r("2026-12-11", "codex", "m", 3, 3, 0), r("2026-12-10", "codex", "n", 4, 4, 0)]);
    expect(m).toHaveLength(4);
  });
  it("merges the hour counters with the larger value per hour and does not change its inputs", () => {
    const a = [r("2026-12-10", "codex", "m", 1, 1, 0, { "9": 5, "10": 1 })];
    const b = [r("2026-12-10", "codex", "m", 1, 1, 0, { "9": 2, "11": 7 })];
    const m = mergeQueue(a, b);
    expect(m[0].hours).toEqual({ "9": 5, "10": 1, "11": 7 });
    expect(a[0].hours).toEqual({ "9": 5, "10": 1 });
  });
});
