import { describe, expect, it } from "vitest";
import { costOf, priceOf, rowCost } from "../../shared/cost.js";
import type { DailyRow } from "./series";

const row = (model: string, input: number, output: number, cache = 0, date = "2026-12-10"): DailyRow => ({
  date, tool: "t", model, input_tokens: input, output_tokens: output, cache_tokens: cache,
});

describe("priceOf", () => {
  it("matches the spelling variants the tools use", () => {
    for (const m of ["claude-opus-5-5", "claude-opus-5.5", "claude-opus5.5", "opus-5.5", "claude-opus-5-5-high"]) {
      expect(priceOf(m)?.slice(0, 2), m).toEqual([4, 20]);
    }
    expect(priceOf("claude-opus-5")?.slice(0, 2)).toEqual([5, 25]);
    expect(priceOf("claude-opus-4.6")?.slice(0, 2)).toEqual([5, 25]);
    expect(priceOf("claude-haiku-4-5-20251001")?.slice(0, 2)).toEqual([1, 5]);
    expect(priceOf("gemini-4-hydrogen-tiered-high")?.slice(0, 2)).toEqual([1.5, 7.5]);
    expect(priceOf("grok-4.6")?.slice(0, 2)).toEqual([2, 6]);
  });

  it("does not guess: unknown names and look-alikes have no price", () => {
    for (const m of ["gpt-5.2-codex", "gpt-reserve", "MODEL_PLACEHOLDER_M318", "codex-unknown", "gpt-6.1-astra", "grok-4.7-build", "grok-4.7-build-fast"]) {
      expect(priceOf(m), m).toBeNull();
    }
  });

  it("switches the Gemini Flash promo price on 2027-01-01", () => {
    expect(priceOf("gemini-3.8-flash-high", "2026-12-31")?.[0]).toBe(0.75);
    expect(priceOf("gemini-3.8-flash-high", "2027-01-01")?.[0]).toBe(1.5);
  });
});

describe("costOf", () => {
  it("prices input, output and cache per million tokens", () => {
    // opus 5.5: 4 in, 20 out, cache 0.2 read / 5 write at a 3 % write share = 0.344 per million
    const c = rowCost(row("claude-opus-5-5", 1e6, 1e6, 1e6))!;
    expect(c).toBeCloseTo(4 + 20 + 0.344, 6);
  });

  it("matches the cost Grok Build logged for a grok-4.6-build turn ($0.11555)", () => {
    expect(rowCost(row("grok-4.6-build", 224742, 7554, 369792))!).toBeCloseTo(0.11555, 4);
  });

  it("matches the cost Grok Build logged for one real turn (5,350,820,000 ticks = $0.535082)", () => {
    // 501,850 input tokens of which 376,064 cached, 15,913 output; our counters keep input without the cache
    const c = rowCost(row("grok-4.6", 501850 - 376064, 15913, 376064))!;
    expect(c).toBeCloseTo(0.535082, 4);
  });

  it("leaves models without a price out of the total and reports them", () => {
    const c = costOf([row("claude-opus-5-5", 1e6, 0), row("mystery-model", 5e6, 5e6), row("claude-opus-5-5", 1e6, 0)]);
    expect(c.usd).toBeCloseTo(8, 6);
    expect(c.pricedTokens).toBe(2e6);
    expect(c.unpricedTokens).toBe(10e6);
    expect(c.lines.map((l) => [l.model, l.usd === null])).toEqual([["claude-opus-5-5", false], ["mystery-model", true]]);
  });
});
