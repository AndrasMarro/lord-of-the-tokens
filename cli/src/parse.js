import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

/**
 * Returns the default root directory where Claude Code stores project JSONL logs.
 * @returns {string}
 */
export function defaultLogRoot() {
  return path.join(os.homedir(), ".claude", "projects");
}

/**
 * Returns the default root directory where Antigravity stores conversation transcripts.
 * @returns {string}
 */
export function defaultAntigravityRoot() {
  return (
    process.env.LOTT_ANTIGRAVITY_ROOT ||
    path.join(os.homedir(), ".gemini", "antigravity", "brain")
  );
}

/**
 * Returns the default root directory where Codex CLI stores session JSONL logs.
 * @returns {string}
 */
export function defaultCodexRoot() {
  return (
    process.env.LOTT_CODEX_ROOT ||
    path.join(os.homedir(), ".codex", "sessions")
  );
}

/**
 * Returns the default root directory where Grok Build stores its sessions.
 * @returns {string}
 */
export function defaultGrokRoot() {
  return (
    process.env.LOTT_GROK_ROOT ||
    path.join(process.env.GROK_HOME || path.join(os.homedir(), ".grok"), "sessions")
  );
}

export async function collectFiles(dir, predicate) {
  let entries;
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch (err) {
    if (err && (err.code === "ENOENT" || err.code === "ENOTDIR")) {
      return [];
    }
    throw err;
  }

  const files = [];
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await collectFiles(fullPath, predicate)));
    } else if (entry.isFile() && predicate(entry.name)) {
      files.push(fullPath);
    }
  }
  return files;
}

async function readLinesSafe(filePath) {
  try {
    const content = await fs.readFile(filePath, "utf8");
    return content.split("\n");
  } catch (err) {
    if (err && err.code === "ENOENT") {
      return [];
    }
    throw err;
  }
}

function nonNegInt(value) {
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

/**
 * Converts an ISO timestamp (or bare YYYY-MM-DD string) into a Swiss local date (Europe/Zurich).
 * @param {unknown} ts
 * @returns {string | null}
 */
export function toZurichDate(ts) {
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

/**
 * Swiss local hour (0-23) of an ISO timestamp, or null for bare dates and unparsable input.
 * @param {unknown} ts
 * @returns {number | null}
 */
export function toZurichHour(ts) {
  if (typeof ts !== "string" || ts.length < 10 || /^\d{4}-\d{2}-\d{2}$/.test(ts)) return null;
  const parsed = new Date(ts);
  if (Number.isNaN(parsed.getTime())) return null;
  const hour = Number(ZURICH_HOUR_FMT.format(parsed));
  return Number.isInteger(hour) && hour >= 0 && hour <= 23 ? hour : null;
}

function sortUsageRows(rows) {
  return rows.sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? -1 : 1;
    if (a.tool !== b.tool) return a.tool < b.tool ? -1 : 1;
    if (a.model !== b.model) return a.model < b.model ? -1 : 1;
    return 0;
  });
}

// Adds an item's input + output to the per-hour counters. Items carry either one `hour`
// (a single message) or an `hours` object (already summed per file). Cache is never counted.
function addHours(hours, item) {
  if (item.hours) {
    for (const [h, n] of Object.entries(item.hours)) hours[h] = (hours[h] ?? 0) + n;
  } else if (Number.isInteger(item.hour) && item.input + item.output > 0) {
    hours[item.hour] = (hours[item.hour] ?? 0) + item.input + item.output;
  }
}

// Antigravity logs the whole context as plain input whenever the cache was cold (first call or
// expired cache). Claude Code books the same re-send as cache writes, which are not scored.
// A big request without any cache read therefore counts as cache here too, or Antigravity
// would look far busier than it is.
const ANTIGRAVITY_RESEND_MIN = 20000;
function resendAsCache(item) {
  return item.cache === 0 && item.input >= ANTIGRAVITY_RESEND_MIN
    ? { ...item, input: 0, cache: item.input }
    : item;
}

function sumByDayAndModel(items) {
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

function aggregateByDayAndModel(items, tool) {
  return sortUsageRows(
    sumByDayAndModel(items).map((item) => ({
      date: item.date,
      tool,
      model: item.model,
      input_tokens: item.input,
      output_tokens: item.output,
      cache_tokens: item.cache,
      ...(Object.keys(item.hours).length > 0 ? { hours: item.hours } : {}),
    }))
  );
}

/**
 * Parses each file with `parseFile`, reusing `cache.prev` entries whose mtime and size are unchanged.
 * Records every parsed file in `cache.next` and the dates of re-parsed items in `cache.touched`.
 * @param {string[]} files
 * @param {string} tool
 * @param {{prev: object, next: object, touched: Set<string>} | undefined} cache
 * @param {(filePath: string) => Promise<Array<{date: string}>>} parseFile
 * @returns {Promise<Array<Array<object>>>} items per file
 */
async function parseFilesCached(files, tool, cache, parseFile) {
  const perFile = [];
  for (const filePath of files) {
    if (!cache) {
      perFile.push(await parseFile(filePath));
      continue;
    }
    let stat;
    try {
      stat = await fs.stat(filePath);
    } catch (err) {
      if (err && err.code === "ENOENT") continue;
      throw err;
    }
    // Tool prefix keeps entries apart if two log roots ever overlap.
    const key = `${tool}:${filePath}`;
    const hit = cache.prev[key];
    let items;
    if (
      hit &&
      hit.mtimeMs === stat.mtimeMs &&
      hit.size === stat.size &&
      Array.isArray(hit.items)
    ) {
      items = hit.items;
    } else {
      items = await parseFile(filePath);
      const oldItems = Array.isArray(hit?.items) ? hit.items : [];
      for (const item of [...oldItems, ...items]) cache.touched.add(item.date);
    }
    cache.next[key] = { mtimeMs: stat.mtimeMs, size: stat.size, items };
    perFile.push(items);
  }
  return perFile;
}

function claudeDedupeKey(entry, filePath, lineIndex) {
  const msgId = entry.message?.id;
  const reqId = entry.requestId;
  if (msgId || reqId) {
    return `${msgId ?? ""}:${reqId ?? ""}`;
  }
  if (entry.uuid) {
    return `uuid:${entry.uuid}`;
  }
  return `line:${filePath}:${lineIndex}`;
}

/**
 * Parses Claude Code JSONL logs under `root` into daily Europe/Zurich usage rows per model.
 * @param {string} [root]
 * @param {object} [cache] see parseFilesCached
 */
export async function parseClaudeLogs(root = defaultLogRoot(), cache) {
  const files = await collectFiles(root, (name) => name.endsWith(".jsonl"));
  if (files.length === 0) return [];

  // Per-file items keep their dedupe key: resumed sessions repeat messages across files.
  const merged = new Map();
  for (const items of await parseFilesCached(files, "claude-code", cache, parseClaudeFile)) {
    for (const item of items) {
      const prev = merged.get(item.key);
      if (!prev) {
        merged.set(item.key, { ...item });
      } else {
        prev.input = Math.max(prev.input, item.input);
        prev.output = Math.max(prev.output, item.output);
        prev.cacheCreate = Math.max(prev.cacheCreate, item.cacheCreate);
        prev.cacheRead = Math.max(prev.cacheRead, item.cacheRead);
      }
    }
  }

  return aggregateByDayAndModel(
    [...merged.values()].map((item) => ({
      date: item.date,
      hour: item.hour,
      model: item.model,
      input: item.input,
      output: item.output,
      cache: item.cacheCreate + item.cacheRead,
    })),
    "claude-code"
  );
}

async function parseClaudeFile(filePath) {
  const deduped = new Map();
  const lines = await readLinesSafe(filePath);
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i].trim();
    if (!raw) continue;

    let entry;
    try {
      entry = JSON.parse(raw);
    } catch {
      continue;
    }

    if (!entry || entry.type !== "assistant") continue;
    const date = toZurichDate(entry.timestamp);
    if (!date) continue;

    const model = entry.message?.model;
    if (typeof model !== "string" || !model || model === "<synthetic>") continue;

    const usage = entry.message?.usage;
    if (!usage || typeof usage !== "object") continue;

    const input = nonNegInt(usage.input_tokens);
    const output = nonNegInt(usage.output_tokens);
    const cacheCreate = nonNegInt(usage.cache_creation_input_tokens);
    const cacheRead = nonNegInt(usage.cache_read_input_tokens);

    const key = claudeDedupeKey(entry, filePath, i);
    const prev = deduped.get(key);
    if (!prev) {
      deduped.set(key, {
        date,
        hour: toZurichHour(entry.timestamp),
        model,
        input,
        output,
        cacheCreate,
        cacheRead,
      });
    } else {
      prev.input = Math.max(prev.input, input);
      prev.output = Math.max(prev.output, output);
      prev.cacheCreate = Math.max(prev.cacheCreate, cacheCreate);
      prev.cacheRead = Math.max(prev.cacheRead, cacheRead);
    }
  }

  return [...deduped].map(([key, item]) => ({ key, ...item }));
}

/**
 * Parses Antigravity transcript.jsonl logs under `root` into daily Europe/Zurich usage rows per model.
 * @param {string} [root]
 */
export async function parseAntigravityLogs(root = defaultAntigravityRoot(), cache) {
  const files = await collectFiles(root, (name) => name === "transcript.jsonl");
  if (files.length === 0) return [];

  // The dedupe key includes the file's own directory, so per-file sums stay exact.
  const perFile = await parseFilesCached(files, "antigravity", cache, async (filePath) => {
    const deduped = new Map();
    const lines = await readLinesSafe(filePath);
    const relDir = path.relative(root, path.dirname(filePath)) || ".";
    for (let i = 0; i < lines.length; i++) {
      const raw = lines[i].trim();
      if (!raw) continue;

      let entry;
      try {
        entry = JSON.parse(raw);
      } catch {
        continue;
      }

      if (!entry || entry.type !== "PLANNER_RESPONSE" || entry.status !== "DONE") {
        continue;
      }
      const date = toZurichDate(entry.created_at);
      if (!date) continue;

      const model = entry.model;
      if (typeof model !== "string" || !model || model === "<synthetic>") continue;

      const input = nonNegInt(entry.input_tokens);
      const output = nonNegInt(entry.output_tokens);
      const cache = nonNegInt(entry.cache_read_tokens);
      if (input === 0 && output === 0 && cache === 0) continue;

      const key =
        entry.step_index !== undefined && entry.step_index !== null
          ? `${relDir}:${entry.step_index}`
          : `line:${filePath}:${i}`;

      const prev = deduped.get(key);
      if (!prev) {
        deduped.set(key, { date, hour: toZurichHour(entry.created_at), model, input, output, cache });
      } else {
        prev.input = Math.max(prev.input, input);
        prev.output = Math.max(prev.output, output);
        prev.cache = Math.max(prev.cache, cache);
      }
    }
    return sumByDayAndModel([...deduped.values()].map(resendAsCache));
  });

  return aggregateByDayAndModel(perFile.flat(), "antigravity");
}

function dateFromCodexPath(filePath) {
  const match = filePath.match(/(\d{4})[\\/](\d{2})[\\/](\d{2})/);
  return match ? `${match[1]}-${match[2]}-${match[3]}` : null;
}

/**
 * Parses Codex CLI session JSONL logs under `root` into daily Europe/Zurich usage rows per model.
 * @param {string} [root]
 */
export async function parseCodexLogs(root = defaultCodexRoot(), cache) {
  const files = await collectFiles(root, (name) => name.endsWith(".jsonl"));
  if (files.length === 0) return [];

  // prevTotal is per file, so per-file sums are exact.
  const perFile = await parseFilesCached(files, "codex", cache, async (filePath) => {
    const items = [];
    const lines = await readLinesSafe(filePath);
    let currentModel = "codex-unknown";
    const prevTotal = { input: 0, output: 0, cached: 0 };
    const fallbackDate = dateFromCodexPath(filePath);

    for (let i = 0; i < lines.length; i++) {
      const raw = lines[i].trim();
      if (!raw) continue;

      let entry;
      try {
        entry = JSON.parse(raw);
      } catch {
        continue;
      }

      if (!entry || typeof entry !== "object") continue;

      if (
        (entry.type === "turn_context" || entry.type === "session_meta") &&
        typeof entry.payload?.model === "string" &&
        entry.payload.model
      ) {
        currentModel = entry.payload.model;
        continue;
      }

      if (entry.type !== "event_msg" || entry.payload?.type !== "token_count") {
        continue;
      }

      const date = toZurichDate(entry.timestamp) || fallbackDate;
      if (!date) continue;

      const info = entry.payload?.info;
      if (!info || typeof info !== "object") continue;

      let rawInput = 0;
      let output = 0;
      let cached = 0;

      if (info.total_token_usage && typeof info.total_token_usage === "object") {
        const curInput = nonNegInt(info.total_token_usage.input_tokens);
        const curOutput = nonNegInt(info.total_token_usage.output_tokens);
        const curCached = nonNegInt(info.total_token_usage.cached_input_tokens);

        rawInput = Math.max(0, curInput - prevTotal.input);
        output = Math.max(0, curOutput - prevTotal.output);
        cached = Math.max(0, curCached - prevTotal.cached);

        prevTotal.input = Math.max(prevTotal.input, curInput);
        prevTotal.output = Math.max(prevTotal.output, curOutput);
        prevTotal.cached = Math.max(prevTotal.cached, curCached);
      } else if (
        info.last_token_usage &&
        typeof info.last_token_usage === "object"
      ) {
        rawInput = nonNegInt(info.last_token_usage.input_tokens);
        output = nonNegInt(info.last_token_usage.output_tokens);
        cached = nonNegInt(info.last_token_usage.cached_input_tokens);
      } else {
        continue;
      }

      const input = Math.max(0, rawInput - cached);
      const cache = cached;
      if (input === 0 && output === 0 && cache === 0) continue;

      items.push({ date, hour: toZurichHour(entry.timestamp), model: currentModel, input, output, cache });
    }
    return sumByDayAndModel(items);
  });

  return aggregateByDayAndModel(perFile.flat(), "codex");
}

/**
 * Parses Grok Build session logs (updates.jsonl) under `root` into daily Europe/Zurich usage rows per model.
 * Every finished turn has its own `usage` (not cumulative), split per model; inputTokens includes the cached prefix.
 * @param {string} [root]
 * @param {object} [cache] see parseFilesCached
 */
export async function parseGrokLogs(root = defaultGrokRoot(), cache) {
  const files = await collectFiles(root, (name) => name === "updates.jsonl");
  if (files.length === 0) return [];

  const perFile = await parseFilesCached(files, "grok", cache, async (filePath) => {
    const deduped = new Map();
    const lines = await readLinesSafe(filePath);
    for (let i = 0; i < lines.length; i++) {
      const raw = lines[i].trim();
      if (!raw) continue;

      let entry;
      try {
        entry = JSON.parse(raw);
      } catch {
        continue;
      }

      const update = entry?.params?.update;
      if (update?.sessionUpdate !== "turn_completed" || !update.usage || typeof update.usage !== "object") {
        continue;
      }
      const ts =
        typeof entry.timestamp === "number" && Number.isFinite(entry.timestamp)
          ? new Date(entry.timestamp * 1000).toISOString()
          : null;
      const date = toZurichDate(ts);
      if (!date) continue;

      const perModel = Object.entries(update.usage.modelUsage ?? {}).filter(
        ([m, u]) => m && u && typeof u === "object"
      );
      const entries = perModel.length > 0 ? perModel : [["grok-unknown", update.usage]];
      const eventId = entry.params?._meta?.eventId;
      for (const [model, u] of entries) {
        const cache = nonNegInt(u.cachedReadTokens) + nonNegInt(u.cacheCreationTokens);
        const input = Math.max(0, nonNegInt(u.inputTokens) - cache);
        const output = nonNegInt(u.outputTokens);
        if (input === 0 && output === 0 && cache === 0) continue;
        const key = eventId ? `${eventId}:${model}` : `line:${i}:${model}`;
        const prev = deduped.get(key);
        if (!prev) {
          deduped.set(key, { date, hour: toZurichHour(ts), model, input, output, cache });
        } else {
          prev.input = Math.max(prev.input, input);
          prev.output = Math.max(prev.output, output);
          prev.cache = Math.max(prev.cache, cache);
        }
      }
    }
    return sumByDayAndModel([...deduped.values()]);
  });

  return aggregateByDayAndModel(perFile.flat(), "grok");
}

/**
 * Parses Claude Code, Antigravity, Codex and Grok Build logs and returns combined sorted rows.
 */
export async function parseAllLogs(opts = {}) {
  const [claudeRows, agRows, codexRows, grokRows] = await Promise.all([
    parseClaudeLogs(opts.claudeRoot ?? defaultLogRoot(), opts.cache),
    parseAntigravityLogs(opts.antigravityRoot ?? defaultAntigravityRoot(), opts.cache),
    parseCodexLogs(opts.codexRoot ?? defaultCodexRoot(), opts.cache),
    parseGrokLogs(opts.grokRoot ?? defaultGrokRoot(), opts.cache),
  ]);
  return sortUsageRows([...claudeRows, ...agRows, ...codexRows, ...grokRows]);
}
