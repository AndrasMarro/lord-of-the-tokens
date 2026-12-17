/**
 * Voluntary, self-declared subscription plans shown on the leaderboard and profile view.
 * Must stay in lockstep with the CHECK constraint in supabase/migrations/0021_subscriptions.sql.
 */
export const SUBSCRIPTIONS = [
  { id: "claude-pro", label: "Claude Pro" },
  { id: "claude-max-5x", label: "Claude Max 5×" },
  { id: "claude-max-20x", label: "Claude Max 20×" },
  { id: "chatgpt-plus", label: "ChatGPT Plus" },
  { id: "chatgpt-pro", label: "ChatGPT Pro" },
  { id: "gemini-pro", label: "Gemini AI Pro" },
  { id: "gemini-ultra", label: "Gemini AI Ultra" },
  { id: "grok", label: "Grok" },
  { id: "api", label: "API" },
  { id: "free", label: "Free" },
] as const satisfies readonly { id: string; label: string }[];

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

export function subscriptionLabel(id: string): string {
  return BY_ID.get(id)?.label ?? id;
}
