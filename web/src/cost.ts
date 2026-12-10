import type { DailyRow } from "./series";

/**
 * Estimated cost of token usage at public API list prices, in US dollars. Nothing here is stored or read from the
 * providers: the numbers come from the counters we already have (input, output, cache per day, tool and model).
 *
 * It is the value of your usage at API prices, not your bill. A flat subscription (Claude Max, ChatGPT Plus, ...) costs
 * the same however much you use, and the logs of no tool report credits. Checked on 2026-12-10 against the
 * pricing pages of Anthropic, OpenAI, Google, xAI and Perplexity, and against the cost Claude Code and Grok Build write
 * into their own logs (see cost.test.ts for the Grok check).
 *
 * Prices change. A model without a rule below is listed as "no price" and left out of the total, never guessed.
 * Known gaps: prompts above the long-context threshold cost more (Gemini 3.1 Pro above 200k, GPT above 272k), fast
 * modes, batch discounts, and per-request fees (Perplexity).
 */
/** USD per million tokens: input, output, cache read, cache write. */
export type Price = [number, number, number, number];

/** Anthropic charges 1.25x the input price to write the cache. */
const A = (i: number, o: number, read: number): Price => [i, o, read, i * 1.25];
/** The others have no separate cache write fee. */
const P = (i: number, o: number, read: number): Price => [i, o, read, read];

/**
 * Our counters merge cache reads and writes. In Claude Code logs writes are 1.5 to 5 % of them. 3 % fits the cost
 * Claude Code logged for 15 sessions of one person within +1 % overall (Opus +7 %, Sonnet -14 %; Haiku is cheap enough not to matter).
 */
export const CACHE_WRITE_SHARE = 0.03;

type Rule = { re: RegExp; price: Price; /** A later price, valid from this ISO date on. */ then?: [string, Price] };

// First match wins, so specific names come before general ones. Names are matched after normalising (see `norm`).
export const PRICES: Rule[] = [
  // Anthropic: https://platform.claude.com/docs/en/about-claude/pricing
  { re: /(fable|mythos)-?5-?2$/, price: A(8, 40, 0.2) },
  { re: /(fable|mythos)-?5(-?1)?$/, price: A(10, 50, 0.25) },
  { re: /opus-?5-?5$/, price: A(4, 20, 0.2) },
  { re: /opus-?(5|4-?[5-8])$/, price: A(5, 25, 0.5) },
  { re: /sonnet-?5(-?5)?$/, price: A(2, 10, 0.1) },
  { re: /sonnet-?4(-?[56])?$/, price: A(3, 15, 0.3) },
  { re: /haiku-?5-?5$/, price: A(0.1, 0.5, 0.005) },
  { re: /haiku-?4(-?5)?$/, price: A(1, 5, 0.1) },
  // OpenAI: https://developers.openai.com/api/docs/pricing (short context)
  { re: /^gpt-6-2-astra$/, price: P(8, 40, 0.4) },
  { re: /^gpt-6-astra$/, price: P(10, 50, 1) },
  { re: /^gpt-6-[12]-sol$/, price: P(2, 10, 0.1) },
  { re: /^gpt-6-sol$/, price: P(2, 10, 0.2) },
  { re: /^gpt-6-1-terra$/, price: P(1, 5, 0.05) },
  { re: /^gpt-6-luna$/, price: P(0.1, 0.5, 0.01) },
  { re: /^gpt-5-6-sol$/, price: P(5, 30, 0.5) },
  { re: /^gpt-5-6-terra$/, price: P(2, 12, 0.2) },
  { re: /^gpt-5-6-luna$/, price: P(0.2, 1.2, 0.02) },
  { re: /^gpt-5-5$/, price: P(5, 30, 0.5) },
  { re: /^gpt-5-4$/, price: P(2.5, 15, 0.25) },
  { re: /^gpt-5-4-mini$/, price: P(0.75, 4.5, 0.075) },
  { re: /^gpt-5-4-nano$/, price: P(0.2, 1.25, 0.02) },
  { re: /^gpt-5-3-codex$/, price: P(1.75, 14, 0.175) },
  { re: /^gpt-5-2$/, price: P(1.75, 14, 0.175) },
  { re: /^gpt-5(-1|-codex)?$/, price: P(1.25, 10, 0.125) },
  { re: /^gpt-5-mini$/, price: P(0.25, 2, 0.025) },
  { re: /^gpt-4o$/, price: P(2.5, 10, 1.25) },
  // Google: https://ai.google.dev/gemini-api/docs/pricing (up to 200k prompt tokens)
  { re: /^gemini-4-(carbon|argon)$/, price: P(4, 20, 0.2) },
  { re: /^gemini-4-neon$/, price: P(3, 15, 0.15) },
  { re: /^gemini-4-hydrogen$/, price: P(1.5, 7.5, 0.075) },
  { re: /^gemini-3-[68]-flash$/, price: P(0.75, 3.75, 0.075), then: ["2027-01-01", P(1.5, 7.5, 0.15)] },
  { re: /^gemini-3(-1)?-pro(-preview)?$/, price: P(2, 12, 0.2) },
  { re: /^gemini-3-flash-preview$/, price: P(0.5, 3, 0.05) },
  { re: /^gemini-3-5-flash-lite$/, price: P(0.3, 2.5, 0.03) },
  { re: /^gemini-3-1-flash-lite$/, price: P(0.25, 1.5, 0.025) },
  { re: /^gemini-2-5-flash-lite$/, price: P(0.1, 0.4, 0.01) },
  // xAI: https://docs.x.ai/docs/pricing
  { re: /^grok-4-[67]$/, price: P(2, 6, 0.5) },
  // Grok Build bills 0.17x of that. No public price: derived from the cost Grok Build logs (4 turns, exact fit).
  { re: /^grok-4-6-build$/, price: P(0.34, 1.02, 0.085) },
  // Perplexity: https://docs.perplexity.ai/getting-started/pricing (token part only, requests cost extra)
  { re: /^sonar$/, price: P(1, 1, 1) },
  { re: /^sonar-pro$/, price: P(3, 15, 3) },
  { re: /^sonar-reasoning-pro$/, price: P(2, 8, 2) },
];

/** "Claude-Opus-4.6", "gemini-4-hydrogen-high", "claude-haiku-4-5-20251001" -> a name the rules can match. */
const norm = (m: string) =>
  m
    .toLowerCase()
    .replace(/[._\s]+/g, "-")
    .replace(/-\d{8}$/, "")
    .replace(/-(thinking|(tiered-)?(minimal|low|medium|high|xhigh))$/, "");

export function priceOf(model: string, date = ""): Price | null {
  const n = norm(model);
  const rule = PRICES.find((r) => r.re.test(n));
  if (!rule) return null;
  return rule.then && date >= rule.then[0] ? rule.then[1] : rule.price;
}

export function rowCost(r: DailyRow): number | null {
  const p = priceOf(r.model, r.date);
  if (!p) return null;
  const cache = p[2] * (1 - CACHE_WRITE_SHARE) + p[3] * CACHE_WRITE_SHARE;
  return (r.input_tokens * p[0] + r.output_tokens * p[1] + r.cache_tokens * cache) / 1e6;
}

export type CostLine = { tool: string; model: string; tokens: number; usd: number | null };

export type Cost = {
  usd: number;
  /** All tokens (input, output, cache) of models with and without a price. */
  pricedTokens: number;
  unpricedTokens: number;
  /** Priced models by cost, then the ones without a price by size. */
  lines: CostLine[];
};

export function costOf(rows: DailyRow[]): Cost {
  const by = new Map<string, CostLine>();
  for (const r of rows) {
    const key = `${r.tool}|${r.model}`;
    const line = by.get(key) ?? { tool: r.tool, model: r.model, tokens: 0, usd: null };
    line.tokens += r.input_tokens + r.output_tokens + r.cache_tokens;
    const c = rowCost(r);
    if (c !== null) line.usd = (line.usd ?? 0) + c;
    by.set(key, line);
  }
  const lines = [...by.values()].sort((a, b) => (b.usd ?? -1) - (a.usd ?? -1) || b.tokens - a.tokens);
  const priced = lines.filter((l) => l.usd !== null);
  return {
    usd: priced.reduce((s, l) => s + (l.usd ?? 0), 0),
    pricedTokens: priced.reduce((s, l) => s + l.tokens, 0),
    unpricedTokens: lines.filter((l) => l.usd === null).reduce((s, l) => s + l.tokens, 0),
    lines,
  };
}

/** "$812", "$12.40", "$0.03". */
export function formatUsd(usd: number, locale: string): string {
  const digits = usd >= 100 ? 0 : usd >= 1 ? 2 : usd > 0 ? 3 : 0;
  return `$${usd.toLocaleString(locale, { minimumFractionDigits: 0, maximumFractionDigits: digits })}`;
}
