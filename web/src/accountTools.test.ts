import { describe, expect, it } from "vitest";
import { detectedSubscription, toolSummaries } from "./accountTools";
import type { DailyRow } from "./series";

const row = (tool: string, date: string, i: number, o: number, c = 0): DailyRow => ({ date, tool, model: "m", input_tokens: i, output_tokens: o, cache_tokens: c });

describe("toolSummaries", () => {
  it("sums input + output per tool (no cache), counts days and keeps the last day, biggest first", () => {
    const s = toolSummaries([row("codex", "2026-12-01", 10, 5, 900), row("codex", "2026-12-03", 1, 1), row("claude-code", "2026-12-02", 100, 50)]);
    expect(s.map((x) => x.tool)).toEqual(["claude-code", "codex"]);
    expect(s[1]).toEqual({ tool: "codex", tokens: 17, days: 2, last: "2026-12-03", blocked: false });
  });
  it("lists a stopped tool even without numbers, marked as blocked", () => {
    const s = toolSummaries([row("claude-code", "2026-12-02", 1, 1)], ["codex"]);
    expect(s.find((x) => x.tool === "codex")).toEqual({ tool: "codex", tokens: 0, days: 0, last: null, blocked: true });
    expect(s.find((x) => x.tool === "claude-code")?.blocked).toBe(false);
  });
  it("is empty without rows", () => expect(toolSummaries([])).toEqual([]));
});

describe("detectedSubscription", () => {
  it("maps Codex plan types to a badge and gives nothing for the rest", () => {
    expect(detectedSubscription("plus")).toEqual({ id: "chatgpt-plus", source: "Codex" });
    expect(detectedSubscription("PRO")?.id).toBe("chatgpt-pro");
    expect(detectedSubscription("free")?.id).toBe("free");
    expect(detectedSubscription("team")).toBeNull();
    expect(detectedSubscription(undefined)).toBeNull();
  });
});
