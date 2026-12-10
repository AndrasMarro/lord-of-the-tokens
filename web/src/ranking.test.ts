import { describe, expect, it } from "vitest";
import type { LeaderboardEntry } from "./components/LeaderboardPage";
import { rankEntries, scoreOf } from "./ranking";

const row = (name: string, total: number, cache: number): LeaderboardEntry => ({
  user_id: name,
  username: name,
  avatar_url: null,
  input_tokens: 0,
  output_tokens: total,
  cache_tokens: cache,
  total_tokens: total,
  tools: [],
});

describe("rankEntries", () => {
  const server = [row("bob", 500, 0), row("ada", 100, 1000)];

  it("keeps the server order when cache is not counted", () => {
    expect(rankEntries(server, false)).toBe(server);
    expect(scoreOf(server[1], false)).toBe(100);
  });

  it("re-ranks by input + output + cache when asked", () => {
    expect(rankEntries(server, true).map((e) => e.username)).toEqual(["ada", "bob"]);
    expect(scoreOf(server[1], true)).toBe(1100);
  });
});
