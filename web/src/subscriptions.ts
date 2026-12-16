import type { BrandId } from "./brands";

/**
 * Voluntary, self-declared subscription plans shown on the leaderboard and profile view.
 * Must stay in lockstep with the CHECK constraint in supabase/migrations/0021_subscriptions.sql.
 */
export const SUBSCRIPTIONS = [
  { id: "claude-pro", label: "Claude Pro", brand: "anthropic" },
  { id: "claude-max-5x", label: "Claude Max 5×", brand: "anthropic" },
  { id: "claude-max-20x", label: "Claude Max 20×", brand: "anthropic" },
  { id: "chatgpt-plus", label: "ChatGPT Plus", brand: "openai" },
  { id: "chatgpt-pro", label: "ChatGPT Pro", brand: "openai" },
  { id: "gemini-pro", label: "Gemini AI Pro", brand: "google" },
  { id: "gemini-ultra", label: "Gemini AI Ultra", brand: "google" },
  { id: "grok", label: "Grok", brand: "xai" },
  { id: "api", label: "API", brand: null },
  { id: "free", label: "Free", brand: null },
] as const satisfies readonly { id: string; label: string; brand: BrandId | null }[];

export type SubscriptionId = (typeof SUBSCRIPTIONS)[number]["id"];
export const MAX_SUBSCRIPTIONS = 6;

const BY_ID = new Map<string, (typeof SUBSCRIPTIONS)[number]>(SUBSCRIPTIONS.map((s) => [s.id, s]));

/** Filters to valid, unique subscription slugs in canonical order, capped at MAX_SUBSCRIPTIONS. */
export function normalizeSubscriptions(raw: unknown): SubscriptionId[] {
  if (!Array.isArray(raw)) return [];
  const picked = new Set<SubscriptionId>();
  for (const item of raw) {
    if (typeof item === "string" && BY_ID.has(item)) picked.add(item as SubscriptionId);
    if (picked.size >= MAX_SUBSCRIPTIONS) break;
  }
  return SUBSCRIPTIONS.filter((s) => picked.has(s.id)).map((s) => s.id);
}

/** Toggles one subscription in a list, respecting MAX_SUBSCRIPTIONS. */
export function toggleSubscription(current: readonly SubscriptionId[], id: SubscriptionId): SubscriptionId[] {
  if (current.includes(id)) return current.filter((x) => x !== id);
  if (current.length >= MAX_SUBSCRIPTIONS) return [...current];
  return normalizeSubscriptions([...current, id]);
}

export function subscriptionMeta(id: string): (typeof SUBSCRIPTIONS)[number] | null {
  return BY_ID.get(id) ?? null;
}

export function subscriptionLabel(id: string): string {
  return BY_ID.get(id)?.label ?? id;
}
