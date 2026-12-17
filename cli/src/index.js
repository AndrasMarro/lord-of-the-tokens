#!/usr/bin/env node
import os from "node:os";
import path from "node:path";
import fs from "node:fs/promises";
import {
  clearLastError,
  configPath,
  errorLogPath,
  loadConfig,
  saveConfig,
  writeLastError,
} from "./config.js";
import { clearCache, isCacheDirty, loadCache, saveCache } from "./cache.js";
import { hookCommand, hookInstalled, installHook, installScheduler, installStatusLine, statuslineCommand } from "./init.js";
import { latestCodexLimits, loadLimits, formatLimits, notify, saveLimits, statusLine, statusUpdate } from "./limits.js";
import {
  defaultAntigravityRoot,
  defaultCodexRoot,
  defaultGrokRoot,
  defaultLogRoot,
  parseAllLogs,
} from "./parse.js";
import { todayZurichDate } from "../../shared/parseCore.js";
import { briefLine } from "./brief.js";
import { dailyData, dailyJson, formatDaily, wantsColor } from "./daily.js";
import { formatReport } from "./report.js";
import { syncUsage } from "./sync.js";
import { CLI_VERSION, detectCliLang } from "./version.js";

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

async function collectUsageRows(cache) {
  return parseAllLogs({
    cache,
    claudeRoot: process.env.LOTT_LOG_ROOT || defaultLogRoot(),
    antigravityRoot:
      process.env.LOTT_ANTIGRAVITY_ROOT || defaultAntigravityRoot(),
    codexRoot: process.env.LOTT_CODEX_ROOT || defaultCodexRoot(),
    grokRoot: process.env.LOTT_GROK_ROOT || defaultGrokRoot(),
  });
}

async function runReport(args) {
  const flags = parseFlags(args);
  // Read-only: saving here would hide changed files from the next sync's upload.
  const cache = await loadCache({ full: Boolean(flags.full) });
  const rows = await collectUsageRows(cache);
  console.log(formatReport(rows, { lang: detectCliLang(flags) }));
}

async function runDaily(args) {
  const flags = parseFlags(args);
  const date = flags.date === undefined ? todayZurichDate() : flags.date;
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) {
    console.error("Verwendung: lott daily [--week] [--json] [--no-color] [--lang de|en] [--date JJJJ-MM-TT]");
    process.exitCode = 1;
    return;
  }
  // Read-only like report: never saves the cache.
  const rows = await collectUsageRows(await loadCache({ full: Boolean(flags.full) }));
  const opts = { date, week: Boolean(flags.week) };
  console.log(flags.json ? dailyJson(rows, opts) : formatDaily(rows, { ...opts, color: wantsColor(flags), lang: detectCliLang(flags) }));
}

/** One plain line (limits, today) for the desktop plugin and status lines. Reads local files only; prints nothing when there is nothing. */
async function runBrief() {
  const rows = await collectUsageRows(await loadCache({}));
  const day = dailyData(rows, { date: todayZurichDate() });
  const line = briefLine({ claude: await loadLimits(), codex: await latestCodexLimits(), today: day.total.score, usd: day.usd }, Math.floor(Date.now() / 1000));
  if (line) console.log(line);
}

async function runLogin(args) {
  const flags = parseFlags(args);
  const url = typeof flags.url === "string" ? flags.url.trim() : "";
  const anonKey = typeof flags.key === "string" ? flags.key.trim() : "";
  const rawToken =
    typeof flags.token === "string" ? flags.token : (process.env.LOTT_TOKEN ?? "");
  const token = rawToken.trim();

  if (!url || !anonKey || !token) {
    console.error("Verwendung: LOTT_TOKEN=<token> lott login --url <url> --key <key>");
    process.exitCode = 1;
    return false;
  }

  const target = configPath();
  await saveConfig({ url, anonKey, token }, target);
  // A new account or server has none of our rows yet: next sync uploads everything.
  await clearCache();
  console.log(`Konfiguration gespeichert unter ${target}`);
  return true;
}

async function runSync(args) {
  const flags = parseFlags(args);
  const dryRun = Boolean(flags["dry-run"]);
  const quiet = Boolean(flags.quiet);
  const full = Boolean(flags.full);

  try {
    const cfg = await loadConfig();
    if (!cfg) {
      throw new Error("erst `lott login` ausführen");
    }

    const cache = await loadCache({ full });
    const allRows = await collectUsageRows(cache);
    // Rows are full day totals and upload_usage never lowers a value, so resending a day is safe.
    const rows = full ? allRows : allRows.filter((row) => cache.touched.has(row.date));
    const result =
      rows.length === 0 && !dryRun
        ? { sent: 0 }
        : await syncUsage({ rows, cfg, dryRun, log: quiet ? () => {} : console.log });
    // Only after a successful upload, and only when the cache actually changed (skip idle 60s rewrites).
    if (!dryRun && isCacheDirty(cache)) await saveCache(cache);

    if (!quiet && !dryRun) {
      console.log(`${result.sent} Zeilen synchronisiert`);
    }
    if (!dryRun) await clearLastError();
  } catch (err) {
    if (quiet) {
      // Hooks and timers must not fail loudly; leave a trace instead.
      await writeLastError(err?.message || String(err));
      return;
    }
    console.error(err?.message || String(err));
    process.exitCode = 1;
  }
}

// argv[1] is the script Node was started with: lott.mjs when installed by setup.js.
async function runInit(entryPath = process.argv[1], flags = {}) {
  const settingsPath = claudeSettingsPath();
  const result = await installHook(settingsPath, hookCommand(entryPath));
  if (result === "exists") {
    console.log(`SessionEnd-Hook bereits vorhanden in ${settingsPath}`);
  } else {
    console.log(`SessionEnd-Hook installiert in ${settingsPath}`);
  }
  if (flags.statusline) {
    const status = await installStatusLine(settingsPath, statuslineCommand(entryPath));
    console.log(
      status === "other"
        ? `Status-Zeile: In ${settingsPath} ist schon eine andere gesetzt, sie bleibt unverändert. Eigene Zeile: lott statusline liest das JSON von Claude Code (stdin).`
        : status === "exists"
          ? "Status-Zeile bereits eingerichtet."
          : "Status-Zeile eingerichtet: zeigt deine Limits und merkt sich den Stand für lott limits."
    );
  }
}

// Called by Claude Code's statusLine with a JSON object on stdin. Must never fail loudly: output counts only on exit 0.
async function runStatusline() {
  if (process.stdin.isTTY) {
    console.log("Wird von Claude Code aufgerufen (JSON auf stdin). Einrichten: lott init --statusline");
    return;
  }
  try {
    let raw = "";
    for await (const chunk of process.stdin) raw += chunk;
    let status = {};
    try {
      status = JSON.parse(raw);
    } catch {
      // no JSON: treat as no data
    }
    const now = Math.floor(Date.now() / 1000);
    const { state, notify: resets } = statusUpdate(await loadLimits(), status, now);
    await saveLimits(state);
    for (const label of resets) notify("Lord of the Tokens", label === "5 h" ? "Dein 5-Stunden-Limit ist zurückgesetzt." : "Dein Wochen-Limit ist zurückgesetzt.");
    const line = statusLine(state.windows, now, true, state.session);
    if (line) console.log(line);
  } catch {
    // leave the status line blank
  }
}

async function runLimits(args) {
  const flags = parseFlags(args);
  const claude = await loadLimits();
  const codex = await latestCodexLimits();
  if (flags.json) {
    console.log(JSON.stringify({ claude, codex }, null, 2));
    return;
  }
  console.log(formatLimits({ claude, codex }, Math.floor(Date.now() / 1000), { color: wantsColor(flags), lang: detectCliLang(flags) }));
}

function claudeSettingsPath() {
  return path.join(os.homedir(), ".claude", "settings.json");
}

async function runStatus() {
  const cfg = await loadConfig();
  console.log(`Konfiguration: ${cfg ? `${configPath()} (${cfg.url})` : "fehlt, erst `lott login` ausführen"}`);
  const hook = await hookInstalled(claudeSettingsPath(), hookCommand(process.argv[1]));
  console.log(`SessionEnd-Hook: ${hook ? "installiert" : "fehlt, `lott init` ausführen"}`);
  const lastError = await fs.readFile(errorLogPath(), "utf8").catch(() => "");
  console.log(`Letzter Fehler: ${lastError.trim() || "keiner"}`);
  if (!cfg || !hook || lastError) process.exitCode = 1;
}

async function runSetup(args) {
  if (!(await runLogin(args))) return;
  await runInit();
  const skipSync = Boolean(parseFlags(args)["skip-sync"]);
  if (skipSync) return;
  // Run the initial sync before starting the scheduler so launchd's RunAtLoad cannot race ahead and make this print 0.
  await runSync([]);
  if (process.env.LOTT_SKIP_SCHEDULER !== "1") {
    const status = await installScheduler(process.argv[1]);
    if (status) console.log(status);
  }
}

const COMMANDS = {
  report: (rest) => runReport(rest),
  daily: (rest) => runDaily(rest),
  brief: () => runBrief(),
  login: (rest) => runLogin(rest),
  sync: (rest) => runSync(rest),
  init: (rest) => runInit(process.argv[1], parseFlags(rest)),
  statusline: () => runStatusline(),
  limits: (rest) => runLimits(rest),
  status: () => runStatus(),
  setup: (rest) => runSetup(rest),
  version: () => console.log(`lott ${CLI_VERSION}`),
  "--version": () => console.log(`lott ${CLI_VERSION}`),
  "-v": () => console.log(`lott ${CLI_VERSION}`),
};

async function main() {
  const [command, ...rest] = process.argv.slice(2);
  const handler = COMMANDS[command || "report"];
  if (handler) {
    await handler(rest);
    return;
  }
  console.error(`Unbekannter Befehl: ${command}`);
  process.exitCode = 1;
}

main().catch((err) => {
  console.error(err?.message || String(err));
  process.exitCode = 1;
});
