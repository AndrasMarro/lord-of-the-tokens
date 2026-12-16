import { describe, expect, it } from "vitest";
import { readHashRoute, routeToHash } from "./App";
import { formatCompactTokens, formatExactTokens, niceCeiling, TOOL_LABELS, toolLabel } from "./format";

describe("hash routing helpers", () => {
  it("parses overview, leaderboard, and privacy hashes", () => {
    expect(readHashRoute("")).toBe("overview");
    expect(readHashRoute("#/")).toBe("overview");
    expect(readHashRoute("#/leaderboard")).toBe("leaderboard");
    expect(readHashRoute("#/leaderboard?preview=demo")).toBe("leaderboard");
    expect(readHashRoute("#/privacy")).toBe("privacy");
  });

  it("serializes every route with and without demo mode suffix", () => {
    expect(routeToHash("overview", false)).toBe("#/");
    expect(routeToHash("leaderboard", false)).toBe("#/leaderboard");
    expect(routeToHash("privacy", false)).toBe("#/privacy");
    expect(routeToHash("imprint", false)).toBe("#/imprint");
    expect(routeToHash("leaderboard", true)).toBe("#/leaderboard?preview=demo");
    expect(routeToHash("privacy", true)).toBe("#/privacy?preview=demo");
  });
});

describe("format helpers", () => {
  it("formats compact and exact token counts and tool labels", () => {
    expect(formatCompactTokens(999)).toBe("999");
    expect(formatCompactTokens(1_500)).toBe("1.5k");
    expect(formatCompactTokens(2_300_000)).toBe("2.3M");
    expect(formatExactTokens(12345, "en")).toBe("12,345");
    expect(niceCeiling(100)).toBe(100);
    expect(TOOL_LABELS["claude-code"]).toBe("Claude Code");
    expect(toolLabel("unknown-tool")).toBe("unknown-tool");
  });
});
