import { describe, expect, it } from "vitest";
import { ecoEquivalents, ecoOf, ecoTier, WH_PER_MTOK } from "./eco";

describe("ecoTier", () => {
  it("sorts known model names into small, medium and large", () => {
    const small = ["claude-haiku-5-5", "gpt-5-mini", "o3-mini", "gemini-2.5-flash-lite", "grok-code-fast-1", "sonar"];
    const medium = ["claude-sonnet-5-5", "gpt-5-codex", "gpt-4o", "gemini-3-pro", "grok-4.6", "grok-4.6-build", "something-new"];
    const large = ["claude-opus-5-5", "gpt-5-pro", "o3", "o1-preview", "sonar-pro", "sonar-reasoning-pro", "sonar-deep-research"];
    for (const m of small) expect(ecoTier(m), m).toBe("small");
    for (const m of medium) expect(ecoTier(m), m).toBe("medium");
    for (const m of large) expect(ecoTier(m), m).toBe("large");
  });
});

describe("ecoOf", () => {
  const row = (model: string, i: number, o: number, c: number) => ({ date: "2026-12-01", tool: "t", model, input_tokens: i, output_tokens: o, cache_tokens: c });

  it("prices input, output and cache by size class and derives water and CO2 from the energy", () => {
    const e = ecoOf([row("claude-opus-5-5", 1e6, 1e6, 1e6), row("claude-sonnet-5-5", 0, 1e6, 0), row("claude-sonnet-5-5", 0, 1e6, 0)]);
    const l = WH_PER_MTOK.large;
    expect(e.lines[0]).toMatchObject({ model: "claude-opus-5-5", tier: "large", wh: l.input + l.output + l.cache });
    expect(e.lines[1]).toMatchObject({ model: "claude-sonnet-5-5", wh: 2 * WH_PER_MTOK.medium.output }); // same model twice is one line
    expect(e.wh).toBeCloseTo(l.input + l.output + l.cache + 1200);
    expect(e.waterMl).toBeCloseTo(e.wh * 1.1);
    expect(e.co2g).toBeCloseTo((e.wh / 1000) * 400);
  });

  it("is all zero without usage", () => {
    expect(ecoOf([])).toEqual({ wh: 0, waterMl: 0, co2g: 0, lines: [] });
    expect(ecoEquivalents(ecoOf([])).phoneCharges).toBe(0);
  });

  it("turns energy into everyday units", () => {
    const eq = ecoEquivalents({ wh: 150, waterMl: 2500, co2g: 1200, lines: [] });
    expect(eq).toEqual({ phoneCharges: 10, ledHours: 15, carKm: 10, showers: 2.5 / 60, glasses: 10 });
  });
});
