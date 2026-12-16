// GENERATED from web/src/cost.ts by cli/scripts/build-setup.js. Do not edit by hand.
// Run: cd cli && npm run build:setup

/** Anthropic charges 1.25x the input price to write the cache. */
const A = (i, o, read) => [i, o, read, i * 1.25];
/** The others have no separate cache write fee. */
const P = (i, o, read) => [i, o, read, read];

export const CACHE_WRITE_SHARE = 0.03;

export const PRICES = [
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

const norm = (m) => m
    .toLowerCase()
    .replace(/[._\s]+/g, "-")
    .replace(/-\d{8}$/, "")
    .replace(/-(thinking|(tiered-)?(minimal|low|medium|high|xhigh))$/, "");

export function priceOf(model, date = "") {
  const n = norm(model);
  const rule = PRICES.find((r) => r.re.test(n));
  if (!rule) return null;
  return rule.then && date >= rule.then[0] ? rule.then[1] : rule.price;
}

export function rowCost(r) {
  const p = priceOf(r.model, r.date);
  if (!p) return null;
  const cache = p[2] * (1 - CACHE_WRITE_SHARE) + p[3] * CACHE_WRITE_SHARE;
  return (r.input_tokens * p[0] + r.output_tokens * p[1] + r.cache_tokens * cache) / 1e6;
}

export function costOf(rows) {
  let usd = 0;
  let pricedTokens = 0;
  let unpricedTokens = 0;
  for (const r of rows) {
    const tokens = r.input_tokens + r.output_tokens + r.cache_tokens;
    const c = rowCost(r);
    if (c === null) {
      unpricedTokens += tokens;
    } else {
      usd += c;
      pricedTokens += tokens;
    }
  }
  return { usd, pricedTokens, unpricedTokens };
}

/** "$812", "$12.40", "$0.03". */
export function formatUsd(usd, locale = "de-DE") {
  const digits = usd >= 100 ? 0 : usd >= 1 ? 2 : usd > 0 ? 3 : 0;
  return `$${usd.toLocaleString(locale, { minimumFractionDigits: 0, maximumFractionDigits: digits })}`;
}
