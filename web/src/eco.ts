import type { DailyRow } from "./series";

/**
 * Rough electricity, water and CO2 estimate for token usage. This is a thought experiment, not a measurement:
 * providers publish no per-model numbers, so every constant below is an assumption anchored on two public figures.
 *  - Google: 0.24 Wh for the median Gemini text prompt, incl. host machines, idle capacity and cooling (Aug 2025).
 *  - Epoch AI: about 0.3 Wh for a typical ChatGPT answer of ~500 output tokens (Feb 2025).
 * Both give roughly 600 Wh per million output tokens for a mid-size model. Reading input is cheaper than writing output,
 * and a cached prefix is cheaper still. Expect an error of a factor 3 or more in either direction.
 */
export type EcoTier = "small" | "medium" | "large";

/** Watt-hours per million tokens. */
export const WH_PER_MTOK: Record<EcoTier, { input: number; output: number; cache: number }> = {
  small: { input: 40, output: 150, cache: 4 },
  medium: { input: 150, output: 600, cache: 15 },
  large: { input: 380, output: 1500, cache: 38 },
};

/** Roughly the world average power mix. Google's own, mostly clean market-based figure is about a third of this. */
export const CO2_G_PER_KWH = 400;
/** Google's published water-per-energy ratio (0.26 mL per 0.24 Wh): cooling on site only, not the water of power plants. */
export const WATER_ML_PER_WH = 1.1;

// Everyday comparisons, rounded on purpose.
export const PHONE_CHARGE_WH = 15;
export const LED_LAMP_W = 10;
export const CAR_G_CO2_PER_KM = 120;
export const SHOWER_L = 60;
export const GLASS_ML = 250;

const RULES: Array<[RegExp, EcoTier]> = [
  [/haiku|(^|[-_/.])mini|nano|flash|lite|fast|(^|[-_/])sonar($|[^-a-z])/, "small"],
  [/gemini.*pro/, "medium"],
  [/opus|ultra|heavy|deep-research|reasoning|(^|[-_/])o[134]($|[^0-9a-z])|gpt-[\d.]+-pro|sonar-pro/, "large"],
];

/** Size class guessed from the model name; anything unknown counts as medium. */
export function ecoTier(model: string): EcoTier {
  const m = model.toLowerCase();
  for (const [re, tier] of RULES) if (re.test(m)) return tier;
  return "medium";
}

export type EcoLine = { tool: string; model: string; tier: EcoTier; wh: number };
export type Eco = { wh: number; waterMl: number; co2g: number; lines: EcoLine[] };

export function ecoOf(rows: DailyRow[]): Eco {
  const byModel = new Map<string, EcoLine>();
  for (const r of rows) {
    const tier = ecoTier(r.model);
    const k = WH_PER_MTOK[tier];
    const wh = (r.input_tokens * k.input + r.output_tokens * k.output + r.cache_tokens * k.cache) / 1e6;
    const key = `${r.tool}\0${r.model}`;
    const line = byModel.get(key) ?? { tool: r.tool, model: r.model, tier, wh: 0 };
    line.wh += wh;
    byModel.set(key, line);
  }
  const lines = [...byModel.values()].sort((a, b) => b.wh - a.wh);
  const wh = lines.reduce((n, l) => n + l.wh, 0);
  return { wh, waterMl: wh * WATER_ML_PER_WH, co2g: (wh / 1000) * CO2_G_PER_KWH, lines };
}

/** One number with a fitting unit: 850 Wh, 12.4 kWh, 3 mL, 1.2 L, 640 g, 4.8 kg. */
export function ecoNumber(n: number, lang: "de" | "en", digits = 1): string {
  return n.toLocaleString(lang === "de" ? "de-CH" : "en-GB", { maximumFractionDigits: digits });
}
export const formatWh = (wh: number, lang: "de" | "en") => (wh >= 1000 ? `${ecoNumber(wh / 1000, lang)} kWh` : `${ecoNumber(wh, lang, 0)} Wh`);

export function ecoFigures(e: Eco, lang: "de" | "en") {
  return {
    energy: formatWh(e.wh, lang),
    water: e.waterMl >= 1000 ? `${ecoNumber(e.waterMl / 1000, lang)} L` : `${ecoNumber(e.waterMl, lang, 0)} mL`,
    co2: e.co2g >= 1000 ? `${ecoNumber(e.co2g / 1000, lang)} kg` : `${ecoNumber(e.co2g, lang, 0)} g`,
  };
}

export function ecoEquivalents(e: Eco) {
  return {
    phoneCharges: e.wh / PHONE_CHARGE_WH,
    ledHours: e.wh / LED_LAMP_W,
    carKm: e.co2g / CAR_G_CO2_PER_KM,
    showers: e.waterMl / 1000 / SHOWER_L,
    glasses: e.waterMl / GLASS_ML,
  };
}
