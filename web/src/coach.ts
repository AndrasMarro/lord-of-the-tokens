import { costOf, priceOf, rowCost } from "./cost";
import { ecoOf } from "./eco";
import { canonModel, type DailyRow } from "./series";

/**
 * Coach: reads hints out of the counters we already have (per day, tool, model: input, output, cache). Nothing new is
 * stored and no prompt is ever seen. Every rule has a threshold below, so it can be checked and changed in one place.
 *
 * What the counters cannot tell: cache reads and writes are one number (see CACHE_WRITE_SHARE in cost.ts), and there are
 * no session lengths. So there is no rule about cache rewrites or long sessions, only the general tips.
 */

/** A model counts as "top price" from this output price (USD per million tokens). Checked against cost.ts on 2026-12-13. */
export const TOP_OUTPUT_USD = 20;
/** The mid-price model the what-if moves usage to. Must have a price rule in cost.ts. */
export const MID_MODEL = "claude-sonnet-5-5";
/** Share of the top-price tokens the what-if moves. A round example, not a promise. */
export const MOVED_SHARE = 1 / 3;
/** Below this the data is too thin for a hint: days with usage and value at API prices (USD) in the window. */
export const MIN_DAYS = 3;
export const MIN_USD = 5;
/** From this share of the value on top-price models the mix is called out. */
export const TOP_SHARE_CALL = 0.6;

const ANTHROPIC = /claude|opus|sonnet|haiku|fable|mythos/;
const isTop = (r: DailyRow) => (priceOf(r.model, r.date)?.[1] ?? 0) >= TOP_OUTPUT_USD;
const isAnthropic = (r: DailyRow) => ANTHROPIC.test(canonModel(r.model));

export type Coach = {
  /** Days with any usage in the rows. */
  days: number;
  /** Value at API list prices (models with a price only). */
  usd: number;
  /** Enough data (MIN_DAYS and MIN_USD) for hints. */
  enough: boolean;
  /** Share of the value that comes from top-price models, and the biggest of them. */
  mix: { topShare: number; topModel: string | null } | null;
  /** What it would save if a third of the top-price Anthropic tokens had run on MID_MODEL. */
  whatIf: { usd: number; wh: number; co2g: number } | null;
};

export function topShareOf(rows: DailyRow[]): { share: number; model: string | null } | null {
  let total = 0;
  let top = 0;
  const byModel = new Map<string, number>();
  for (const r of rows) {
    const c = rowCost(r);
    if (c === null) continue;
    total += c;
    if (isTop(r)) {
      top += c;
      byModel.set(r.model, (byModel.get(r.model) ?? 0) + c);
    }
  }
  if (total <= 0) return null;
  const model = [...byModel.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  return { share: top / total, model };
}

/** The same rows, with MOVED_SHARE of the top-price Anthropic tokens booked on MID_MODEL instead. */
export function movedRows(rows: DailyRow[]): DailyRow[] {
  const out: DailyRow[] = [];
  for (const r of rows) {
    if (!(isTop(r) && isAnthropic(r))) {
      out.push(r);
      continue;
    }
    const keep = 1 - MOVED_SHARE;
    out.push({ ...r, input_tokens: r.input_tokens * keep, output_tokens: r.output_tokens * keep, cache_tokens: r.cache_tokens * keep });
    out.push({
      ...r,
      model: MID_MODEL,
      input_tokens: r.input_tokens * MOVED_SHARE,
      output_tokens: r.output_tokens * MOVED_SHARE,
      cache_tokens: r.cache_tokens * MOVED_SHARE,
    });
  }
  return out;
}

export function coachOf(rows: DailyRow[]): Coach {
  const days = new Set(rows.filter((r) => r.input_tokens + r.output_tokens + r.cache_tokens > 0).map((r) => r.date)).size;
  const usd = costOf(rows).usd;
  const enough = days >= MIN_DAYS && usd >= MIN_USD;
  if (!enough) return { days, usd, enough, mix: null, whatIf: null };

  const top = topShareOf(rows);
  const mix = top ? { topShare: top.share, topModel: top.model } : null;

  const moved = movedRows(rows);
  const saved = usd - costOf(moved).usd;
  const e0 = ecoOf(rows);
  const e1 = ecoOf(moved);
  const whatIf = saved > 0 ? { usd: saved, wh: Math.max(0, e0.wh - e1.wh), co2g: Math.max(0, e0.co2g - e1.co2g) } : null;
  return { days, usd, enough, mix, whatIf };
}

/** The biggest day counts as an outlier from this many times the median day, with at least this many tokens (so tiny numbers never do). */
export const OUTLIER_FACTOR = 3;
export const OUTLIER_MIN_TOKENS = 100_000;
/** Days with usage needed before a "typical day" means anything. */
export const OUTLIER_MIN_DAYS = 5;

/**
 * The one day far above the rest, by the score (input + output). It says that the day stood out, not why: the counters
 * hold no sessions or prompts. Null without enough days or when no day stands out.
 */
export function outlierOf(rows: DailyRow[]): { date: string; tokens: number; factor: number } | null {
  const byDay = new Map<string, number>();
  for (const r of rows) byDay.set(r.date, (byDay.get(r.date) ?? 0) + r.input_tokens + r.output_tokens);
  const days = [...byDay.entries()].filter(([, n]) => n > 0);
  if (days.length < OUTLIER_MIN_DAYS) return null;
  const sorted = days.map(([, n]) => n).sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  const median = sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  const [date, tokens] = days.reduce((best, d) => (d[1] > best[1] ? d : best));
  return median > 0 && tokens >= OUTLIER_MIN_TOKENS && tokens / median >= OUTLIER_FACTOR ? { date, tokens, factor: tokens / median } : null;
}

/**
 * "Your next step", read roughly from how many different tools show usage in the rows (see spar-konzept.md, section 7):
 * one tool: skills and MCP are the next step; several tools: splitting work up. No score, no judgement.
 */
export function nextStepOf(rows: DailyRow[]): { tools: number; next: "skills" | "agents" } | null {
  const tools = new Set(rows.filter((r) => r.input_tokens + r.output_tokens > 0).map((r) => r.tool)).size;
  return tools === 0 ? null : { tools, next: tools === 1 ? "skills" : "agents" };
}

/** Europe/Zurich hours counted as night shift: [22:00, 06:00) -> hours 22, 23, 0..5. */
export const NIGHT_START_HOUR = 22;
export const NIGHT_END_HOUR = 6;
/** Call out night-shift usage from this share of hourly tokens, with at least NIGHT_MIN_TOKENS total. */
export const NIGHT_SHARE_CALL = 0.2;
export const NIGHT_MIN_TOKENS = 100_000;

export type NightHour = { hour: number; tokens: number };

/**
 * Share of scored tokens falling between 22:00 and 06:00 (Zurich time) from owner-only hourly counters.
 * Null when hourly data is below NIGHT_MIN_TOKENS or the night share is under NIGHT_SHARE_CALL.
 */
export function nightShiftOf(hours: readonly NightHour[]): { share: number; nightTokens: number; totalTokens: number } | null {
  let totalTokens = 0;
  let nightTokens = 0;
  for (const h of hours) {
    if (!Number.isInteger(h.hour) || h.hour < 0 || h.hour >= 24 || !Number.isFinite(h.tokens) || h.tokens <= 0) continue;
    totalTokens += h.tokens;
    if (h.hour >= NIGHT_START_HOUR || h.hour < NIGHT_END_HOUR) nightTokens += h.tokens;
  }
  if (totalTokens < NIGHT_MIN_TOKENS) return null;
  const share = nightTokens / totalTokens;
  if (share < NIGHT_SHARE_CALL) return null;
  return { share, nightTokens, totalTokens };
}

/** "Is my subscription worth it": value at API prices divided by the monthly price. Null without a price. */
export function subscriptionMultiple(usd: number, monthlyPrice: number): number | null {
  return monthlyPrice > 0 ? usd / monthlyPrice : null;
}

/**
 * The top-price share before and after a date, for the "I tried this tip" marker. Each side needs MIN_DAYS days with
 * a priced model, otherwise null. It shows what happened, not that the tip caused it.
 */
export function shareAround(rows: DailyRow[], since: string): { before: number; after: number } | null {
  const side = (rs: DailyRow[]) => {
    const priced = rs.filter((r) => rowCost(r) !== null && r.input_tokens + r.output_tokens + r.cache_tokens > 0);
    if (new Set(priced.map((r) => r.date)).size < MIN_DAYS) return null;
    return topShareOf(priced)?.share ?? null;
  };
  const before = side(rows.filter((r) => r.date < since));
  const after = side(rows.filter((r) => r.date >= since));
  return before === null || after === null ? null : { before, after };
}

/**
 * Tips shown in the Coach. The texts are in i18n.ts (coach.tips), the link is the source to read.
 * Existing entries checked 2026-12-15 against the Claude Code costs & Anthropic pricing pages.
 * `local` checked 2026-12-16 against Ollama GitHub docs (https://github.com/ollama/ollama);
 * `toolFirst` checked 2026-12-16 against MCP (https://modelcontextprotocol.io), Figma MCP
 * (https://github.com/figma/mcp-server-guide), Blender MCP (https://github.com/ahujasid/mcp-for-blender),
 * and Higgsfield MCP (https://www.higgsfieldmcp.com).
 */
export const TIPS = [
  { id: "model", impact: "high", link: "https://platform.claude.com/docs/en/about-claude/pricing", checked: "2026-12-15" },
  { id: "effort", impact: "mid", link: "https://code.claude.com/docs/en/costs", checked: "2026-12-15" },
  { id: "clear", impact: "high", link: "https://code.claude.com/docs/en/costs", checked: "2026-12-15" },
  { id: "claudemd", impact: "low", link: "https://code.claude.com/docs/en/costs", checked: "2026-12-15" },
  { id: "mcp", impact: "mid", link: "https://code.claude.com/docs/en/costs", checked: "2026-12-15" },
  { id: "plan", impact: "mid", link: "https://code.claude.com/docs/en/costs", checked: "2026-12-15" },
  { id: "script", impact: "low", link: "https://code.claude.com/docs/en/costs", checked: "2026-12-15" },
  { id: "batch", impact: "high", link: "https://platform.claude.com/docs/en/about-claude/pricing", checked: "2026-12-15" },
  { id: "measure", impact: "low", link: "https://code.claude.com/docs/en/costs", checked: "2026-12-15" },
  { id: "local", impact: "mid", link: "https://github.com/ollama/ollama", checked: "2026-12-16" },
  { id: "toolFirst", impact: "mid", link: "https://modelcontextprotocol.io", checked: "2026-12-16" },
] as const;
export type TipId = (typeof TIPS)[number]["id"];

const TRIED_KEY = "lott_coach_tried";

/** Which tips the user marked as tried, with the date. Only in this browser. */
export function readTried(): Partial<Record<TipId, string>> {
  try {
    const v = JSON.parse(localStorage.getItem(TRIED_KEY) ?? "{}");
    return v && typeof v === "object" ? v : {};
  } catch {
    return {};
  }
}

export function writeTried(tried: Partial<Record<TipId, string>>) {
  try {
    localStorage.setItem(TRIED_KEY, JSON.stringify(tried));
  } catch {
    /* private mode: the marker just does not stick */
  }
}
