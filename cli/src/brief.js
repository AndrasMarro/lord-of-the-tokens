import { formatUsd } from "../../shared/cost.js";
import { statusLine } from "./limits.js";

/** 38.463 → "38 Tsd.", 1.234.567 → "1,2 Mio.": short enough for a status line. */
export function compact(n) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(".", ",")} Mio.`;
  if (n >= 1_000) return `${Math.round(n / 1_000)} Tsd.`;
  return String(n);
}

/**
 * The one-line summary for the desktop plugin and status lines: limit windows that are still current, then today's
 * score (input + output, no cache). Only what the local files say; nothing is estimated, so a missing part is left out.
 */
export function briefLine({ claude, codex, today, usd }, nowSec) {
  const parts = [];
  const c = claude ? statusLine(claude.windows, nowSec) : "";
  if (c) parts.push(c);
  const x = codex ? statusLine(codex.windows, nowSec) : "";
  if (x) parts.push(`Codex ${x}`);
  if (typeof today === "number") {
    parts.push(typeof usd === "number" && usd > 0 ? `heute ${compact(today)} ≈ ${formatUsd(usd)}` : `heute ${compact(today)}`);
  }
  return parts.join(" · ");
}
