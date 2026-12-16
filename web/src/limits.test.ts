import { describe, expect, it } from "vitest";
import { UsageAggregator } from "./parseLogs";
import { clearLimits, codexPlanType, codexWindows, formatSpan, readLimits, sessionLimitDelta, writeLimits } from "./limits";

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

  it("computes per-session 5h and weekly deltas (including mid-session resets) and extracts plan_type", () => {
    expect(codexPlanType({ plan_type: "Plus" })).toBe("plus");
    expect(codexPlanType(null)).toBeNull();

    const agg = new UsageAggregator();
    const ev = (ts: string, p: number, s: number, r1 = 2_000_000_000, r2 = 2_000_500_000) =>
      JSON.stringify({
        timestamp: ts,
        type: "event_msg",
        payload: {
          type: "token_count",
          info: null,
          rate_limits: {
            plan_type: "pro",
            primary: { used_percent: p, window_minutes: 300, resets_at: r1 },
            secondary: { used_percent: s, window_minutes: 10080, resets_at: r2 },
          },
        },
      });
    agg.addLine(ev("2026-12-15T10:00:00Z", 12, 5), "sessions/s1.jsonl", 0);
    agg.addLine(ev("2026-12-15T10:30:00Z", 28, 9), "sessions/s1.jsonl", 1);
    // Mid-session 5h reset
    agg.addLine(ev("2026-12-15T15:05:00Z", 6, 11, 2_000_018_000, 2_000_500_000), "sessions/s1.jsonl", 2);

    const got = agg.limits();
    expect(got?.planType).toBe("pro");
    expect(got?.sessions).toHaveLength(1);
    expect(got?.sessions?.[0].windows.map((w) => [w.minutes, w.usedPct])).toEqual([[300, 22], [10080, 6]]);

    expect(sessionLimitDelta([{ at: 1000, windows: [{ id: "primary", minutes: 300, usedPct: 30, resetsAt: 9999 }] }])).toBeNull();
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
