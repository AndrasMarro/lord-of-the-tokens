/**
 * Installed CLI version sent via X-Lott-Cli-Version on sync uploads and printed by `lott --version`.
 * Bump whenever parser or sync behavior changes materially.
 */
export const CLI_VERSION = "0.2.0";

/** Detects CLI language from `--lang en|de` or `LOTT_LANG=en|de`. Defaults to "de" for backward compatibility. */
export function detectCliLang(flags = {}, env = process.env) {
  const raw = typeof flags.lang === "string" ? flags.lang : env.LOTT_LANG;
  return typeof raw === "string" && raw.toLowerCase().startsWith("en") ? "en" : "de";
}
