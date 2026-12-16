import { TOOL_LABELS, toolLabel } from "../../shared/tools.js";
import { numberLocale, type Lang } from "./i18n";

export { TOOL_LABELS, toolLabel };

// [size, suffix, max decimals]
const COMPACT_UNITS: [number, string, number][] = [
  [1_000_000_000, "B", 2],
  [1_000_000, "M", 1],
  [1_000, "k", 1],
];

export function formatCompactTokens(value: number): string {
  for (const [size, suffix, decimals] of COMPACT_UNITS) {
    // Start the bigger unit where toFixed(1) of the smaller one would round up to "1000".
    if (value >= size - size / 20_000) {
      return `${Number((value / size).toFixed(decimals))}${suffix}`;
    }
  }
  return String(value);
}

export function formatExactTokens(value: number, lang: Lang = "de"): string {
  return value.toLocaleString(numberLocale(lang));
}

const NICE_STEPS = [1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];

/** Computes a clean round Y-axis ceiling divisible by 4 so every quartile tick is tidy. */
export function niceCeiling(rawMax: number): number {
  if (!Number.isFinite(rawMax) || rawMax <= 0) return 4;
  const rawStep = rawMax / 4;
  const mag = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const norm = rawStep / mag;
  const step = NICE_STEPS.find((candidate) => candidate >= norm - 1e-9) ?? 10;
  return Math.round(step * mag * 4);
}
