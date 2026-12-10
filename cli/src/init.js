import fs from "node:fs/promises";
import path from "node:path";

const HOOK_EVENTS = ["Stop", "SessionEnd"];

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

/**
 * Installs Claude Code Stop and SessionEnd hooks into settings.json idempotently.
 * @param {string} settingsPath
 * @param {string} command
 * @returns {Promise<"added" | "exists">}
 */
export async function installHook(settingsPath, command) {
  let rawExisting = null;
  let settings = {};

  try {
    rawExisting = await fs.readFile(settingsPath, "utf8");
  } catch (err) {
    if (!err || err.code !== "ENOENT") {
      throw err;
    }
  }

  if (rawExisting !== null) {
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

  for (const eventName of HOOK_EVENTS) {
    const existing = Array.isArray(hooks[eventName]) ? hooks[eventName] : [];
    if (!hasHookCommand(existing, command)) {
      nextHooks[eventName] = [
        ...existing,
        {
          hooks: [{ type: "command", command }],
        },
      ];
      changed = true;
    }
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
