import type { DailyRow } from "./series";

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
