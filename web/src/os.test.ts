import { describe, expect, it } from "vitest";
import { buildLoginCommand, cliCommand, detectOS, logPaths } from "./os";

describe("detectOS", () => {
  it("recognises the three desktop systems", () => {
    expect(detectOS({ platform: "Win32", userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" })).toBe("windows");
    expect(detectOS({ platform: "MacIntel", userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)" })).toBe("mac");
    expect(detectOS({ platform: "Linux x86_64", userAgent: "Mozilla/5.0 (X11; Linux x86_64)" })).toBe("linux");
  });

  it("does not mistake macOS (Darwin) for Windows and falls back to Linux", () => {
    expect(detectOS({ userAgent: "Darwin/23.0 Macintosh" })).toBe("mac");
    expect(detectOS({})).toBe("linux");
    expect(detectOS({ userAgent: "Mozilla/5.0 (Linux; Android 14)" })).toBe("linux");
  });
});

describe("logPaths", () => {
  it("uses ~/ and slashes on mac and linux, %USERPROFILE% and backslashes on windows", () => {
    expect(logPaths("linux").map((p) => p.path)).toEqual(["~/.claude/projects", "~/.codex/sessions", "~/.gemini/antigravity/brain", "~/.grok/sessions"]);
    expect(logPaths("mac")[0].path).toBe("~/.claude/projects");
    expect(logPaths("windows").map((p) => p.path)).toEqual([
      "%USERPROFILE%\\.claude\\projects",
      "%USERPROFILE%\\.codex\\sessions",
      "%USERPROFILE%\\.gemini\\antigravity\\brain",
      "%USERPROFILE%\\.grok\\sessions",
    ]);
  });
});

describe("buildLoginCommand / cliCommand", () => {
  const args = ["https://x.github.io/app/setup.js", "https://p.supabase.co", "KEY", "TOKEN"] as const;
  it("pipes curl into node with LOTT_TOKEN in env (not argv) on mac and linux", () => {
    expect(buildLoginCommand("linux", ...args)).toBe(
      "curl -fsSL https://x.github.io/app/setup.js | LOTT_TOKEN=TOKEN node - --url https://p.supabase.co --key KEY",
    );
    expect(buildLoginCommand("mac", ...args)).toBe(buildLoginCommand("linux", ...args));
  });

  it("uses curl.exe, LOTT_TOKEN env var, and cleans up temp file and env var on windows", () => {
    const cmd = buildLoginCommand("windows", ...args);
    expect(cmd.startsWith("curl.exe ")).toBe(true);
    expect(cmd).not.toContain("|");
    expect(cmd).not.toContain("--token");
    expect(cmd).toContain('$env:LOTT_TOKEN="TOKEN"');
    expect(cmd).toContain('Remove-Item Env:LOTT_TOKEN');
    expect(cmd).toContain('Remove-Item "$env:TEMP\\lott-setup.js"');
  });

  it("runs the installed script directly, there is no global lott command", () => {
    expect(cliCommand("linux", "report")).toBe("node ~/.config/lott/lott.mjs report");
    expect(cliCommand("windows", "sync")).toBe('node "$env:USERPROFILE\\.config\\lott\\lott.mjs" sync');
  });
});
