import { codexPlanType, codexWindows, sessionLimitDelta, type LimitReading, type LimitWindow } from "./limits";

export type UsageTool = "claude-code" | "antigravity" | "codex" | "grok" | "perplexity";

export type UsageRow = {
  date: string;
  tool: UsageTool;
  model: string;
  input_tokens: number;
  output_tokens: number;
  cache_tokens: number;
  /** Optional: input + output tokens per Europe/Zurich hour ("0".."23"). Cache is never counted. */
  hours?: Record<string, number>;
};

type Counts = {
  date: string;
  /** Europe/Zurich hour 0-23 of the message, null when the log has no usable timestamp. */
  hour: number | null;
  tool: UsageTool;
  model: string;
  input: number;
  output: number;
  cache: number;
};

type CodexState = {
  model: string;
  prevTotal: { input: number; output: number; cached: number };
};

/**
 * Antigravity logs the whole context as plain input whenever the cache was cold (first call or
 * expired cache). Claude Code books the same re-send as cache writes, which are not scored.
 * A big request without any cache read therefore counts as cache here too, or Antigravity
 * would look far busier than it is. Keep in step with `resendAsCache` in cli/src/parse.js.
 */
export const ANTIGRAVITY_RESEND_MIN = 20000;

const nonNeg = (v: unknown): number =>
  typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.trunc(v) : 0;

const ZURICH_DATE_FMT = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Zurich",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Converts an ISO timestamp (or bare YYYY-MM-DD date) to Swiss local date (Europe/Zurich). */
export function toZurichDate(ts: unknown): string | null {
  if (typeof ts !== "string" || ts.length < 10) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(ts)) return ts;
  const parsed = new Date(ts);
  if (Number.isNaN(parsed.getTime())) return null;
  return ZURICH_DATE_FMT.format(parsed);
}

const ZURICH_HOUR_FMT = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/Zurich",
  hour: "2-digit",
  hourCycle: "h23",
});

/** Swiss local hour (0-23) of an ISO timestamp, or null for bare dates and unparsable input. */
export function toZurichHour(ts: unknown): number | null {
  if (typeof ts !== "string" || ts.length < 10 || /^\d{4}-\d{2}-\d{2}$/.test(ts)) return null;
  const parsed = new Date(ts);
  if (Number.isNaN(parsed.getTime())) return null;
  const hour = Number(ZURICH_HOUR_FMT.format(parsed));
  return Number.isInteger(hour) && hour >= 0 && hour <= 23 ? hour : null;
}

/** Returns YYYY-MM-DD for `now` in Europe/Zurich time. */
export function todayZurichDate(now: Date = new Date()): string {
  return ZURICH_DATE_FMT.format(now);
}

function dateFromPath(fileKey: string): string | null {
  const match = fileKey.match(/(\d{4})[\\/](\d{2})[\\/](\d{2})/);
  return match ? `${match[1]}-${match[2]}-${match[3]}` : null;
}

function dirName(fileKey: string): string {
  const idx = Math.max(fileKey.lastIndexOf("/"), fileKey.lastIndexOf("\\"));
  return idx === -1 ? "." : fileKey.slice(0, idx);
}

/** Parses Claude Code, Antigravity, Codex and Grok Build JSONL lines locally in the browser. */
export class UsageAggregator {
  private seen = new Map<string, Counts>();
  private codexFiles = new Map<string, CodexState>();
  private codexItems: Counts[] = [];
  private codexLimits: LimitReading | null = null;
  private codexSessionEvents = new Map<string, Array<{ at: number; windows: LimitWindow[] }>>();

  private getCodexState(fileKey: string): CodexState {
    let state = this.codexFiles.get(fileKey);
    if (!state) {
      state = {
        model: "codex-unknown",
        prevTotal: { input: 0, output: 0, cached: 0 },
      };
      this.codexFiles.set(fileKey, state);
    }
    return state;
  }

  addLine(raw: string, fileKey: string, lineIndex: number): void {
    const line = raw.trim();
    if (!line) return;

    let e: any;
    try {
      e = JSON.parse(line);
    } catch {
      return; // half-written or broken line
    }
    if (!e || typeof e !== "object") return;

    // 1. Claude Code assistant messages
    if (e.type === "assistant") {
      const date = toZurichDate(e.timestamp);
      const model = e.message?.model;
      const usage = e.message?.usage;
      if (!date || typeof model !== "string" || !model || model === "<synthetic>") return;
      if (!usage || typeof usage !== "object") return;

      const msgId = e.message?.id;
      const reqId = e.requestId;
      const key =
        msgId || reqId
          ? `claude:${msgId ?? ""}:${reqId ?? ""}`
          : e.uuid
            ? `claude:uuid:${e.uuid}`
            : `claude:line:${fileKey}:${lineIndex}`;

      const input = nonNeg(usage.input_tokens);
      const output = nonNeg(usage.output_tokens);
      const cache =
        nonNeg(usage.cache_creation_input_tokens) +
        nonNeg(usage.cache_read_input_tokens);

      const prev = this.seen.get(key);
      if (!prev) {
        this.seen.set(key, { date, hour: toZurichHour(e.timestamp), tool: "claude-code", model, input, output, cache });
      } else {
        prev.input = Math.max(prev.input, input);
        prev.output = Math.max(prev.output, output);
        prev.cache = Math.max(prev.cache, cache);
      }
      return;
    }

    // 2. Antigravity PLANNER_RESPONSE (DONE)
    if (e.type === "PLANNER_RESPONSE" && e.status === "DONE") {
      const date = toZurichDate(e.created_at);
      const model = e.model;
      if (!date || typeof model !== "string" || !model || model === "<synthetic>") return;

      const input = nonNeg(e.input_tokens);
      const output = nonNeg(e.output_tokens);
      const cache = nonNeg(e.cache_read_tokens);
      if (input === 0 && output === 0 && cache === 0) return;

      const key =
        e.step_index !== undefined && e.step_index !== null
          ? `ag:${dirName(fileKey)}:${e.step_index}`
          : `ag:line:${fileKey}:${lineIndex}`;

      const prev = this.seen.get(key);
      if (!prev) {
        this.seen.set(key, { date, hour: toZurichHour(e.created_at), tool: "antigravity", model, input, output, cache });
      } else {
        prev.input = Math.max(prev.input, input);
        prev.output = Math.max(prev.output, output);
        prev.cache = Math.max(prev.cache, cache);
      }
      return;
    }

    // 3. Grok Build: one `turn_completed` update per turn with its own usage (not cumulative),
    //    split per model. inputTokens includes the cached prefix, like Codex.
    const gu = e.params?.update;
    if (gu?.sessionUpdate === "turn_completed" && gu.usage && typeof gu.usage === "object") {
      const ts = typeof e.timestamp === "number" && Number.isFinite(e.timestamp)
        ? new Date(e.timestamp * 1000).toISOString()
        : null;
      const date = toZurichDate(ts);
      if (!date) return;
      const perModel = Object.entries(gu.usage.modelUsage ?? {}).filter(
        ([m, u]) => m && u && typeof u === "object",
      );
      const entries = perModel.length > 0 ? perModel : [["grok-unknown", gu.usage]];
      const eventId = e.params?._meta?.eventId;
      for (const [model, u] of entries as Array<[string, any]>) {
        const cache = nonNeg(u.cachedReadTokens) + nonNeg(u.cacheCreationTokens);
        const input = Math.max(0, nonNeg(u.inputTokens) - cache);
        const output = nonNeg(u.outputTokens);
        if (input === 0 && output === 0 && cache === 0) continue;
        const key = eventId
          ? `grok:${eventId}:${model}`
          : `grok:line:${fileKey}:${lineIndex}:${model}`;
        const prev = this.seen.get(key);
        if (!prev) {
          this.seen.set(key, { date, hour: toZurichHour(ts), tool: "grok", model, input, output, cache });
        } else {
          prev.input = Math.max(prev.input, input);
          prev.output = Math.max(prev.output, output);
          prev.cache = Math.max(prev.cache, cache);
        }
      }
      return;
    }

    // 4. Codex CLI session metadata / token_count events
    if (
      (e.type === "turn_context" || e.type === "session_meta") &&
      typeof e.payload?.model === "string" &&
      e.payload.model
    ) {
      this.getCodexState(fileKey).model = e.payload.model;
      return;
    }

    if (e.type === "event_msg" && e.payload?.type === "token_count") {
      // The limit reading rides on the same event, also when it carries no token info. Newest event wins.
      const at = Date.parse(e.timestamp);
      if (Number.isFinite(at) && e.payload.rate_limits) {
        const windows = codexWindows(e.payload.rate_limits, at);
        if (windows.length) {
          const list = this.codexSessionEvents.get(fileKey) ?? [];
          list.push({ at, windows });
          this.codexSessionEvents.set(fileKey, list);
          if (!this.codexLimits || at > this.codexLimits.updatedAt) {
            const planType = codexPlanType(e.payload.rate_limits);
            this.codexLimits = { windows, updatedAt: at, ...(planType ? { planType } : {}) };
          }
        }
      }
      const date = toZurichDate(e.timestamp) || dateFromPath(fileKey);
      const info = e.payload?.info;
      if (!date || !info || typeof info !== "object") return;

      const state = this.getCodexState(fileKey);
      let rawInput = 0;
      let output = 0;
      let cached = 0;

      if (info.total_token_usage && typeof info.total_token_usage === "object") {
        const curInput = nonNeg(info.total_token_usage.input_tokens);
        const curOutput = nonNeg(info.total_token_usage.output_tokens);
        const curCached = nonNeg(info.total_token_usage.cached_input_tokens);

        rawInput = Math.max(0, curInput - state.prevTotal.input);
        output = Math.max(0, curOutput - state.prevTotal.output);
        cached = Math.max(0, curCached - state.prevTotal.cached);

        state.prevTotal.input = Math.max(state.prevTotal.input, curInput);
        state.prevTotal.output = Math.max(state.prevTotal.output, curOutput);
        state.prevTotal.cached = Math.max(state.prevTotal.cached, curCached);
      } else if (info.last_token_usage && typeof info.last_token_usage === "object") {
        rawInput = nonNeg(info.last_token_usage.input_tokens);
        output = nonNeg(info.last_token_usage.output_tokens);
        cached = nonNeg(info.last_token_usage.cached_input_tokens);
      } else {
        return;
      }

      const input = Math.max(0, rawInput - cached);
      const cache = cached;
      if (input === 0 && output === 0 && cache === 0) return;

      this.codexItems.push({
        date,
        hour: toZurichHour(e.timestamp),
        tool: "codex",
        model: state.model,
        input,
        output,
        cache,
      });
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
    const buckets = new Map<string, UsageRow>();
    for (const item of [...this.seen.values(), ...this.codexItems]) {
      const c =
        item.tool === "antigravity" && item.cache === 0 && item.input >= ANTIGRAVITY_RESEND_MIN
          ? { ...item, input: 0, cache: item.input }
          : item;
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
    return [...buckets.values()].sort((a, b) => {
      if (a.date !== b.date) return a.date < b.date ? -1 : 1;
      if (a.tool !== b.tool) return a.tool < b.tool ? -1 : 1;
      if (a.model !== b.model) return a.model < b.model ? -1 : 1;
      return 0;
    });
  }
}

/**
 * True for real session logs. Antigravity stores every conversation four times with identical
 * content (transcript.jsonl, transcript_full.jsonl and one copy of each under chunks/);
 * counting more than transcript.jsonl would multiply the tokens. The CLI reads only transcript.jsonl too.
 */
export function isUsageLog(filePath: string): boolean {
  const p = filePath.replace(/\\/g, "/");
  const name = p.slice(p.lastIndexOf("/") + 1);
  return name.endsWith(".jsonl") && name !== "transcript_full.jsonl" && !p.split("/").includes("chunks");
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
    const key =
      (jsonl[i] as File & { webkitRelativePath?: string }).webkitRelativePath ||
      jsonl[i].name;
    const lines = text.split("\n");
    for (let n = 0; n < lines.length; n++) agg.addLine(lines[n], key, n);
    onProgress?.(i + 1, jsonl.length);
  }
  const limits = agg.limits();
  if (limits) onLimits?.(limits);
  return agg.rows();
}
