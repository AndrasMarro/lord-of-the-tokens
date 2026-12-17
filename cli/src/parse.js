import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {
  CLAUDE_FIELDS,
  USAGE_FIELDS,
  aggregateByDayAndModel,
  createCodexState,
  dateFromPath,
  isUsageLog,
  parseAntigravityEntry,
  parseClaudeEntry,
  parseCodexEntry,
  parseGrokEntries,
  resendAsCache,
  sortUsageRows,
  sumByDayAndModel,
  toZurichDate,
  toZurichHour,
  upsertMax,
} from "../../shared/parseCore.js";

export { toZurichDate, toZurichHour };

/** Returns the default root directory where Claude Code stores project JSONL logs. */
export function defaultLogRoot() {
  return path.join(os.homedir(), ".claude", "projects");
}

/** Returns the default root directory where Antigravity stores conversation transcripts. */
export function defaultAntigravityRoot() {
  return (
    process.env.LOTT_ANTIGRAVITY_ROOT ||
    path.join(os.homedir(), ".gemini", "antigravity", "brain")
  );
}

/** Returns the default root directory where Codex CLI stores session JSONL logs. */
export function defaultCodexRoot() {
  return (
    process.env.LOTT_CODEX_ROOT ||
    path.join(os.homedir(), ".codex", "sessions")
  );
}

/** Returns the default root directory where Grok Build stores its sessions. */
export function defaultGrokRoot() {
  return (
    process.env.LOTT_GROK_ROOT ||
    path.join(process.env.GROK_HOME || path.join(os.homedir(), ".grok"), "sessions")
  );
}

export async function collectFiles(dir, predicate, skipDir = null) {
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
      if (!skipDir || !skipDir(entry.name, fullPath)) {
        files.push(...(await collectFiles(fullPath, predicate, skipDir)));
      }
    } else if (entry.isFile() && predicate(entry.name, fullPath)) {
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
    if (err && err.code === "ENOENT") return [];
    throw err;
  }
}

async function forEachJsonLine(filePath, fn) {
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
    if (entry && typeof entry === "object") fn(entry, i);
  }
}

/**
 * Parses each file with `parseFile`, reusing `cache.prev` entries whose mtime and size are unchanged.
 * Records every parsed file in `cache.next` and the dates of re-parsed items in `cache.touched`.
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
    if (hit && hit.mtimeMs === stat.mtimeMs && hit.size === stat.size && Array.isArray(hit.items)) {
      items = hit.items;
    } else {
      items = await parseFile(filePath);
      cache.dirty = true;
      const oldItems = Array.isArray(hit?.items) ? hit.items : [];
      for (const item of [...oldItems, ...items]) cache.touched.add(item.date);
    }
    cache.next[key] = { mtimeMs: stat.mtimeMs, size: stat.size, items };
    perFile.push(items);
  }
  return perFile;
}

/** Parses Claude Code JSONL logs under `root` into daily Europe/Zurich usage rows per model. */
export async function parseClaudeLogs(root = defaultLogRoot(), cache) {
  const files = await collectFiles(root, (name) => name.endsWith(".jsonl"));
  if (files.length === 0) return [];

  // Per-file items keep their dedupe key: resumed sessions repeat messages across files.
  const merged = new Map();
  for (const items of await parseFilesCached(files, "claude-code", cache, parseClaudeFile)) {
    for (const item of items) upsertMax(merged, item.key, item, CLAUDE_FIELDS);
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
    "claude-code",
  );
}

async function parseClaudeFile(filePath) {
  const deduped = new Map();
  await forEachJsonLine(filePath, (entry, i) => {
    const parsed = parseClaudeEntry(entry, filePath, i);
    if (parsed) upsertMax(deduped, parsed.key, parsed, CLAUDE_FIELDS);
  });
  return [...deduped.values()];
}

/** Parses Antigravity transcript.jsonl logs under `root` into daily Europe/Zurich usage rows per model. */
export async function parseAntigravityLogs(root = defaultAntigravityRoot(), cache) {
  const files = await collectFiles(
    root,
    (name, fullPath) => name === "transcript.jsonl" && isUsageLog(path.relative(root, fullPath)),
    (dirName) => dirName === "chunks",
  );
  if (files.length === 0) return [];

  // The dedupe key includes the file's own directory, so per-file sums stay exact.
  const perFile = await parseFilesCached(files, "antigravity", cache, async (filePath) => {
    const deduped = new Map();
    const relDir = path.relative(root, path.dirname(filePath)) || ".";
    await forEachJsonLine(filePath, (entry, i) => {
      const parsed = parseAntigravityEntry(entry, relDir, filePath, i);
      if (parsed) upsertMax(deduped, parsed.key, parsed, USAGE_FIELDS);
    });
    return sumByDayAndModel([...deduped.values()].map(resendAsCache));
  });

  return aggregateByDayAndModel(perFile.flat(), "antigravity");
}

/** Parses Codex CLI session JSONL logs under `root` into daily Europe/Zurich usage rows per model. */
export async function parseCodexLogs(root = defaultCodexRoot(), cache) {
  const files = await collectFiles(root, (name) => name.endsWith(".jsonl"));
  if (files.length === 0) return [];

  // prevTotal is per file, so per-file sums are exact.
  const perFile = await parseFilesCached(files, "codex", cache, async (filePath) => {
    const items = [];
    const state = createCodexState();
    const fallbackDate = dateFromPath(filePath);
    await forEachJsonLine(filePath, (entry) => {
      const parsed = parseCodexEntry(entry, state, fallbackDate);
      if (parsed) items.push(parsed);
    });
    return sumByDayAndModel(items);
  });

  return aggregateByDayAndModel(perFile.flat(), "codex");
}

/** Parses Grok Build session logs (updates.jsonl) under `root` into daily Europe/Zurich usage rows per model. */
export async function parseGrokLogs(root = defaultGrokRoot(), cache) {
  const files = await collectFiles(root, (name) => name === "updates.jsonl");
  if (files.length === 0) return [];

  const perFile = await parseFilesCached(files, "grok", cache, async (filePath) => {
    const deduped = new Map();
    await forEachJsonLine(filePath, (entry, i) => {
      for (const parsed of parseGrokEntries(entry, filePath, i)) {
        upsertMax(deduped, parsed.key, parsed, USAGE_FIELDS);
      }
    });
    return sumByDayAndModel([...deduped.values()]);
  });

  return aggregateByDayAndModel(perFile.flat(), "grok");
}

/** Parses Claude Code, Antigravity, Codex and Grok Build logs and returns combined sorted rows. */
export async function parseAllLogs(opts = {}) {
  const [claudeRows, agRows, codexRows, grokRows] = await Promise.all([
    parseClaudeLogs(opts.claudeRoot ?? defaultLogRoot(), opts.cache),
    parseAntigravityLogs(opts.antigravityRoot ?? defaultAntigravityRoot(), opts.cache),
    parseCodexLogs(opts.codexRoot ?? defaultCodexRoot(), opts.cache),
    parseGrokLogs(opts.grokRoot ?? defaultGrokRoot(), opts.cache),
  ]);
  return sortUsageRows([...claudeRows, ...agRows, ...codexRows, ...grokRows]);
}
