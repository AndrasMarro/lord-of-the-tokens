import { describe, expect, it } from "vitest";
import { equippedTitle, parseLords } from "./lords";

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
});
