export type DailyRow = {
  date: string;
  tool: string;
  model: string;
  input_tokens: number;
  output_tokens: number;
  cache_tokens: number;
};

/** "claude-opus-5.5" and "claude-opus-5-5" are one model. Same rule as get_community_usage (migration 0020). */
export const canonModel = (m: string) => m.toLowerCase().replace(/[._\s]+/g, "-");

/** Merges rows that differ only in how the model is spelled. They are separate streams of usage, so the counters add up. */
export function mergeModelSpellings(rows: DailyRow[]): DailyRow[] {
  const by = new Map<string, DailyRow>();
  for (const r of rows) {
    const model = canonModel(r.model);
    const key = `${r.date}\0${r.tool}\0${model}`;
    const hit = by.get(key);
    if (hit) {
      hit.input_tokens += Number(r.input_tokens);
      hit.output_tokens += Number(r.output_tokens);
      hit.cache_tokens += Number(r.cache_tokens);
    } else {
      by.set(key, { ...r, model, input_tokens: Number(r.input_tokens), output_tokens: Number(r.output_tokens), cache_tokens: Number(r.cache_tokens) });
    }
  }
  return [...by.values()];
}

export type SeriesPoint = {
  date: string;
  tokens: number;
};

function parseUtcDate(isoDate: string): Date {
  const [year, month, day] = isoDate.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

function formatUtcDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/**
 * Aggregates DailyRow entries into an ascending `days`-length calendar series ending on `today`.
 */
export function toSeries(
  rows: DailyRow[],
  days: number,
  today: string
): SeriesPoint[] {
  if (days <= 0) return [];

  const totalsByDate = new Map<string, number>();
  for (const row of rows) {
    // Score = input + output. Cache reads are shown separately, never counted.
    const sum = (row.input_tokens || 0) + (row.output_tokens || 0);
    totalsByDate.set(row.date, (totalsByDate.get(row.date) ?? 0) + sum);
  }

  const endDate = parseUtcDate(today);
  const startMs = endDate.getTime() - (days - 1) * 86_400_000;
  const series: SeriesPoint[] = [];

  for (let i = 0; i < days; i++) {
    const d = new Date(startMs + i * 86_400_000);
    const key = formatUtcDate(d);
    series.push({
      date: key,
      tokens: totalsByDate.get(key) ?? 0,
    });
  }

  return series;
}

/** Score total, number of active days and the strongest day of a series (ties: the later day). */
export function summarizeSeries(series: SeriesPoint[]): {
  score: number;
  activeDays: number;
  best: SeriesPoint | null;
} {
  let score = 0;
  let activeDays = 0;
  let best: SeriesPoint | null = null;
  for (const p of series) {
    score += p.tokens;
    if (p.tokens > 0) activeDays++;
    if (p.tokens > 0 && (!best || p.tokens >= best.tokens)) best = p;
  }
  return { score, activeDays, best };
}

export type Share = { key: string; tokens: number };

export type UsageBreakdown = {
  byTool: Share[];
  byType: { input: number; output: number; cache: number };
  topModels: Share[];
};

function sortedShares(map: Map<string, number>, limit = Infinity): Share[] {
  return [...map]
    .map(([key, tokens]) => ({ key, tokens }))
    .filter((s) => s.tokens > 0)
    .sort((a, b) => b.tokens - a.tokens || a.key.localeCompare(b.key))
    .slice(0, limit);
}

/**
 * Totals rows by tool, token type and model (top `modelLimit`), largest first.
 */
export function toBreakdown(rows: DailyRow[], modelLimit = 5): UsageBreakdown {
  const byTool = new Map<string, number>();
  const byModel = new Map<string, number>();
  const byType = { input: 0, output: 0, cache: 0 };
  for (const row of rows) {
    const input = row.input_tokens || 0;
    const output = row.output_tokens || 0;
    const cache = row.cache_tokens || 0;
    const sum = input + output; // cache is reported in byType only
    byType.input += input;
    byType.output += output;
    byType.cache += cache;
    byTool.set(row.tool, (byTool.get(row.tool) ?? 0) + sum);
    byModel.set(row.model, (byModel.get(row.model) ?? 0) + sum);
  }
  return {
    byTool: sortedShares(byTool),
    byType,
    topModels: sortedShares(byModel, modelLimit),
  };
}

/** The time ranges of the overview, like the ones on the leaderboard. */
export type Range = "today" | "7d" | "30d" | "all";
export const RANGES: readonly Range[] = ["today", "7d", "30d", "all"];

/** How many days the overview covers. "all" reaches back to the first day with data, but never fewer than 30. */
export function rangeDays(range: Range, rows: DailyRow[], today: string): number {
  if (range === "today") return 1;
  if (range === "7d") return 7;
  if (range === "30d") return 30;
  const first = rows.reduce<string | null>((m, r) => (m === null || r.date < m ? r.date : m), null);
  if (first === null) return 30;
  const span = Math.round((parseUtcDate(today).getTime() - parseUtcDate(first).getTime()) / 86_400_000) + 1;
  return Math.max(30, span);
}

/** The rows that fall into the range; "all" keeps everything. */
export function rowsInRange(rows: DailyRow[], range: Range, today: string): DailyRow[] {
  if (range === "all") return rows;
  const start = toSeries([], rangeDays(range, rows, today), today)[0].date;
  return rows.filter((r) => r.date >= start);
}

export type Granularity = "day" | "week" | "month";
export const GRANULARITIES: readonly Granularity[] = ["day", "week", "month"];

/**
 * Sums a daily series into weeks (Monday first) or calendar months. A bucket carries the date of its first day.
 * The first and the last bucket can be partial: the series may start mid-week and today is still running.
 */
export function bucketSeries(series: SeriesPoint[], unit: Granularity): SeriesPoint[] {
  if (unit === "day") return series;
  const out: SeriesPoint[] = [];
  for (const p of series) {
    const d = parseUtcDate(p.date);
    const start =
      unit === "month" ? `${p.date.slice(0, 7)}-01` : formatUtcDate(new Date(d.getTime() - ((d.getUTCDay() + 6) % 7) * 86_400_000));
    const last = out[out.length - 1];
    if (last && last.date === start) last.tokens += p.tokens;
    else out.push({ date: start, tokens: p.tokens });
  }
  return out;
}
