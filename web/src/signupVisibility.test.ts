import { beforeEach, describe, expect, it } from "vitest";
import { clearPendingVisibility, isNewAccount, readPendingVisibility, readSignupChoice, saveSignupChoice, setPendingVisibility } from "./signupVisibility";

const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  (globalThis as { localStorage?: unknown }).localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  };
});

describe("signup visibility", () => {
  it("defaults to the database default and remembers a choice; garbage is ignored", () => {
    expect(readSignupChoice()).toBe("public");
    saveSignupChoice("connections");
    expect(readSignupChoice()).toBe("connections");
    store.set("lott_signup_visibility", "everyone");
    expect(readSignupChoice()).toBe("public");
  });
  it("carries a pending choice over the sign-in and clears it", () => {
    expect(readPendingVisibility()).toBeNull();
    setPendingVisibility("private");
    expect(readPendingVisibility()).toBe("private");
    clearPendingVisibility();
    expect(readPendingVisibility()).toBeNull();
  });
  it("only an account created in the last 15 minutes is new", () => {
    const now = Date.parse("2026-12-16T12:00:00Z");
    expect(isNewAccount("2026-12-16T11:50:00Z", now)).toBe(true);
    expect(isNewAccount("2026-12-16T11:30:00Z", now)).toBe(false);
    expect(isNewAccount("2026-12-16T12:05:00Z", now)).toBe(false);
    expect(isNewAccount(undefined, now)).toBe(false);
    expect(isNewAccount("garbage", now)).toBe(false);
  });
});
