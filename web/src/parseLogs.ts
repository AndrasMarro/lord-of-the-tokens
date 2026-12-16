import {
  ANTIGRAVITY_RESEND_MIN,
  CLAUDE_FIELDS,
  USAGE_FIELDS,
  createCodexState,
  dateFromPath,
  dirName,
  isUsageLog,
  parseAntigravityEntry,
  parseClaudeEntry,
  parseCodexEntry,
  parseGrokEntries,
  resendAsCache,
  sortUsageRows,
  toZurichDate,
  toZurichHour,
  todayZurichDate,
  upsertMax,
  type ClaudeEntry,
  type CodexState,
  type ParsedItem,
  type UsageRow,
} from "../../shared/parseCore.js";
import type { UsageTool } from "../../shared/tools.js";
import { codexPlanType, codexWindows, sessionLimitDelta, type LimitReading, type LimitWindow } from "./limits";

export type { UsageRow, UsageTool };
export { ANTIGRAVITY_RESEND_MIN, isUsageLog, toZurichDate, toZurichHour, todayZurichDate };

type SeenItem = ParsedItem & { tool: UsageTool };

/** Parses Claude Code, Antigravity, Codex and Grok Build JSONL lines locally in the browser using shared/parseCore.js. */
export class UsageAggregator {
  private claudeSeen = new Map<string, ClaudeEntry>();
  private seen = new Map<string, SeenItem>();
  private codexFiles = new Map<string, CodexState>();
  private codexItems: SeenItem[] = [];
  private codexLimits: LimitReading | null = null;
  private codexSessionEvents = new Map<string, Array<{ at: number; windows: LimitWindow[] }>>();

  private getCodexState(fileKey: string): CodexState {
    let state = this.codexFiles.get(fileKey);
    if (!state) {
      state = createCodexState();
      this.codexFiles.set(fileKey, state);
    }
    return state;
  }

  private recordCodexLimits(entry: Record<string, unknown>, fileKey: string): void {
    const payload = entry.payload as Record<string, unknown> | undefined;
    if (entry.type !== "event_msg" || payload?.type !== "token_count" || !payload.rate_limits) return;
    const at = typeof entry.timestamp === "string" ? Date.parse(entry.timestamp) : NaN;
    if (!Number.isFinite(at)) return;
    const windows = codexWindows(payload.rate_limits, at);
    if (!windows.length) return;
    const list = this.codexSessionEvents.get(fileKey) ?? [];
    list.push({ at, windows });
    this.codexSessionEvents.set(fileKey, list);
    if (!this.codexLimits || at > this.codexLimits.updatedAt) {
      const planType = codexPlanType(payload.rate_limits);
      this.codexLimits = { windows, updatedAt: at, ...(planType ? { planType } : {}) };
    }
  }

  addLine(raw: string, fileKey: string, lineIndex: number): void {
    const line = raw.trim();
    if (!line) return;

    let parsed: unknown;
    try {
      parsed = JSON.parse(line);
    } catch {
      return; // half-written or broken line
    }
    if (!parsed || typeof parsed !== "object") return;
    const entry = parsed as Record<string, unknown>;

    const claude = parseClaudeEntry(entry, fileKey, lineIndex);
    if (claude) {
      upsertMax(this.claudeSeen, claude.key, claude, CLAUDE_FIELDS);
      return;
    }

    const ag = parseAntigravityEntry(entry, dirName(fileKey), fileKey, lineIndex);
    if (ag) {
      upsertMax(this.seen, `ag:${ag.key}`, { ...ag, tool: "antigravity" }, USAGE_FIELDS);
      return;
    }

    const grokItems = parseGrokEntries(entry, fileKey, lineIndex);
    if (grokItems.length > 0) {
      for (const item of grokItems) {
        upsertMax(this.seen, `grok:${item.key}`, { ...item, tool: "grok" }, USAGE_FIELDS);
      }
      return;
    }

    this.recordCodexLimits(entry, fileKey);
    const codex = parseCodexEntry(entry, this.getCodexState(fileKey), dateFromPath(fileKey));
    if (codex) {
      this.codexItems.push({ ...codex, tool: "codex" });
    }
  }

  /** Newest Codex limit reading seen in the lines so far (plus recent per-session deltas), or null. */
  limits(): LimitReading | null {
    if (!this.codexLimits) return null;
    const sessions = [...this.codexSessionEvents.values()]
      .map((evs) => sessionLimitDelta(evs))
      .filter((s): s is NonNullable<typeof s> => s !== null)
      .sort((a, b) => b.endedAt - a.endedAt)
      .slice(0, 5);
    return sessions.length ? { ...this.codexLimits, sessions } : this.codexLimits;
  }

  rows(): UsageRow[] {
    const claudeItems: SeenItem[] = [...this.claudeSeen.values()].map((item) => ({
      date: item.date,
      hour: item.hour,
      tool: "claude-code",
      model: item.model,
      input: item.input,
      output: item.output,
      cache: item.cacheCreate + item.cacheRead,
    }));

    const buckets = new Map<string, UsageRow>();
    for (const item of [...claudeItems, ...this.seen.values(), ...this.codexItems]) {
      const c = item.tool === "antigravity" ? resendAsCache(item) : item;
      const k = `${c.date}\0${c.tool}\0${c.model}`;
      let b = buckets.get(k);
      if (!b) {
        b = { date: c.date, tool: c.tool, model: c.model, input_tokens: 0, output_tokens: 0, cache_tokens: 0 };
        buckets.set(k, b);
      }
      b.input_tokens += c.input;
      b.output_tokens += c.output;
      b.cache_tokens += c.cache;
      if (c.hour !== null && c.input + c.output > 0) {
        const hours = (b.hours ??= {});
        hours[c.hour] = (hours[c.hour] ?? 0) + c.input + c.output;
      }
    }
    return sortUsageRows([...buckets.values()]);
  }
}

/** Reads the chosen folder's .jsonl files in the browser. Nothing leaves the machine here. */
export async function parseFiles(
  files: File[],
  onProgress?: (done: number, total: number) => void,
  onLimits?: (reading: LimitReading) => void,
): Promise<UsageRow[]> {
  const jsonl = files.filter((f) =>
    isUsageLog((f as File & { webkitRelativePath?: string }).webkitRelativePath || f.name),
  );
  const agg = new UsageAggregator();
  for (let i = 0; i < jsonl.length; i++) {
    const text = await jsonl[i].text();
    const key = (jsonl[i] as File & { webkitRelativePath?: string }).webkitRelativePath || jsonl[i].name;
    const lines = text.split("\n");
    for (let n = 0; n < lines.length; n++) agg.addLine(lines[n], key, n);
    onProgress?.(i + 1, jsonl.length);
  }
  const limits = agg.limits();
  if (limits) onLimits?.(limits);
  return agg.rows();
}
