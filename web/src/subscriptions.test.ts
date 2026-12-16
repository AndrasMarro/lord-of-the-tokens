import { describe, expect, it } from "vitest";
import { MAX_SUBSCRIPTIONS, SUBSCRIPTIONS, normalizeSubscriptions, subscriptionLabel, subscriptionMeta, toggleSubscription } from "./subscriptions";

describe("subscriptions", () => {
  it("normalizes unknown, duplicate, and over-limit entries cleanly in canonical order", () => {
    expect(normalizeSubscriptions(["chatgpt-pro", "claude-max-20x", "chatgpt-pro", "invalid"])).toEqual([
      "claude-max-20x",
      "chatgpt-pro",
    ]);
    expect(normalizeSubscriptions(null)).toEqual([]);
    const tooMany = SUBSCRIPTIONS.map((s) => s.id);
    expect(normalizeSubscriptions(tooMany)).toHaveLength(MAX_SUBSCRIPTIONS);
  });

  it("toggles subscriptions on/off and respects MAX_SUBSCRIPTIONS", () => {
    const a = toggleSubscription([], "claude-max-5x");
    expect(a).toEqual(["claude-max-5x"]);
    expect(toggleSubscription(a, "claude-max-5x")).toEqual([]);

    const full = SUBSCRIPTIONS.slice(0, MAX_SUBSCRIPTIONS).map((s) => s.id);
    expect(toggleSubscription(full, "free")).toEqual(full);
  });

  it("returns labels and brand metadata for known slugs", () => {
    expect(subscriptionLabel("claude-max-20x")).toBe("Claude Max 20×");
    expect(subscriptionMeta("chatgpt-plus")?.brand).toBe("openai");
    expect(subscriptionMeta("unknown")).toBeNull();
    expect(subscriptionLabel("unknown")).toBe("unknown");
  });
});
