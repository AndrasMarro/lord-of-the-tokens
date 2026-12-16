import type { DailyRow } from "./series";
import type { SubscriptionId } from "./subscriptions";

/** One AI tool in the account view: what the loaded rows say about it (score = input + output, no cache). */
export type ToolSummary = { tool: string; tokens: number; days: number; last: string | null; blocked: boolean };

/**
 * The tools with usage in `rows`, biggest first, plus tools the owner stopped (so they can be allowed again even
 * when no numbers are left for them).
 */
export function toolSummaries(rows: readonly DailyRow[], blocked: readonly string[] = []): ToolSummary[] {
  const by = new Map<string, { tokens: number; days: Set<string>; last: string | null }>();
  for (const r of rows) {
    const e = by.get(r.tool) ?? { tokens: 0, days: new Set<string>(), last: null };
    const tokens = r.input_tokens + r.output_tokens;
    e.tokens += tokens;
    if (tokens > 0 || r.cache_tokens > 0) {
      e.days.add(r.date);
      if (e.last === null || r.date > e.last) e.last = r.date;
    }
    by.set(r.tool, e);
  }
  for (const t of blocked) if (!by.has(t)) by.set(t, { tokens: 0, days: new Set(), last: null });
  return [...by.entries()]
    .map(([tool, e]) => ({ tool, tokens: e.tokens, days: e.days.size, last: e.last, blocked: blocked.includes(tool) }))
    .sort((a, b) => b.tokens - a.tokens || a.tool.localeCompare(b.tool));
}

/**
 * The subscription a Codex `plan_type` stands for, or null where there is no matching badge (team, business, ...).
 * It is only a suggestion: badges are public, so they are never set without the owner's click.
 */
export function detectedSubscription(planType: string | null | undefined): { id: SubscriptionId; source: string } | null {
  const id = { free: "free", plus: "chatgpt-plus", pro: "chatgpt-pro" }[(planType ?? "").toLowerCase() as "free" | "plus" | "pro"];
  return id ? { id: id as SubscriptionId, source: "Codex" } : null;
}
