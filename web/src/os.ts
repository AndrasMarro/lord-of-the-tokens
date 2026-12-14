export type OS = "windows" | "mac" | "linux";

/** Best guess of the visitor's desktop system; anything unknown counts as Linux. */
export function detectOS(
  nav: { userAgent?: string; platform?: string } = typeof navigator === "undefined" ? {} : navigator,
): OS {
  const s = `${nav.platform ?? ""} ${nav.userAgent ?? ""}`.toLowerCase();
  if (/windows|win32|win64|wow64/.test(s)) return "windows";
  if (/macintosh|macintel|mac os|macppc|iphone|ipad/.test(s)) return "mac";
  return "linux";
}

/** Where each tool keeps its session logs, written the way the given system shows it. */
export function logPaths(os: OS): Array<{ tool: string; path: string }> {
  const home = os === "windows" ? "%USERPROFILE%\\" : "~/";
  const sep = os === "windows" ? "\\" : "/";
  const at = (...parts: string[]) => home + parts.join(sep);
  return [
    { tool: "claude-code", path: at(".claude", "projects") },
    { tool: "codex", path: at(".codex", "sessions") },
    { tool: "antigravity", path: at(".gemini", "antigravity", "brain") },
    { tool: "grok", path: at(".grok", "sessions") },
  ];
}

/**
 * The one-time setup command. Windows PowerShell gets `curl.exe` (plain `curl` is an alias for
 * Invoke-WebRequest there) and a temp file instead of a pipe, because PowerShell re-encodes piped text.
 */
export function buildLoginCommand(os: OS, setupUrl: string, url: string, key: string, token: string): string {
  const args = `--url ${url} --key ${key}`;
  if (os === "windows") {
    return (
      `curl.exe -fsSL -o "$env:TEMP\\lott-setup.js" ${setupUrl}; ` +
      `$env:LOTT_TOKEN="${token}"; ` +
      `try { node "$env:TEMP\\lott-setup.js" ${args} } ` +
      `finally { Remove-Item Env:LOTT_TOKEN -ErrorAction SilentlyContinue; Remove-Item "$env:TEMP\\lott-setup.js" -ErrorAction SilentlyContinue }`
    );
  }
  return `curl -fsSL ${setupUrl} | LOTT_TOKEN=${token} node - ${args}`;
}

/** Runs the installed CLI later. There is no global `lott` command, setup.js only writes lott.mjs. */
export function cliCommand(os: OS, sub: "sync" | "report" | "status" | "init" | "sync --dry-run"): string {
  return os === "windows"
    ? `node "$env:USERPROFILE\\.config\\lott\\lott.mjs" ${sub}`
    : `node ~/.config/lott/lott.mjs ${sub}`;
}
