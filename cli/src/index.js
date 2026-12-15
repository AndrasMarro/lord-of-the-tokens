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
import { clearCache, loadCache, saveCache } from "./cache.js";
import { hookCommand, hookInstalled, installHook, installScheduler } from "./init.js";
import {
  defaultAntigravityRoot,
  defaultCodexRoot,
  defaultGrokRoot,
  defaultLogRoot,
  parseAllLogs,
} from "./parse.js";
import { dailyJson, formatDaily, todayZurich, wantsColor } from "./daily.js";
import { formatReport } from "./report.js";
import { syncUsage } from "./sync.js";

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
  // Read-only: saving here would hide changed files from the next sync's upload.
  const cache = await loadCache({ full: Boolean(parseFlags(args).full) });
  const rows = await collectUsageRows(cache);
  console.log(formatReport(rows));
}

async function runDaily(args) {
  const flags = parseFlags(args);
  const date = flags.date === undefined ? todayZurich() : flags.date;
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) {
    console.error("Verwendung: lott daily [--week] [--json] [--no-color] [--date JJJJ-MM-TT]");
    process.exitCode = 1;
    return;
  }
  // Read-only like report: never saves the cache.
  const rows = await collectUsageRows(await loadCache({ full: Boolean(flags.full) }));
  const opts = { date, week: Boolean(flags.week) };
  console.log(flags.json ? dailyJson(rows, opts) : formatDaily(rows, { ...opts, color: wantsColor(flags) }));
}

async function runLogin(args) {
  const flags = parseFlags(args);
  const url = typeof flags.url === "string" ? flags.url.trim() : "";
  const anonKey = typeof flags.key === "string" ? flags.key.trim() : "";
  const token = typeof flags.token === "string" ? flags.token.trim() : "";

  if (!url || !anonKey || !token) {
    console.error("Verwendung: lott login --url <url> --key <key> --token <token>");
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
    // Only after a successful upload, so a failed one is retried next time.
    if (!dryRun) await saveCache(cache);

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
async function runInit(entryPath = process.argv[1]) {
  const settingsPath = claudeSettingsPath();
  const result = await installHook(settingsPath, hookCommand(entryPath));
  if (result === "exists") {
    console.log(`SessionEnd-Hook bereits vorhanden in ${settingsPath}`);
  } else {
    console.log(`SessionEnd-Hook installiert in ${settingsPath}`);
  }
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
  if (process.env.LOTT_SKIP_SCHEDULER !== "1") {
    const status = await installScheduler(process.argv[1]);
    if (status) console.log(status);
  }
  await runSync([]);
}

async function main() {
  const [command, ...rest] = process.argv.slice(2);
  if (command === "report" || !command) {
    await runReport(rest);
    return;
  }
  if (command === "daily") {
    await runDaily(rest);
    return;
  }
  if (command === "login") {
    await runLogin(rest);
    return;
  }
  if (command === "sync") {
    await runSync(rest);
    return;
  }
  if (command === "init") {
    await runInit();
    return;
  }
  if (command === "status") {
    await runStatus();
    return;
  }
  if (command === "setup") {
    await runSetup(rest);
    return;
  }
  console.error(`Unbekannter Befehl: ${command}`);
  process.exitCode = 1;
}

main().catch((err) => {
  console.error(err?.message || String(err));
  process.exitCode = 1;
});
