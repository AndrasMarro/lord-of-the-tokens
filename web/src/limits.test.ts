import { describe, expect, it } from "vitest";
import { UsageAggregator } from "./parseLogs";
import { clearLimits, codexWindows, formatSpan, readLimits, writeLimits } from "./limits";

const mem = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
};

describe("codex limit windows", () => {
  it("take resets_at, or resets_in_seconds from the event time, and skip incomplete windows", () => {
    const w = codexWindows({ primary: { used_percent: 4, window_minutes: 300, resets_in_seconds: 600 }, secondary: { used_percent: 9, window_minutes: 10080, resets_at: 500 } }, 1_000_000);
    expect(w.map((x) => [x.minutes, x.usedPct, x.resetsAt])).toEqual([[300, 4, 1600], [10080, 9, 500]]);
    expect(codexWindows({ primary: { used_percent: 4 }, secondary: null }, 0)).toEqual([]);
    expect(codexWindows(null, 0)).toEqual([]);
  });

  it("are found by the parser on a token_count event, even when info is empty, and the newest event wins", () => {
    const agg = new UsageAggregator();
    const ev = (ts: string, used: number) =>
      JSON.stringify({ timestamp: ts, type: "event_msg", payload: { type: "token_count", info: null, rate_limits: { primary: { used_percent: used, window_minutes: 300, resets_at: 2_000_000_000 } } } });
    agg.addLine(ev("2026-12-02T10:00:00Z", 7), "a.jsonl", 0);
    agg.addLine(ev("2026-12-01T10:00:00Z", 1), "b.jsonl", 0);
    const got = agg.limits();
    expect(got?.windows[0].usedPct).toBe(7);
    expect(got?.updatedAt).toBe(Date.parse("2026-12-02T10:00:00Z"));
  });
});

describe("limit storage and wording", () => {
  it("round-trips, ignores broken data and clears", () => {
    const s = mem();
    expect(readLimits(s)).toBeNull();
    writeLimits({ windows: [], updatedAt: 5 }, s);
    expect(readLimits(s)).toEqual({ windows: [], updatedAt: 5 });
    s.setItem("lott_limits", "{nope");
    expect(readLimits(s)).toBeNull();
    clearLimits(s);
    expect(s.getItem("lott_limits")).toBeNull();
  });
  it("formats spans", () => {
    expect(formatSpan(2 * 3600 + 13 * 60)).toBe("2 h 13 min");
    expect(formatSpan(30)).toBe("1 min");
    expect(formatSpan(3 * 86400 + 2 * 3600)).toBe("3 d 2 h");
  });
});
