import { describe, expect, it } from "vitest";
import { equippedTitle, LORD_RANK, parseLords, titlesOf } from "./lords";

describe("lords", () => {
  const rows = [
    { title: "day", user_id: "a", username: "ada", total_tokens: "120", equipped: true },
    { title: "week", user_id: "a", username: "ada", total_tokens: 900, equipped: false },
    { title: "emperor", user_id: "b", username: "bob", total_tokens: 1, equipped: true },
    { title: "month", user_id: 7, total_tokens: 1, equipped: true },
  ];

  it("keeps known titles, converts numbers and drops malformed rows", () => {
    const lords = parseLords(rows);
    expect(lords.map((l) => l.title)).toEqual(["day", "week"]);
    expect(lords[0].total_tokens).toBe(120);
    expect(parseLords(null)).toEqual([]);
  });

  it("returns only the equipped title of that user", () => {
    const lords = parseLords(rows);
    expect(equippedTitle(lords, "a")).toBe("day");
    expect(equippedTitle(lords, "b")).toBeNull();
  });

  it("lists all titles a user holds, highest first", () => {
    const lords = parseLords([
      { title: "day", user_id: "a", total_tokens: 1, equipped: false },
      { title: "tokens", user_id: "a", total_tokens: 5, equipped: true },
      { title: "week", user_id: "b", total_tokens: 3, equipped: false },
      { title: "month", user_id: "a", total_tokens: 4, equipped: false },
    ]);
    expect(titlesOf(lords, "a").map((l) => l.title)).toEqual(["tokens", "month", "day"]);
    expect(titlesOf(lords, "nobody")).toEqual([]);
    expect(LORD_RANK[0]).toBe("tokens");
  });
});
