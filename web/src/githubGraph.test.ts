import { describe, expect, it, vi } from "vitest";
import {
  clearGitHubConnectionsCache,
  fetchGitHubConnections,
  getGitHubConnections,
  GitHubRateLimitError,
} from "./githubGraph";

// The id is derived from the lowercase login, so "User0" and "user0" are the same account.
const idOf = (login: string) => [...login.toLowerCase()].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
const users = (names: string[]) => names.map((login) => ({ login, id: idOf(login) }));
const respond = (body: unknown, status = 200) =>
  Promise.resolve(new Response(JSON.stringify(body), { status }));

describe("fetchGitHubConnections", () => {
  it("merges followers and following, lowercased, and follows pagination", async () => {
    const page1 = users(Array.from({ length: 100 }, (_, i) => `User${i}`));
    const fake = vi.fn((url: string) => {
      if (url.includes("/followers") && url.endsWith("&page=1")) return respond(page1);
      if (url.includes("/followers") && url.endsWith("&page=2")) return respond(users(["Alice"]));
      return respond(users(["BOB", "user0"]));
    }) as unknown as typeof fetch;
    const list = await fetchGitHubConnections("me", fake);
    const logins = new Set(list.map((c) => c.login));
    expect(logins.has("alice")).toBe(true);
    expect(logins.has("bob")).toBe(true);
    expect(logins.has("user99")).toBe(true);
    expect(list).toHaveLength(102); // 100 + alice + bob, user0 deduped by id
    expect(list.find((c) => c.login === "alice")).toEqual({ id: String(idOf("alice")), login: "alice" });
  });

  it("skips entries without a numeric id", async () => {
    const fake = (() => respond([{ login: "ghost" }, { login: "real", id: 7 }])) as unknown as typeof fetch;
    expect(await fetchGitHubConnections("me", fake)).toEqual([{ id: "7", login: "real" }]);
  });

  it("throws a rate-limit error on 403", async () => {
    const fake = (() => respond({ message: "rate limit" }, 403)) as unknown as typeof fetch;
    await expect(fetchGitHubConnections("me", fake)).rejects.toBeInstanceOf(GitHubRateLimitError);
  });

  it("throws on other http errors", async () => {
    const fake = (() => respond({}, 500)) as unknown as typeof fetch;
    await expect(fetchGitHubConnections("me", fake)).rejects.toThrow("GitHub 500");
  });
});

describe("getGitHubConnections", () => {
  it("ignores an old cache entry that has only logins", async () => {
    const store = new Map<string, string>([["lott_gh_connections_me", JSON.stringify({ t: 1_000, logins: ["x"] })]]);
    const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) };
    const fake = vi.fn(() => respond(users(["y"]))) as unknown as typeof fetch;
    const out = await getGitHubConnections("me", storage, fake, 2_000);
    expect(out.map((c) => c.login)).toEqual(["y"]);
  });

  it("serves from cache within 30 minutes and refetches after", async () => {
    const store = new Map<string, string>();
    const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) };
    const fake = vi.fn(() => respond(users(["x"]))) as unknown as typeof fetch;
    await getGitHubConnections("Me", storage, fake, 1_000);
    const calls = (fake as unknown as ReturnType<typeof vi.fn>).mock.calls.length;
    await getGitHubConnections("Me", storage, fake, 1_000 + 60_000);
    expect((fake as unknown as ReturnType<typeof vi.fn>).mock.calls.length).toBe(calls);
    await getGitHubConnections("Me", storage, fake, 1_000 + 31 * 60_000);
    expect((fake as unknown as ReturnType<typeof vi.fn>).mock.calls.length).toBe(calls * 2);
  });
});

describe("clearGitHubConnectionsCache", () => {
  it("removes only the contacts caches, keeps language and theme", () => {
    const store = new Map<string, string>([
      ["lott_gh_connections_alice", "{}"],
      ["lott_gh_connections_bob", "{}"],
      ["lott_lang", "de"],
    ]);
    const storage = {
      get length() { return store.size; },
      key: (i: number) => [...store.keys()][i] ?? null,
      removeItem: (k: string) => void store.delete(k),
    };
    clearGitHubConnectionsCache(storage);
    expect([...store.keys()]).toEqual(["lott_lang"]);
  });
});
