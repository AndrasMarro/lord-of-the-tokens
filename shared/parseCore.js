/**
 * Single source of truth for parsing Claude Code, Antigravity, Codex, and Grok Build JSONL logs.
 * Zero Node-only dependencies so both the CLI (Node ESM) and Web browser (Vite) execute identical rules.
 */

export const ANTIGRAVITY_RESEND_MIN = 20000;

export function nonNegInt(value) {
  return typeof value === "number" && Number.isFinite(value) && value >= 0
    ? Math.trunc(value)
    : 0;
}

const ZURICH_DATE_FMT = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Zurich",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const ZURICH_HOUR_FMT = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/Zurich",
  hour: "2-digit",
  hourCycle: "h23",
});

const ZURICH_HOUR_CACHE_MAX = 8760;
const ZURICH_HOUR_CACHE = new Map();

/**
 * Resolves a UTC timestamp in ms to `{ date, hour }` in Europe/Zurich, memoized by UTC hour bucket.
 * Europe/Zurich offsets since 1970 are whole hours (+01:00 CET / +02:00 CEST) with DST transitions on exact UTC hours.
 */
function zurichFromMs(ms) {
  if (ms >= 0) {
    const bucket = Math.floor(ms / 3_600_000);
    let hit = ZURICH_HOUR_CACHE.get(bucket);
    if (hit) return hit;
    const d = new Date(bucket * 3_600_000);
    const date = ZURICH_DATE_FMT.format(d);
    const rawHour = Number(ZURICH_HOUR_FMT.format(d));
    hit = { date, hour: Number.isInteger(rawHour) && rawHour >= 0 && rawHour <= 23 ? rawHour : null };
    if (ZURICH_HOUR_CACHE.size >= ZURICH_HOUR_CACHE_MAX) ZURICH_HOUR_CACHE.clear();
    ZURICH_HOUR_CACHE.set(bucket, hit);
    return hit;
  }
  const d = new Date(ms);
  const date = ZURICH_DATE_FMT.format(d);
  const rawHour = Number(ZURICH_HOUR_FMT.format(d));
  return { date, hour: Number.isInteger(rawHour) && rawHour >= 0 && rawHour <= 23 ? rawHour : null };
}

function zurichParts(ts) {
  if (typeof ts !== "string" || ts.length < 10) return null;
  if (ts.length === 10 && /^\d{4}-\d{2}-\d{2}$/.test(ts)) return { date: ts, hour: null };
  const ms = Date.parse(ts);
  if (Number.isNaN(ms)) return null;
  return zurichFromMs(ms);
}

/** Converts an ISO timestamp (or bare YYYY-MM-DD string) into a Swiss local date (Europe/Zurich). */
export function toZurichDate(ts) {
  return zurichParts(ts)?.date ?? null;
}

/** Swiss local hour (0-23) of an ISO timestamp, or null for bare dates and unparsable input. */
export function toZurichHour(ts) {
  return zurichParts(ts)?.hour ?? null;
}

/** Returns YYYY-MM-DD for `now` in Europe/Zurich time. */
export function todayZurichDate(now = new Date()) {
  const ms = now.getTime();
  return Number.isNaN(ms) ? ZURICH_DATE_FMT.format(now) : zurichFromMs(ms).date;
}

const DAY_MS = 86_400_000;

/** Parses a bare ISO calendar date (`YYYY-MM-DD`) to UTC midnight milliseconds. */
export const utcDayMs = (iso) => Date.parse(`${iso}T00:00:00Z`);

/** Adds `n` calendar days to a `YYYY-MM-DD` date string in UTC. */
export const addUtcDays = (iso, n) => new Date(utcDayMs(iso) + n * DAY_MS).toISOString().slice(0, 10);

/** Consecutive active days ending on `date`, or yesterday while `date` is still empty (`atRisk`). */
export function streakFromDates(activeDates, date) {
  const atRisk = !activeDates.has(date);
  let current = 0;
  for (let d = atRisk ? addUtcDays(date, -1) : date; activeDates.has(d); d = addUtcDays(d, -1)) current++;
  return { current, atRisk };
}

export function dateFromPath(filePath) {
  const match = filePath.match(/(\d{4})[\\/](\d{2})[\\/](\d{2})/);
  return match ? `${match[1]}-${match[2]}-${match[3]}` : null;
}

export function dirName(fileKey) {
  const idx = Math.max(fileKey.lastIndexOf("/"), fileKey.lastIndexOf("\\"));
  return idx === -1 ? "." : fileKey.slice(0, idx);
}

/**
 * True for real session logs. Antigravity stores every conversation four times with identical
 * content (transcript.jsonl, transcript_full.jsonl and one copy of each under chunks/);
 * counting more than transcript.jsonl would multiply the tokens.
 */
export function isUsageLog(filePath) {
  const p = filePath.replace(/\\/g, "/");
  const name = p.slice(p.lastIndexOf("/") + 1);
  return name.endsWith(".jsonl") && name !== "transcript_full.jsonl" && !p.split("/").includes("chunks");
}

/**
 * Antigravity logs the whole context as plain input whenever the cache was cold (first call or
 * expired cache). Claude Code books the same re-send as cache writes, which are not scored.
 * A big request without any cache read therefore counts as cache here too.
 */
export function resendAsCache(item) {
  return item.cache === 0 && item.input >= ANTIGRAVITY_RESEND_MIN
    ? { ...item, input: 0, cache: item.input }
    : item;
}

export function upsertMax(map, key, item, fields) {
  const prev = map.get(key);
  if (!prev) {
    map.set(key, { ...item });
  } else {
    for (const f of fields) prev[f] = Math.max(prev[f], item[f]);
  }
}

export const CLAUDE_FIELDS = ["input", "output", "cacheCreate", "cacheRead"];
export const USAGE_FIELDS = ["input", "output", "cache"];

export function claudeDedupeKey(entry, fileKey, lineIndex) {
  const msgId = entry.message?.id;
  const reqId = entry.requestId;
  if (msgId || reqId) return `${msgId ?? ""}:${reqId ?? ""}`;
  if (entry.uuid) return `uuid:${entry.uuid}`;
  return `line:${fileKey}:${lineIndex}`;
}

export function parseClaudeEntry(entry, fileKey, lineIndex) {
  if (!entry || entry.type !== "assistant") return null;
  const z = zurichParts(entry.timestamp);
  const model = entry.message?.model;
  const usage = entry.message?.usage;
  if (!z || typeof model !== "string" || !model || model === "<synthetic>") return null;
  if (!usage || typeof usage !== "object") return null;

  return {
    key: claudeDedupeKey(entry, fileKey, lineIndex),
    date: z.date,
    hour: z.hour,
    model,
    input: nonNegInt(usage.input_tokens),
    output: nonNegInt(usage.output_tokens),
    cacheCreate: nonNegInt(usage.cache_creation_input_tokens),
    cacheRead: nonNegInt(usage.cache_read_input_tokens),
  };
}

export function parseAntigravityEntry(entry, dirKey, fileKey, lineIndex) {
  if (!entry || entry.type !== "PLANNER_RESPONSE" || entry.status !== "DONE") return null;
  const z = zurichParts(entry.created_at);
  const model = entry.model;
  if (!z || typeof model !== "string" || !model || model === "<synthetic>") return null;

  const input = nonNegInt(entry.input_tokens);
  const output = nonNegInt(entry.output_tokens);
  const cache = nonNegInt(entry.cache_read_tokens);
  if (input === 0 && output === 0 && cache === 0) return null;

  const key =
    entry.step_index !== undefined && entry.step_index !== null
      ? `${dirKey}:${entry.step_index}`
      : `line:${fileKey}:${lineIndex}`;

  return { key, date: z.date, hour: z.hour, model, input, output, cache };
}

export function parseGrokEntries(entry, fileKey, lineIndex) {
  const update = entry?.params?.update;
  if (update?.sessionUpdate !== "turn_completed" || !update.usage || typeof update.usage !== "object") {
    return [];
  }
  const ms =
    typeof entry.timestamp === "number" && Number.isFinite(entry.timestamp)
      ? entry.timestamp * 1000
      : NaN;
  if (!Number.isFinite(ms)) return [];
  const { date, hour } = zurichFromMs(ms);

  const perModel = Object.entries(update.usage.modelUsage ?? {}).filter(
    ([m, u]) => m && u && typeof u === "object",
  );
  const entries = perModel.length > 0 ? perModel : [["grok-unknown", update.usage]];
  const eventId = entry.params?._meta?.eventId;
  const out = [];
  for (const [model, u] of entries) {
    const cache = nonNegInt(u.cachedReadTokens) + nonNegInt(u.cacheCreationTokens);
    const input = Math.max(0, nonNegInt(u.inputTokens) - cache);
    const output = nonNegInt(u.outputTokens);
    if (input === 0 && output === 0 && cache === 0) continue;
    const key = eventId ? `${eventId}:${model}` : `line:${fileKey}:${lineIndex}:${model}`;
    out.push({ key, date, hour, model, input, output, cache });
  }
  return out;
}

export function createCodexState() {
  return {
    model: "codex-unknown",
    prevTotal: { input: 0, output: 0, cached: 0 },
  };
}

/**
 * Processes one Codex JSONL object, updating `state` in place.
 * Returns a usage item for token_count events with non-zero tokens, or null otherwise.
 */
export function parseCodexEntry(entry, state, fallbackDate) {
  if (!entry || typeof entry !== "object") return null;

  if (
    (entry.type === "turn_context" || entry.type === "session_meta") &&
    typeof entry.payload?.model === "string" &&
    entry.payload.model
  ) {
    state.model = entry.payload.model;
    return null;
  }

  if (entry.type !== "event_msg" || entry.payload?.type !== "token_count") return null;

  const z = zurichParts(entry.timestamp);
  const date = z?.date || fallbackDate;
  const info = entry.payload?.info;
  if (!date || !info || typeof info !== "object") return null;

  let rawInput = 0;
  let output = 0;
  let cached = 0;

  if (info.total_token_usage && typeof info.total_token_usage === "object") {
    const curInput = nonNegInt(info.total_token_usage.input_tokens);
    const curOutput = nonNegInt(info.total_token_usage.output_tokens);
    const curCached = nonNegInt(info.total_token_usage.cached_input_tokens);

    rawInput = Math.max(0, curInput - state.prevTotal.input);
    output = Math.max(0, curOutput - state.prevTotal.output);
    cached = Math.max(0, curCached - state.prevTotal.cached);

    state.prevTotal.input = Math.max(state.prevTotal.input, curInput);
    state.prevTotal.output = Math.max(state.prevTotal.output, curOutput);
    state.prevTotal.cached = Math.max(state.prevTotal.cached, curCached);
  } else if (info.last_token_usage && typeof info.last_token_usage === "object") {
    rawInput = nonNegInt(info.last_token_usage.input_tokens);
    output = nonNegInt(info.last_token_usage.output_tokens);
    cached = nonNegInt(info.last_token_usage.cached_input_tokens);
  } else {
    return null;
  }

  const input = Math.max(0, rawInput - cached);
  const cache = cached;
  if (input === 0 && output === 0 && cache === 0) return null;

  return {
    date,
    hour: z ? z.hour : null,
    model: state.model,
    input,
    output,
    cache,
  };
}

export function sortUsageRows(rows) {
  return rows.sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? -1 : 1;
    if (a.tool !== b.tool) return a.tool < b.tool ? -1 : 1;
    if (a.model !== b.model) return a.model < b.model ? -1 : 1;
    return 0;
  });
}

// Adds an item's input + output to the per-hour counters. Cache is never counted.
export function addHours(hours, item) {
  if (item.hours) {
    for (const [h, n] of Object.entries(item.hours)) hours[h] = (hours[h] ?? 0) + n;
  } else if (Number.isInteger(item.hour) && item.input + item.output > 0) {
    hours[item.hour] = (hours[item.hour] ?? 0) + item.input + item.output;
  }
}

export function sumByDayAndModel(items) {
  const buckets = new Map();
  for (const item of items) {
    const bucketKey = `${item.date}\0${item.model}`;
    let bucket = buckets.get(bucketKey);
    if (!bucket) {
      bucket = { date: item.date, model: item.model, input: 0, output: 0, cache: 0, hours: {} };
      buckets.set(bucketKey, bucket);
    }
    bucket.input += item.input;
    bucket.output += item.output;
    bucket.cache += item.cache;
    addHours(bucket.hours, item);
  }
  return [...buckets.values()];
}

export function aggregateByDayAndModel(items, tool) {
  return sortUsageRows(
    sumByDayAndModel(items).map((item) => ({
      date: item.date,
      tool,
      model: item.model,
      input_tokens: item.input,
      output_tokens: item.output,
      cache_tokens: item.cache,
      ...(Object.keys(item.hours).length > 0 ? { hours: item.hours } : {}),
    })),
  );
}
