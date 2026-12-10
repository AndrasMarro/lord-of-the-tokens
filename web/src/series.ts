export type DailyRow = {
  date: string;
  tool?: string;
  model: string;
  input_tokens: number;
  output_tokens: number;
  cache_tokens: number;
};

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
    const sum =
      (row.input_tokens || 0) +
      (row.output_tokens || 0) +
      (row.cache_tokens || 0);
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
