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

async function collectJsonlFiles(dir) {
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
      files.push(...(await collectJsonlFiles(fullPath)));
    } else if (entry.isFile() && entry.name.endsWith(".jsonl")) {
      files.push(fullPath);
    }
  }
  return files;
}

function nonNegInt(value) {
  return typeof value === "number" && Number.isFinite(value) && value >= 0
    ? Math.trunc(value)
    : 0;
}

function dedupeKey(entry, filePath, lineIndex) {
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
 * Parses Claude Code JSONL logs under `root` into daily UTC usage rows per model.
 * @param {string} [root]
 * @returns {Promise<Array<{date: string, tool: "claude-code", model: string, input_tokens: number, output_tokens: number, cache_tokens: number}>>}
 */
export async function parseClaudeLogs(root = defaultLogRoot()) {
  const files = await collectJsonlFiles(root);
  if (files.length === 0) {
    return [];
  }

  const deduped = new Map();

  for (const filePath of files) {
    let content;
    try {
      content = await fs.readFile(filePath, "utf8");
    } catch (err) {
      if (err && err.code === "ENOENT") {
        continue;
      }
      throw err;
    }

    const lines = content.split("\n");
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
      if (typeof entry.timestamp !== "string" || entry.timestamp.length < 10) continue;

      const model = entry.message?.model;
      if (typeof model !== "string" || !model || model === "<synthetic>") continue;

      const usage = entry.message?.usage;
      if (!usage || typeof usage !== "object") continue;

      const date = entry.timestamp.slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;

      const input = nonNegInt(usage.input_tokens);
      const output = nonNegInt(usage.output_tokens);
      const cacheCreate = nonNegInt(usage.cache_creation_input_tokens);
      const cacheRead = nonNegInt(usage.cache_read_input_tokens);

      const key = dedupeKey(entry, filePath, i);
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

  const buckets = new Map();
  for (const item of deduped.values()) {
    const bucketKey = `${item.date}\0${item.model}`;
    const existing = buckets.get(bucketKey);
    const cache = item.cacheCreate + item.cacheRead;
    if (!existing) {
      buckets.set(bucketKey, {
        date: item.date,
        tool: "claude-code",
        model: item.model,
        input_tokens: item.input,
        output_tokens: item.output,
        cache_tokens: cache,
      });
    } else {
      existing.input_tokens += item.input;
      existing.output_tokens += item.output;
      existing.cache_tokens += cache;
    }
  }

  return [...buckets.values()].sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? -1 : 1;
    if (a.model !== b.model) return a.model < b.model ? -1 : 1;
    return 0;
  });
}
