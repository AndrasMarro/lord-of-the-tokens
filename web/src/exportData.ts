import type { DailyRow } from "./series";

export type HourlyRow = { date: string; hour: number; tool: string; model: string; tokens: number };

// A spreadsheet runs cells that start with = + - @ as formulas; model names come from log files, so defuse them.
const csvCell = (v: string | number) => {
  let s = String(v);
  if (/^[=+\-@]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** The daily counters as CSV, one row per day, tool and model. */
export function dailyCsv(rows: DailyRow[]): string {
  const head = "date,tool,model,input_tokens,output_tokens,cache_tokens";
  const lines = rows.map((r) => [r.date, r.tool, r.model, r.input_tokens, r.output_tokens, r.cache_tokens].map(csvCell).join(","));
  return `${[head, ...lines].join("\n")}\n`;
}

/** Everything stored about the person, as the browser reads it: profile, daily counters, hourly counters. */
export function exportJson(
  profile: { username: string | null; visibility: string | null },
  daily: DailyRow[],
  hourly: HourlyRow[],
  now = new Date(),
): string {
  return JSON.stringify({ exportedAt: now.toISOString(), profile, daily, hourly }, null, 2);
}

export function downloadText(filename: string, mime: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: `${mime};charset=utf-8` }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
