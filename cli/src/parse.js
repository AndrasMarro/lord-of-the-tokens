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

async function collectFiles(dir, predicate) {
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

function sortUsageRows(rows) {
  return rows.sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? -1 : 1;
    if (a.tool !== b.tool) return a.tool < b.tool ? -1 : 1;
    if (a.model !== b.model) return a.model < b.model ? -1 : 1;
    return 0;
  });
}

function aggregateByDayAndModel(items, tool) {
  const buckets = new Map();
  for (const item of items) {
    const bucketKey = `${item.date}\0${item.model}`;
    const existing = buckets.get(bucketKey);
    if (!existing) {
      buckets.set(bucketKey, {
        date: item.date,
        tool,
        model: item.model,
        input_tokens: item.input,
        output_tokens: item.output,
        cache_tokens: item.cache,
      });
    } else {
      existing.input_tokens += item.input;
      existing.output_tokens += item.output;
      existing.cache_tokens += item.cache;
    }
  }
  return sortUsageRows([...buckets.values()]);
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
 */
export async function parseClaudeLogs(root = defaultLogRoot()) {
  const files = await collectFiles(root, (name) => name.endsWith(".jsonl"));
  if (files.length === 0) return [];

  const deduped = new Map();
  for (const filePath of files) {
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
  }

  return aggregateByDayAndModel(
    [...deduped.values()].map((item) => ({
      date: item.date,
      model: item.model,
      input: item.input,
      output: item.output,
      cache: item.cacheCreate + item.cacheRead,
    })),
    "claude-code"
  );
}

/**
 * Parses Antigravity transcript.jsonl logs under `root` into daily Europe/Zurich usage rows per model.
 * @param {string} [root]
 */
export async function parseAntigravityLogs(root = defaultAntigravityRoot()) {
  const files = await collectFiles(root, (name) => name === "transcript.jsonl");
  if (files.length === 0) return [];

  const deduped = new Map();
  for (const filePath of files) {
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
        deduped.set(key, { date, model, input, output, cache });
      } else {
        prev.input = Math.max(prev.input, input);
        prev.output = Math.max(prev.output, output);
        prev.cache = Math.max(prev.cache, cache);
      }
    }
  }

  return aggregateByDayAndModel([...deduped.values()], "antigravity");
}

function dateFromCodexPath(filePath) {
  const match = filePath.match(/(\d{4})[\\/](\d{2})[\\/](\d{2})/);
  return match ? `${match[1]}-${match[2]}-${match[3]}` : null;
}

/**
 * Parses Codex CLI session JSONL logs under `root` into daily Europe/Zurich usage rows per model.
 * @param {string} [root]
 */
export async function parseCodexLogs(root = defaultCodexRoot()) {
  const files = await collectFiles(root, (name) => name.endsWith(".jsonl"));
  if (files.length === 0) return [];

  const items = [];
  for (const filePath of files) {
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

      items.push({ date, model: currentModel, input, output, cache });
    }
  }

  return aggregateByDayAndModel(items, "codex");
}

/**
 * Parses Claude Code, Antigravity, and Codex logs and returns combined sorted rows.
 */
export async function parseAllLogs(opts = {}) {
  const [claudeRows, agRows, codexRows] = await Promise.all([
    parseClaudeLogs(opts.claudeRoot ?? defaultLogRoot()),
    parseAntigravityLogs(opts.antigravityRoot ?? defaultAntigravityRoot()),
    parseCodexLogs(opts.codexRoot ?? defaultCodexRoot()),
  ]);
  return sortUsageRows([...claudeRows, ...agRows, ...codexRows]);
}
