import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

/**
 * Returns the config file path ($LOTT_CONFIG or ~/.config/lott/config.json).
 * @returns {string}
 */
export function configPath() {
  return (
    process.env.LOTT_CONFIG ||
    path.join(os.homedir(), ".config", "lott", "config.json")
  );
}

/**
 * Loads the CLI config, returning null if it does not exist.
 * @param {string} [filePath]
 * @returns {Promise<{url: string, anonKey: string, token: string} | null>}
 */
export async function loadConfig(filePath = configPath()) {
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
    return {
      url: parsed.url,
      anonKey: parsed.anonKey,
      token: parsed.token,
    };
  } catch (err) {
    if (err && err.code === "ENOENT") {
      return null;
    }
    throw err;
  }
}

/**
 * Saves the CLI config with 0600 file permissions.
 * @param {{url: string, anonKey: string, token: string}} cfg
 * @param {string} [filePath]
 */
export async function saveConfig(cfg, filePath = configPath()) {
  await fs.mkdir(path.dirname(filePath), { recursive: true, mode: 0o700 });
  const content = `${JSON.stringify(cfg, null, 2)}\n`;
  await fs.writeFile(filePath, content, { encoding: "utf8", mode: 0o600 });
  await fs.chmod(filePath, 0o600);
}
