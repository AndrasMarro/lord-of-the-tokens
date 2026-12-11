import type { SeriesPoint } from "./series";

export type CalendarDay = { date: string; tokens: number; level: 0 | 1 | 2 | 3 | 4 };
/** One entry per week, Monday first; null for the days after today. */
export type Calendar = { weeks: Array<Array<CalendarDay | null>>; active: number; best: number; bestDate: string | null };

const parse = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
};
const DAY = 86_400_000;

/**
 * The last `weeks` weeks as columns, ending with the week of `today`. `series` holds one point per day
 * (as toSeries returns it); days it does not cover count as empty.
 * The level is the quartile of the days with usage, so one huge day does not wash out all the others.
 */
export function buildCalendar(series: SeriesPoint[], today: string, weeks = 53): Calendar {
  const tokensOf = new Map(series.map((p) => [p.date, p.tokens]));
  const end = parse(today);
  const mondayOfToday = end - ((new Date(end).getUTCDay() + 6) % 7) * DAY;
  const start = mondayOfToday - (weeks - 1) * 7 * DAY;

  const used = [...tokensOf.values()].filter((v) => v > 0).sort((a, b) => a - b);
  const q = (f: number) => used[Math.min(used.length - 1, Math.floor(used.length * f))] ?? 0;
  const [q1, q2, q3] = [q(0.25), q(0.5), q(0.75)];
  const level = (v: number): CalendarDay["level"] => (v <= 0 ? 0 : v <= q1 ? 1 : v <= q2 ? 2 : v <= q3 ? 3 : 4);

  let active = 0;
  let best = 0;
  let bestDate: string | null = null;
  const grid: Calendar["weeks"] = [];
  for (let w = 0; w < weeks; w++) {
    const col: Array<CalendarDay | null> = [];
    for (let d = 0; d < 7; d++) {
      const t = start + (w * 7 + d) * DAY;
      if (t > end) {
        col.push(null);
        continue;
      }
      const date = new Date(t).toISOString().slice(0, 10);
      const tokens = tokensOf.get(date) ?? 0;
      if (tokens > 0) active++;
      if (tokens > best) {
        best = tokens;
        bestDate = date;
      }
      col.push({ date, tokens, level: level(tokens) });
    }
    grid.push(col);
  }
  return { weeks: grid, active, best, bestDate };
}

export type YearStats = {
  /** Longest run of days in a row with usage. */
  longestStreak: number;
  /** Tokens per active day, 0 without usage. */
  avgPerActiveDay: number;
  /** 0 = Monday … 6 = Sunday, null without usage. */
  busiestWeekday: number | null;
  /** "YYYY-MM", null without usage. */
  busiestMonth: string | null;
};

/** A few numbers about the same days the calendar shows. `series` is one point per day, oldest first. */
export function yearStats(series: SeriesPoint[]): YearStats {
  let run = 0;
  let longest = 0;
  let active = 0;
  let sum = 0;
  const weekday = Array<number>(7).fill(0);
  const months = new Map<string, number>();
  for (const p of series) {
    if (p.tokens > 0) {
      run++;
      longest = Math.max(longest, run);
      active++;
      sum += p.tokens;
      weekday[(new Date(`${p.date}T00:00:00Z`).getUTCDay() + 6) % 7] += p.tokens;
      months.set(p.date.slice(0, 7), (months.get(p.date.slice(0, 7)) ?? 0) + p.tokens);
    } else run = 0;
  }
  const maxDay = Math.max(...weekday);
  const bestMonth = [...months.entries()].sort((a, b) => b[1] - a[1])[0];
  return {
    longestStreak: longest,
    avgPerActiveDay: active ? sum / active : 0,
    busiestWeekday: maxDay > 0 ? weekday.indexOf(maxDay) : null,
    busiestMonth: bestMonth?.[0] ?? null,
  };
}
