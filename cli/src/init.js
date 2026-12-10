import fs from "node:fs/promises";
import path from "node:path";

function hasHookCommand(sessionEndHooks, command) {
  if (!Array.isArray(sessionEndHooks)) return false;
  return sessionEndHooks.some(
    (entry) =>
      entry &&
      Array.isArray(entry.hooks) &&
      entry.hooks.some(
        (hook) => hook && hook.type === "command" && hook.command === command
      )
  );
}

/**
 * Installs a Claude Code SessionEnd hook into settings.json idempotently.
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
  const sessionEnd = Array.isArray(hooks.SessionEnd) ? hooks.SessionEnd : [];

  if (hasHookCommand(sessionEnd, command)) {
    return "exists";
  }

  if (rawExisting !== null) {
    await fs.writeFile(`${settingsPath}.bak`, rawExisting, "utf8");
  }

  const next = {
    ...settings,
    hooks: {
      ...hooks,
      SessionEnd: [
        ...sessionEnd,
        {
          hooks: [{ type: "command", command }],
        },
      ],
    },
  };

  await fs.mkdir(path.dirname(settingsPath), { recursive: true });
  await fs.writeFile(settingsPath, `${JSON.stringify(next, null, 2)}\n`, "utf8");
  return "added";
}
