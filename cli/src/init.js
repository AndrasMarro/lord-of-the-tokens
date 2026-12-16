import { execFileSync } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

const HOOK_EVENTS = ["SessionEnd"];
// Older installs also hooked Stop (every answer); the 60s timer already covers it.
const LEGACY_HOOK_EVENTS = ["Stop"];

/**
 * Quotes a path for sh (hooks and crontab) only when it needs it.
 * @param {string} value
 */
export function shellQuote(value) {
  return /^[\w@%+=:,./-]+$/.test(value) ? value : `'${value.replace(/'/g, `'\\''`)}'`;
}

/**
 * The command Claude Code hooks run. On Windows the shell may be cmd, PowerShell or Git Bash:
 * only double quotes and forward slashes (Node accepts both) work in all of them, single quotes do not.
 * @param {string} entryPath
 * @param {string} [platform]
 */
export function hookCommand(entryPath, platform = process.platform) {
  if (platform === "win32") {
    if (/["$`%\r\n]/.test(entryPath)) {
      throw new Error(`Unsafe characters in hook path: ${entryPath}`);
    }
    return `node "${entryPath.replace(/\\/g, "/")}" sync --quiet`;
  }
  return `node ${shellQuote(entryPath)} sync --quiet`;
}

function isOwnEntry(entry, command) {
  return (
    entry &&
    Array.isArray(entry.hooks) &&
    entry.hooks.some(
      (hook) => hook && hook.type === "command" && hook.command === command
    )
  );
}

/**
 * Whether settings.json already runs `command` on SessionEnd (missing file = false).
 * @param {string} settingsPath
 * @param {string} command
 */
export async function hookInstalled(settingsPath, command) {
  let settings;
  try {
    settings = JSON.parse(await fs.readFile(settingsPath, "utf8"));
  } catch (err) {
    if (err && err.code === "ENOENT") return false;
    throw err;
  }
  return HOOK_EVENTS.every(
    (eventName) =>
      Array.isArray(settings?.hooks?.[eventName]) &&
      settings.hooks[eventName].some((entry) => isOwnEntry(entry, command))
  );
}

async function readSettingsJson(settingsPath) {
  let rawExisting = null;
  try {
    rawExisting = await fs.readFile(settingsPath, "utf8");
  } catch (err) {
    if (!err || err.code !== "ENOENT") throw err;
  }

  if (rawExisting === null) return { settings: {}, rawExisting: null };
  const trimmed = rawExisting.trim();
  const parsed = trimmed ? JSON.parse(trimmed) : {};
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error(`Ungültiges JSON-Objekt in ${settingsPath}`);
  }
  return { settings: parsed, rawExisting };
}

/**
 * Installs the Claude Code SessionEnd hook into settings.json idempotently,
 * and removes the same command from the legacy Stop hook.
 * @param {string} settingsPath
 * @param {string} command
 * @returns {Promise<"added" | "exists">}
 */
export async function installHook(settingsPath, command) {
  const { settings, rawExisting } = await readSettingsJson(settingsPath);

  const hooks =
    settings.hooks && typeof settings.hooks === "object" && !Array.isArray(settings.hooks)
      ? settings.hooks
      : {};

  const nextHooks = { ...hooks };
  let changed = false;

  for (const eventName of HOOK_EVENTS) {
    const existing = Array.isArray(hooks[eventName]) ? hooks[eventName] : [];
    if (!existing.some((entry) => isOwnEntry(entry, command))) {
      nextHooks[eventName] = [
        ...existing,
        {
          hooks: [{ type: "command", command }],
        },
      ];
      changed = true;
    }
  }

  for (const eventName of LEGACY_HOOK_EVENTS) {
    const existing = Array.isArray(hooks[eventName]) ? hooks[eventName] : [];
    const kept = existing.filter((entry) => !isOwnEntry(entry, command));
    if (kept.length === existing.length) continue;
    if (kept.length > 0) nextHooks[eventName] = kept;
    else delete nextHooks[eventName];
    changed = true;
  }

  if (!changed) {
    return "exists";
  }

  if (rawExisting !== null) {
    await fs.writeFile(`${settingsPath}.bak`, rawExisting, "utf8");
  }

  const next = {
    ...settings,
    hooks: nextHooks,
  };

  await fs.mkdir(path.dirname(settingsPath), { recursive: true });
  await fs.writeFile(settingsPath, `${JSON.stringify(next, null, 2)}\n`, "utf8");
  return "added";
}

function escapeXml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Builds the macOS LaunchAgent plist XML for the 60-second background sync job.
 * @param {string} execPath
 * @param {string} entryPath
 */
export function renderLaunchdPlist(execPath, entryPath) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  <string>com.lordofthetokens.sync</string>
  <key>ProgramArguments</key>
  <array>
    <string>${escapeXml(execPath)}</string>
    <string>${escapeXml(entryPath)}</string>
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
}

export const CRON_MARKER = "# lott-auto-sync";

/**
 * Merges the lott crontab line idempotently into existing crontab contents.
 * @param {string} existing
 * @param {string} execPath
 * @param {string} entryPath
 */
export function mergeCrontab(existing, execPath, entryPath) {
  const line = `* * * * * ${shellQuote(execPath)} ${shellQuote(entryPath)} sync --quiet ${CRON_MARKER}`;
  const kept = existing
    .split("\n")
    .filter((l) => l.trim() && !l.includes(CRON_MARKER));
  kept.push(line);
  return `${kept.join("\n")}\n`;
}

/**
 * Runs `sync --quiet` every 60s (launchd on macOS, crontab on Linux).
 * @param {string} entryPath
 * @returns {Promise<string | null>} status message, or null if unsupported/failed
 */
export async function installScheduler(entryPath) {
  if (process.platform === "darwin") {
    const launchAgentsDir = path.join(os.homedir(), "Library", "LaunchAgents");
    const plistPath = path.join(launchAgentsDir, "com.lordofthetokens.sync.plist");
    const plist = renderLaunchdPlist(process.execPath, entryPath);
    await fs.mkdir(launchAgentsDir, { recursive: true });
    await fs.writeFile(plistPath, plist, "utf8");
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

  if (process.platform === "linux") {
    try {
      let existing = "";
      try {
        existing = execFileSync("crontab", ["-l"], { encoding: "utf8" });
      } catch {
        existing = "";
      }
      execFileSync("crontab", ["-"], { input: mergeCrontab(existing, process.execPath, entryPath) });
      return "Cron-Job (alle 60s) eingerichtet";
    } catch {
      return null;
    }
  }

  if (process.platform === "win32") {
    return "Windows: kein Zeitplan eingerichtet. Der Claude-Code-Hook lädt nach jeder Sitzung hoch, Codex, Antigravity und Grok lädst du über die Webseite hoch.";
  }

  return null;
}

/** Command for Claude Code's statusLine setting (same quoting rules as hookCommand). */
export function statuslineCommand(entryPath, platform = process.platform) {
  return hookCommand(entryPath, platform).replace(/ sync --quiet$/, " statusline");
}

/**
 * Sets Claude Code's status line to `command`, but only if none is set: an existing one of the user is never replaced.
 * @returns {Promise<"added" | "exists" | "other">}
 */
export async function installStatusLine(settingsPath, command) {
  const { settings } = await readSettingsJson(settingsPath);
  if (settings.statusLine) return settings.statusLine.command === command ? "exists" : "other";
  await fs.mkdir(path.dirname(settingsPath), { recursive: true });
  await fs.writeFile(settingsPath, `${JSON.stringify({ ...settings, statusLine: { type: "command", command } }, null, 2)}\n`, "utf8");
  return "added";
}
