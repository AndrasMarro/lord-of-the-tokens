import { toZurichDate, type UsageRow } from "../../shared/parseCore.js";
import type { UsageTool } from "../../shared/tools.js";

const TOOLS: UsageTool[] = ["claude-code", "antigravity", "codex", "grok", "perplexity"];

// Accepted header names (after lower-casing and turning every non-alphanumeric run into "_").
const ALIASES = {
  date: ["date", "day", "timestamp", "created_at", "time"],
  model: ["model", "model_name"],
  input: ["input_tokens", "prompt_tokens", "input"],
  output: ["output_tokens", "completion_tokens", "output"],
  cache: ["cache_tokens", "cached_tokens", "cache"],
  tool: ["tool"],
} as const;

const norm = (h: string) => h.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
const count = (v: string | undefined) => {
  const n = Number((v ?? "").replace(/[\s_']/g, ""));
  return Number.isFinite(n) && n >= 0 ? Math.trunc(n) : null;
};

/**
 * Reads a usage CSV (for tools without local logs, e.g. a Perplexity API export) into daily rows.
 * Needs a header with date, model, input and output columns; tool and cache are optional.
 * Rows of the same day, tool and model are summed. Unusable rows are counted, not guessed.
 */
export function parseUsageCsv(text: string, defaultTool: UsageTool = "perplexity"): { rows: UsageRow[]; skipped: number } {
  const lines = text.replace(/^﻿/, "").split(/\r?\n/).filter((l) => l.trim());
  if (lines.length < 2) return { rows: [], skipped: 0 };
  const sep = (lines[0].match(/;/g)?.length ?? 0) > (lines[0].match(/,/g)?.length ?? 0) ? ";" : ",";
  const head = lines[0].split(sep).map(norm);
  const col = (names: readonly string[]) => head.findIndex((h) => names.includes(h));
  const idx = {
    date: col(ALIASES.date), model: col(ALIASES.model), input: col(ALIASES.input),
    output: col(ALIASES.output), cache: col(ALIASES.cache), tool: col(ALIASES.tool),
  };
  if (idx.date < 0 || idx.model < 0 || idx.input < 0 || idx.output < 0) return { rows: [], skipped: lines.length - 1 };

  const buckets = new Map<string, UsageRow>();
  let skipped = 0;
  for (const line of lines.slice(1)) {
    const c = line.split(sep).map((x) => x.trim().replace(/^"|"$/g, ""));
    const date = toZurichDate(c[idx.date]);
    const model = c[idx.model];
    const tool = (idx.tool >= 0 && c[idx.tool] ? c[idx.tool].toLowerCase() : defaultTool) as UsageTool;
    const input = count(c[idx.input]);
    const output = count(c[idx.output]);
    const cache = idx.cache >= 0 ? count(c[idx.cache]) : 0;
    if (!date || !model || model.length > 200 || !TOOLS.includes(tool) || input === null || output === null || cache === null) {
      skipped++;
      continue;
    }
    const key = `${date}\0${tool}\0${model}`;
    const b = buckets.get(key) ?? { date, tool, model, input_tokens: 0, output_tokens: 0, cache_tokens: 0 };
    b.input_tokens += input;
    b.output_tokens += output;
    b.cache_tokens += cache;
    buckets.set(key, b);
  }
  return { rows: [...buckets.values()].sort((a, b) => (a.date + a.tool + a.model < b.date + b.tool + b.model ? -1 : 1)), skipped };
}
