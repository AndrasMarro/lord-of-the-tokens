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
  return process.env.LOTT_LOG_ROOT || path.join(homeDir(), ".claude", "projects");
}

export function defaultAntigravityRoot() {
  return (
    process.env.LOTT_ANTIGRAVITY_ROOT ||
    path.join(homeDir(), ".gemini", "antigravity", "brain")
  );
}

export function defaultCodexRoot() {
  return process.env.LOTT_CODEX_ROOT || path.join(homeDir(), ".codex", "sessions");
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

async function collectFiles(dir, predicate) {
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
      files.push(...(await collectFiles(fullPath, predicate)));
    } else if (entry.isFile() && predicate(entry.name)) {
      files.push(fullPath);
    }
  }
  return files;
}

async function readLinesSafe(filePath) {
  try {
    return (await fs.readFile(filePath, "utf8")).split("\\n");
  } catch (err) {
    if (err && err.code === "ENOENT") return [];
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

function toZurichDate(ts) {
  if (typeof ts !== "string" || ts.length < 10) return null;
  if (/^\\d{4}-\\d{2}-\\d{2}$/.test(ts)) return ts;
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
    const bucketKey = \`\${item.date}\\0\${item.model}\`;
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
  if (msgId || reqId) return \`\${msgId ?? ""}:\${reqId ?? ""}\`;
  if (entry.uuid) return \`uuid:\${entry.uuid}\`;
  return \`line:\${filePath}:\${lineIndex}\`;
}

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
        deduped.set(key, { date, model, input, output, cacheCreate, cacheRead });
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
      if (!entry || entry.type !== "PLANNER_RESPONSE" || entry.status !== "DONE") continue;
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
          ? \`\${relDir}:\${entry.step_index}\`
          : \`line:\${filePath}:\${i}\`;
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
  const match = filePath.match(/(\\d{4})[\\\\/](\\d{2})[\\\\/](\\d{2})/);
  return match ? \`\${match[1]}-\${match[2]}-\${match[3]}\` : null;
}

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

      if (entry.type !== "event_msg" || entry.payload?.type !== "token_count") continue;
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
      } else if (info.last_token_usage && typeof info.last_token_usage === "object") {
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

export async function parseAllLogs() {
  const [claudeRows, agRows, codexRows] = await Promise.all([
    parseClaudeLogs(),
    parseAntigravityLogs(),
    parseCodexLogs(),
  ]);
  return sortUsageRows([...claudeRows, ...agRows, ...codexRows]);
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
  const rows = await parseAllLogs();
  if (rows.length === 0) {
    console.log("keine Logs gefunden");
    return;
  }
  for (const row of rows) {
    console.log(\`\${row.date}  \${row.tool}  \${row.model}  \${row.input_tokens}/\${row.output_tokens}/\${row.cache_tokens}\`);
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

    const rows = await parseAllLogs();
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

function escapeXml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function installBackgroundScheduler(home, scriptPath) {
  const platform = process.platform;
  if (platform === "darwin") {
    const launchAgentsDir = path.join(home, "Library", "LaunchAgents");
    const plistPath = path.join(launchAgentsDir, "com.lordofthetokens.sync.plist");
    const plist = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  <string>com.lordofthetokens.sync</string>
  <key>ProgramArguments</key>
  <array>
    <string>${escapeXml(process.execPath)}</string>
    <string>${escapeXml(scriptPath)}</string>
    <string>sync</string>
    <string>--quiet</string>
  </array>
  <key>StartInterval</key>
  <integer>60</integer>
  <key>RunAtLoad</key>
  <true/>
</dict>
</plist>
`;
    fs.mkdirSync(launchAgentsDir, { recursive: true });
    fs.writeFileSync(plistPath, plist, "utf8");
    try {
      execFileSync("launchctl", ["unload", plistPath], { stdio: "ignore" });
    } catch {
      // Ignore if not currently loaded
    }
    try {
      execFileSync("launchctl", ["load", plistPath], { stdio: "ignore" });
      return `launchd (alle 60s) aktiv: ${plistPath}`;
    } catch {
      return `LaunchAgent geschrieben: ${plistPath}`;
    }
  }

  if (platform === "linux") {
    const quotedNode = process.execPath.includes(" ")
      ? JSON.stringify(process.execPath)
      : process.execPath;
    const quotedScript = scriptPath.includes(" ")
      ? JSON.stringify(scriptPath)
      : scriptPath;
    const marker = "# lott-auto-sync";
    const line = `* * * * * ${quotedNode} ${quotedScript} sync --quiet ${marker}`;
    try {
      let existing = "";
      try {
        existing = execFileSync("crontab", ["-l"], { encoding: "utf8" });
      } catch {
        existing = "";
      }
      const filtered = existing
        .split("\n")
        .filter((l) => l.trim() && !l.includes(marker));
      filtered.push(line);
      execFileSync("crontab", ["-"], { input: `${filtered.join("\n")}\n` });
      return "Cron-Job (alle 60s) eingerichtet";
    } catch {
      return null;
    }
  }

  return null;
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

  console.log(`Sync-Skript (Claude Code, Antigravity & Codex) gespeichert unter ${scriptPath}`);
  console.log(
    hookStatus === "added"
      ? `Claude-Code-Hooks (Stop + SessionEnd) installiert in ${settingsPath}`
      : `Claude-Code-Hooks bereits vorhanden in ${settingsPath}`
  );

  if (!skipSync && process.env.LOTT_SKIP_SCHEDULER !== "1") {
    const schedMsg = installBackgroundScheduler(home, scriptPath);
    if (schedMsg) console.log(schedMsg);
  }

  if (!skipSync) {
    execFileSync(process.execPath, [scriptPath, "sync"], { stdio: "inherit" });
  }
}

main();
