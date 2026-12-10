#!/usr/bin/env node
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { configPath, loadConfig, saveConfig } from "./config.js";
import { installHook } from "./init.js";
import {
  defaultAntigravityRoot,
  defaultCodexRoot,
  defaultLogRoot,
  parseAllLogs,
} from "./parse.js";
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

async function collectUsageRows() {
  return parseAllLogs({
    claudeRoot: process.env.LOTT_LOG_ROOT || defaultLogRoot(),
    antigravityRoot:
      process.env.LOTT_ANTIGRAVITY_ROOT || defaultAntigravityRoot(),
    codexRoot: process.env.LOTT_CODEX_ROOT || defaultCodexRoot(),
  });
}

async function runReport() {
  const rows = await collectUsageRows();
  if (rows.length === 0) {
    console.log("keine Logs gefunden");
    return;
  }
  for (const row of rows) {
    console.log(
      `${row.date}  ${row.tool}  ${row.model}  ${row.input_tokens}/${row.output_tokens}/${row.cache_tokens}`
    );
  }
}

async function runLogin(args) {
  const flags = parseFlags(args);
  const url = typeof flags.url === "string" ? flags.url.trim() : "";
  const anonKey = typeof flags.key === "string" ? flags.key.trim() : "";
  const token = typeof flags.token === "string" ? flags.token.trim() : "";

  if (!url || !anonKey || !token) {
    console.error("Verwendung: lott login --url <url> --key <key> --token <token>");
    process.exitCode = 1;
    return;
  }

  const target = configPath();
  await saveConfig({ url, anonKey, token }, target);
  console.log(`Konfiguration gespeichert unter ${target}`);
}

async function runSync(args) {
  const flags = parseFlags(args);
  const dryRun = Boolean(flags["dry-run"]);
  const quiet = Boolean(flags.quiet);

  try {
    const cfg = await loadConfig();
    if (!cfg) {
      if (!quiet) {
        console.error("erst `lott login` ausführen");
        process.exitCode = 1;
      }
      return;
    }

    const rows = await collectUsageRows();
    const result = await syncUsage({
      rows,
      cfg,
      dryRun,
      log: quiet ? () => {} : console.log,
    });

    if (!quiet && !dryRun) {
      console.log(`${result.sent} Zeilen synchronisiert`);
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

async function runInit() {
  const settingsPath = path.join(os.homedir(), ".claude", "settings.json");
  const entryPath = fileURLToPath(import.meta.url);
  const command = `node ${entryPath} sync --quiet`;
  const result = await installHook(settingsPath, command);
  if (result === "exists") {
    console.log(`Hooks bereits vorhanden in ${settingsPath}`);
  } else {
    console.log(`Stop- und SessionEnd-Hooks installiert in ${settingsPath}`);
  }
}

async function main() {
  const [command, ...rest] = process.argv.slice(2);
  if (command === "report" || !command) {
    await runReport();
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
  console.error(`Unbekannter Befehl: ${command}`);
  process.exitCode = 1;
}

main().catch((err) => {
  console.error(err?.message || String(err));
  process.exitCode = 1;
});
