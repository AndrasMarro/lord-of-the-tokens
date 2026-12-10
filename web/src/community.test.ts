import { describe, expect, it } from "vitest";
import { parseCommunity } from "./community";

describe("parseCommunity", () => {
  it("splits tools and models, converts numbers and sorts by size", () => {
    const c = parseCommunity([
      { kind: "model", tool: "codex", model: "gpt-5-codex", total_tokens: "50", users: 1 },
      { kind: "tool", tool: "codex", model: null, total_tokens: "50", users: 1 },
      { kind: "tool", tool: "claude-code", model: null, total_tokens: 900, users: "3" },
      { kind: "model", tool: "claude-code", model: "claude-opus-5-5", total_tokens: 700, users: 3 },
    ]);
    expect(c.tools.map((x) => [x.tool, x.tokens, x.users])).toEqual([["claude-code", 900, 3], ["codex", 50, 1]]);
    expect(c.models.map((x) => x.model)).toEqual(["claude-opus-5-5", "gpt-5-codex"]);
  });

  it("drops malformed, empty and unknown rows and survives non-arrays", () => {
    const c = parseCommunity([null, 7, { kind: "tool", tool: 1, total_tokens: 5, users: 1 }, { kind: "tool", tool: "x", total_tokens: 0, users: 1 }, { kind: "model", tool: "x", total_tokens: 5, users: 1 }, { kind: "other", tool: "x", total_tokens: 5, users: 1 }]);
    expect(c).toEqual({ tools: [], models: [] });
    expect(parseCommunity(null)).toEqual({ tools: [], models: [] });
  });
});
