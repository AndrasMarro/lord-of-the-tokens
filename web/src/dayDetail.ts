import { canonModel, type DailyRow } from "./series";

export type DayModel = {
  tool: string;
  model: string;
  input: number;
  output: number;
  cache: number;
  score: number;
};

export type DayDetail = {
  date: string;
  /** input + output, cache is never part of the score. */
  score: number;
  input: number;
  output: number;
  cache: number;
  tools: { tool: string; score: number }[];
  models: DayModel[];
};

export function toDayDetail(rows: DailyRow[], date: string): DayDetail {
  const byModel = new Map<string, DayModel>();
  for (const r of rows) {
    if (r.date !== date) continue;
    const key = `${r.tool}\u0000${r.model}`;
    const m = byModel.get(key) ?? { tool: r.tool, model: r.model, input: 0, output: 0, cache: 0, score: 0 };
    m.input += r.input_tokens;
    m.output += r.output_tokens;
    m.cache += r.cache_tokens;
    m.score = m.input + m.output;
    byModel.set(key, m);
  }
  const models = [...byModel.values()].sort((a, b) => b.score - a.score || a.model.localeCompare(b.model));

  const toolScores = new Map<string, number>();
  for (const m of models) toolScores.set(m.tool, (toolScores.get(m.tool) ?? 0) + m.score);
  const tools = [...toolScores].map(([tool, score]) => ({ tool, score })).sort((a, b) => b.score - a.score);

  const sum = (f: (m: DayModel) => number) => models.reduce((n, m) => n + f(m), 0);
  return { date, score: sum((m) => m.score), input: sum((m) => m.input), output: sum((m) => m.output), cache: sum((m) => m.cache), tools, models };
}

/** Tool and model the day detail is narrowed to; null means all. */
export type DayFilter = { tool: string | null; model: string | null };

export const matchesFilter = (f: DayFilter, r: { tool?: string; model?: string }) =>
  (f.tool === null || r.tool === f.tool) && (f.model === null || r.model === f.model);

export type HourRow = { hour: number; tokens: number; tool?: string; model?: string };

/** Same as mergeModelSpellings, for the hourly counters of one day. */
export function mergeHourSpellings(rows: HourRow[]): HourRow[] {
  const by = new Map<string, HourRow>();
  for (const r of rows) {
    const model = r.model === undefined ? undefined : canonModel(r.model);
    const key = `${r.hour}\0${r.tool ?? ""}\0${model ?? ""}`;
    const hit = by.get(key);
    if (hit) hit.tokens += Number(r.tokens);
    else by.set(key, { ...r, model, tokens: Number(r.tokens) });
  }
  return [...by.values()];
}

const validHour = (h: number) => Number.isInteger(h) && h >= 0 && h < 24;

/** 24 slots (Swiss hours 0-23) with the summed tokens of the rows that pass `keep`. */
export function toHourly(rows: HourRow[], keep: (r: HourRow) => boolean = () => true): number[] {
  const out = Array<number>(24).fill(0);
  for (const r of rows) {
    if (validHour(r.hour) && keep(r)) out[r.hour] += r.tokens;
  }
  return out;
}

export type HourDetail = { hour: number; tokens: number; models: { tool: string; model: string; tokens: number }[] };

/** The hours with usage, earliest first, each with its models by size. */
export function toHourDetails(rows: HourRow[], keep: (r: HourRow) => boolean = () => true): HourDetail[] {
  const byHour = new Map<number, Map<string, HourDetail["models"][number]>>();
  for (const r of rows) {
    if (!validHour(r.hour) || !keep(r) || r.tokens <= 0) continue;
    const models = byHour.get(r.hour) ?? new Map();
    const key = `${r.tool ?? ""}\u0000${r.model ?? ""}`;
    const m = models.get(key) ?? { tool: r.tool ?? "", model: r.model ?? "", tokens: 0 };
    m.tokens += r.tokens;
    models.set(key, m);
    byHour.set(r.hour, models);
  }
  return [...byHour]
    .map(([hour, models]) => {
      const list = [...models.values()].sort((a, b) => b.tokens - a.tokens);
      return { hour, tokens: list.reduce((n, m) => n + m.tokens, 0), models: list };
    })
    .sort((a, b) => a.hour - b.hour);
}

// Typical working-day shape, only used by the dev demo mode.
const DEMO_WEIGHTS = [0, 0, 0, 0, 0, 0, 1, 3, 7, 10, 9, 6, 3, 6, 9, 10, 11, 7, 4, 3, 3, 4, 2, 1];

/** Deterministic fake hourly split of `score` for the demo mode; always sums to `score`. */
export function buildDemoHours(date: string, score: number): number[] {
  const seed = [...date].reduce((n, c) => n + c.charCodeAt(0), 0);
  const weights = DEMO_WEIGHTS.map((w, h) => (w === 0 ? 0 : w * (1 + ((seed + h * 7) % 5) / 10)));
  const total = weights.reduce((a, b) => a + b, 0);
  const out = weights.map((w) => Math.floor((w / total) * score));
  // Put the rounding remainder on the busiest hour so the sum is exact.
  out[out.indexOf(Math.max(...out))] += score - out.reduce((a, b) => a + b, 0);
  return out;
}
