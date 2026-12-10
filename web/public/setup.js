"use strict";

const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

function parseFlags(args) {
  const flags = {};
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (!arg.startsWith("--")) continue;
    const eq = arg.indexOf("=");
    if (eq !== -1) {
      flags[arg.slice(2, eq)] = arg.slice(eq + 1);
      continue;
    }
    const key = arg.slice(2);
    const next = args[i + 1];
    if (next !== undefined && !next.startsWith("--")) {
      flags[key] = next;
      i++;
    } else {
      flags[key] = true;
    }
  }
  return flags;
}

const LOTT_MJS = `#!/usr/bin/env node
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

function homeDir() {
  return process.env.HOME || os.homedir();
}

export function defaultLogRoot() {
  return path.join(homeDir(), ".claude", "projects");
}

export function configPath() {
  return (
    process.env.LOTT_CONFIG ||
    path.join(homeDir(), ".config", "lott", "config.json")
  );
}

async function loadConfig(filePath = configPath()) {
  try {
    const raw = await fs.readFile(filePath, "utf8");
    const parsed = JSON.parse(raw);
    if (
      !parsed ||
      typeof parsed.url !== "string" ||
      typeof parsed.anonKey !== "string" ||
      typeof parsed.token !== "string"
    ) {
      return null;
    }
    return { url: parsed.url, anonKey: parsed.anonKey, token: parsed.token };
  } catch (err) {
    if (err && err.code === "ENOENT") return null;
    throw err;
  }
}

async function collectJsonlFiles(dir) {
  let entries;
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch (err) {
    if (err && (err.code === "ENOENT" || err.code === "ENOTDIR")) return [];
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
  if (msgId || reqId) return \`\${msgId ?? ""}:\${reqId ?? ""}\`;
  if (entry.uuid) return \`uuid:\${entry.uuid}\`;
  return \`line:\${filePath}:\${lineIndex}\`;
}

export async function parseClaudeLogs(root = defaultLogRoot()) {
  const files = await collectJsonlFiles(root);
  if (files.length === 0) return [];

  const deduped = new Map();
  for (const filePath of files) {
    let content;
    try {
      content = await fs.readFile(filePath, "utf8");
    } catch (err) {
      if (err && err.code === "ENOENT") continue;
      throw err;
    }

    const lines = content.split("\\n");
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
      if (!/^\\d{4}-\\d{2}-\\d{2}$/.test(date)) continue;

      const input = nonNegInt(usage.input_tokens);
      const output = nonNegInt(usage.output_tokens);
      const cacheCreate = nonNegInt(usage.cache_creation_input_tokens);
      const cacheRead = nonNegInt(usage.cache_read_input_tokens);

      const key = dedupeKey(entry, filePath, i);
      const prev = deduped.get(key);
      if (!prev) {
        deduped.set(key, { date, model, input, output, cacheCreate, cacheRead });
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
    const bucketKey = \`\${item.date}\\0\${item.model}\`;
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

async function syncUsage({ rows, cfg, dryRun = false, log = console.log }) {
  if (dryRun) {
    log(JSON.stringify(rows, null, 2));
    return { sent: 0 };
  }

  const endpoint = \`\${cfg.url.replace(/\\/+$/, "")}/rest/v1/rpc/upload_usage\`;
  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: cfg.anonKey,
      Authorization: \`Bearer \${cfg.anonKey}\`,
    },
    body: JSON.stringify({ p_token: cfg.token, p_rows: rows }),
  });

  if (!res.ok) {
    const bodyText = await res.text();
    throw new Error(\`Upload fehlgeschlagen (HTTP \${res.status}): \${bodyText || "Unbekannter Fehler"}\`);
  }

  let sent = rows.length;
  try {
    const parsed = await res.json();
    if (typeof parsed === "number" && Number.isFinite(parsed)) sent = parsed;
  } catch {
    // Keep rows.length
  }
  return { sent };
}

function parseArgs(args) {
  const flags = {};
  for (const arg of args) {
    if (arg.startsWith("--")) flags[arg.slice(2)] = true;
  }
  return flags;
}

async function runReport() {
  const rows = await parseClaudeLogs(process.env.LOTT_LOG_ROOT || defaultLogRoot());
  if (rows.length === 0) {
    console.log("keine Logs gefunden");
    return;
  }
  for (const row of rows) {
    console.log(\`\${row.date}  \${row.model}  \${row.input_tokens}/\${row.output_tokens}/\${row.cache_tokens}\`);
  }
}

async function runSync(args) {
  const flags = parseArgs(args);
  const dryRun = Boolean(flags["dry-run"]);
  const quiet = Boolean(flags.quiet);

  try {
    const cfg = await loadConfig();
    if (!cfg) {
      if (!quiet) {
        console.error("Konfiguration fehlt.");
        process.exitCode = 1;
      }
      return;
    }

    const rows = await parseClaudeLogs(process.env.LOTT_LOG_ROOT || defaultLogRoot());
    const result = await syncUsage({
      rows,
      cfg,
      dryRun,
      log: quiet ? () => {} : console.log,
    });
    if (!quiet && !dryRun) {
      console.log(\`\${result.sent} Zeilen synchronisiert\`);
    }
  } catch (err) {
    if (quiet) {
      process.exitCode = 0;
      return;
    }
    console.error(err?.message || String(err));
    process.exitCode = 1;
  }
}

async function main() {
  const [command, ...rest] = process.argv.slice(2);
  if (command === "report" || !command) {
    await runReport();
    return;
  }
  if (command === "sync") {
    await runSync(rest);
    return;
  }
  console.error(\`Unbekannter Befehl: \${command}\`);
  process.exitCode = 1;
}

main().catch((err) => {
  if (process.argv.includes("--quiet")) {
    process.exitCode = 0;
    return;
  }
  console.error(err?.message || String(err));
  process.exitCode = 1;
});
`;

function hasHookCommand(entries, command) {
  if (!Array.isArray(entries)) return false;
  return entries.some(
    (entry) =>
      entry &&
      Array.isArray(entry.hooks) &&
      entry.hooks.some(
        (hook) => hook && hook.type === "command" && hook.command === command
      )
  );
}

function installHooks(settingsPath, command) {
  let rawExisting = null;
  let settings = {};

  if (fs.existsSync(settingsPath)) {
    rawExisting = fs.readFileSync(settingsPath, "utf8");
    const trimmed = rawExisting.trim();
    const parsed = trimmed ? JSON.parse(trimmed) : {};
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error(`Ungültiges JSON-Objekt in ${settingsPath}`);
    }
    settings = parsed;
  }

  const hooks =
    settings.hooks && typeof settings.hooks === "object" && !Array.isArray(settings.hooks)
      ? settings.hooks
      : {};
  const nextHooks = { ...hooks };
  let changed = false;

  for (const eventName of ["Stop", "SessionEnd"]) {
    const existing = Array.isArray(hooks[eventName]) ? hooks[eventName] : [];
    if (!hasHookCommand(existing, command)) {
      nextHooks[eventName] = [
        ...existing,
        { hooks: [{ type: "command", command }] },
      ];
      changed = true;
    }
  }

  if (!changed) return "exists";

  if (rawExisting !== null) {
    fs.writeFileSync(`${settingsPath}.bak`, rawExisting, "utf8");
  }

  const next = { ...settings, hooks: nextHooks };
  fs.mkdirSync(path.dirname(settingsPath), { recursive: true });
  fs.writeFileSync(settingsPath, `${JSON.stringify(next, null, 2)}\n`, "utf8");
  return "added";
}

function main() {
  const flags = parseFlags(process.argv.slice(2));
  const url = typeof flags.url === "string" ? flags.url.trim() : "";
  const anonKey = typeof flags.key === "string" ? flags.key.trim() : "";
  const token = typeof flags.token === "string" ? flags.token.trim() : "";
  const skipSync = Boolean(flags["skip-sync"]);

  if (!url || !anonKey || !token) {
    console.error("Verwendung: setup.js --url <url> --key <key> --token <token>");
    process.exit(1);
  }

  const home = process.env.HOME || os.homedir();
  const lottDir = path.join(home, ".config", "lott");
  const scriptPath = path.join(lottDir, "lott.mjs");
  const cfgPath = process.env.LOTT_CONFIG || path.join(lottDir, "config.json");
  const settingsPath = path.join(home, ".claude", "settings.json");

  fs.mkdirSync(lottDir, { recursive: true, mode: 0o700 });
  fs.writeFileSync(scriptPath, LOTT_MJS, { encoding: "utf8", mode: 0o700 });
  fs.chmodSync(scriptPath, 0o700);

  fs.mkdirSync(path.dirname(cfgPath), { recursive: true, mode: 0o700 });
  fs.writeFileSync(
    cfgPath,
    `${JSON.stringify({ url, anonKey, token }, null, 2)}\n`,
    { encoding: "utf8", mode: 0o600 }
  );
  fs.chmodSync(cfgPath, 0o600);

  const quotedScript = scriptPath.includes(" ")
    ? JSON.stringify(scriptPath)
    : scriptPath;
  const hookCommand = `node ${quotedScript} sync --quiet`;
  const hookStatus = installHooks(settingsPath, hookCommand);

  console.log(`Sync-Skript gespeichert unter ${scriptPath}`);
  console.log(
    hookStatus === "added"
      ? `Auto-Sync Hooks (Stop + SessionEnd) installiert in ${settingsPath}`
      : `Auto-Sync Hooks bereits vorhanden in ${settingsPath}`
  );

  if (!skipSync) {
    execFileSync(process.execPath, [scriptPath, "sync"], { stdio: "inherit" });
  }
}

main();
