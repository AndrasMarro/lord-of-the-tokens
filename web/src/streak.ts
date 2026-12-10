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
  const on = series.map((p) => p.tokens > 0);
  let longest = 0;
  let run = 0;
  for (const a of on) {
    run = a ? run + 1 : 0;
    longest = Math.max(longest, run);
  }
  let end = on.length - 1;
  const atRisk = end >= 0 && !on[end];
  if (atRisk) end--;
  let start = end + 1;
  while (start > 0 && on[start - 1]) start--;
  const current = end + 1 - start;
  return { current, longest, atRisk, capped: current > 0 && start === 0 };
}
