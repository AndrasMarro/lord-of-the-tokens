import { describe, expect, it } from "vitest";
import type { LeaderboardEntry } from "./components/LeaderboardPage";
import { filterByContacts, rankEntries, scoreOf } from "./ranking";

const row = (name: string, total: number, cache: number, github_id?: string | null): LeaderboardEntry => ({
  user_id: name,
  github_id,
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

describe("filterByContacts", () => {
  it("matches contacts by immutable github_id even after a GitHub rename, and rejects recycled logins", () => {
    const entries = [
      row("me", 10, 0, "1"),
      row("old-handle", 20, 0, "200"), // renamed on GitHub to "new-handle", same github_id 200
      row("recycled-name", 30, 0, "999"), // different github_id, same login as a contact
      row("legacy-no-id", 40, 0, null), // pre-0021 row without github_id falls back to login
    ];
    const contacts = [
      { id: "200", login: "new-handle" },
      { id: "300", login: "recycled-name" },
      { id: "400", login: "legacy-no-id" },
    ];

    const kept = filterByContacts(entries, "me", contacts);
    expect(kept.map((e) => e.user_id)).toEqual(["me", "old-handle", "legacy-no-id"]);
  });
});
