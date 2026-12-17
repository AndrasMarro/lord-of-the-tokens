import { streakFromDates } from "../../shared/parseCore.js";
import type { SeriesPoint } from "./series";

export type Streak = {
  /** Days in a row with usage, ending today, or yesterday while today is still empty. */
  current: number;
  /** Longest run inside the window. */
  longest: number;
  /** Nothing yet today: the flame goes out at midnight if it stays that way. */
  atRisk: boolean;
  /** The run reaches the start of the window, so the real streak may be longer. */
  capped: boolean;
};

/** The daily flame: consecutive days with any scored usage. `series` is oldest first and ends today. */
export function streakOf(series: SeriesPoint[]): Streak {
  let longest = 0;
  let run = 0;
  const active = new Set<string>();
  for (const p of series) {
    if (p.tokens > 0) {
      active.add(p.date);
      longest = Math.max(longest, ++run);
    } else run = 0;
  }
  if (series.length === 0) return { current: 0, longest: 0, atRisk: false, capped: false };
  const { current, atRisk } = streakFromDates(active, series[series.length - 1].date);
  return { current, longest, atRisk, capped: current > 0 && current + (atRisk ? 1 : 0) === series.length };
}
