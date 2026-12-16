import { execFile } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import {
  accumulateWindowStep,
  codexPlanType,
  codexWindows,
  formatSpan,
  sessionLimitDelta,
} from "../../shared/limits.js";
import { configPath } from "./config.js";
import { paint } from "./daily.js";
import { collectFiles, defaultCodexRoot } from "./parse.js";

export { codexPlanType, codexWindows, sessionLimitDelta };

/**
 * Limit readings (5 hours, week) of the tools we can read them from. They are personal, short-lived state: they stay on
 * this computer (~/.config/lott/limits.json) and are never uploaded. Where a tool gives no reading, there is none:
 * nothing is estimated.
 */
export const limitsPath = () => path.join(path.dirname(configPath()), "limits.json");
const codexCachePath = () => path.join(path.dirname(configPath()), "codex-limits-cache.json");

/** A reset older than this no longer triggers a notification (a stale file must not wake up days later). */
const RECENT = 6 * 3600;
const CODEX_CACHE_VERSION = 1;

const num = (v) => typeof v === "number" && Number.isFinite(v);
const fmtPct = (v) => (Math.abs(v - Math.round(v)) < 0.05 ? String(Math.round(v)) : v.toFixed(1).replace(".", ","));
const formatPlan = (p) => (p ? p.charAt(0).toUpperCase() + p.slice(1) : "");

/** Windows out of the JSON Claude Code hands to the status line (rate_limits.five_hour / seven_day, resets_at in Unix seconds). */
export function claudeWindows(status) {
  const rl = status?.rate_limits ?? {};
  return [["five_hour", "5 h"], ["seven_day", "Woche"]].flatMap(([id, label]) => {
    const w = rl[id];
    return w && num(w.used_percentage) && num(w.resets_at) ? [{ id, label, usedPct: w.used_percentage, resetsAt: w.resets_at }] : [];
  });
}

async function loadCodexLimitCache(file) {
  try {
    const parsed = JSON.parse(await fs.readFile(file, "utf8"));
    if (parsed && parsed.version === CODEX_CACHE_VERSION && parsed.files && typeof parsed.files === "object") {
      return parsed.files;
    }
  } catch {
    // missing or corrupt cache
  }
  return {};
}

async function saveCodexLimitCache(filesMap, file) {
  try {
    await fs.mkdir(path.dirname(file), { recursive: true, mode: 0o700 });
    await fs.writeFile(file, JSON.stringify({ version: CODEX_CACHE_VERSION, files: filesMap }), {
      encoding: "utf8",
      mode: 0o600,
    });
  } catch {
    // best-effort cache
  }
}

/** The newest Codex reading plus per-session deltas for the most recent sessions (mtime/size cached). */
export async function latestCodexLimits(root = defaultCodexRoot(), cacheFile = codexCachePath()) {
  const files = (await collectFiles(root, (name) => name.endsWith(".jsonl"))).sort().reverse().slice(0, 10);
  if (files.length === 0) return null;

  const prevCache = cacheFile ? await loadCodexLimitCache(cacheFile) : {};
  const nextCache = {};
  let cacheDirty = false;
  let best = null;
  const sessions = [];

  for (const file of files) {
    let stat = null;
    try {
      stat = await fs.stat(file);
    } catch {
      continue;
    }
    const hit = prevCache[file];
    let entry;
    if (hit && hit.mtimeMs === stat.mtimeMs && hit.size === stat.size) {
      entry = hit;
    } else {
      let fileBest = null;
      const events = [];
      for (const line of (await fs.readFile(file, "utf8")).split("\n")) {
        if (!line.includes('"rate_limits"')) continue;
        try {
          const j = JSON.parse(line);
          const at = Date.parse(j.timestamp);
          const rl = j.payload?.rate_limits;
          const windows = codexWindows(rl, at);
          if (!windows.length || !at) continue;
          const planType = codexPlanType(rl);
          events.push({ at, windows });
          if (!fileBest || at > fileBest.updatedAt) {
            fileBest = { windows, updatedAt: at, ...(planType ? { planType } : {}) };
          }
        } catch {
          // not a JSON line
        }
      }
      entry = {
        mtimeMs: stat.mtimeMs,
        size: stat.size,
        best: fileBest,
        delta: sessionLimitDelta(events),
      };
      cacheDirty = true;
    }
    nextCache[file] = entry;
    if (entry.best && (!best || entry.best.updatedAt > best.updatedAt)) best = entry.best;
    if (entry.delta) sessions.push(entry.delta);
  }

  if (cacheFile && (cacheDirty || Object.keys(prevCache).length !== Object.keys(nextCache).length)) {
    await saveCodexLimitCache(nextCache, cacheFile);
  }

  if (!best) return null;
  sessions.sort((a, b) => b.endedAt - a.endedAt);
  return sessions.length ? { ...best, sessions: sessions.slice(0, 5) } : best;
}

function nextClaudeSession(prevSession, status, fresh, nowMs) {
  const sid = typeof status?.session_id === "string" && status.session_id.trim() ? status.session_id.trim() : null;
  if (!sid || !fresh.length) return prevSession;
  const same = prevSession && prevSession.id === sid;
  const prevWin = same && prevSession.windows ? prevSession.windows : {};
  const windows = { ...prevWin };
  for (const w of fresh) {
    windows[w.id] = accumulateWindowStep(prevWin[w.id], w, true);
  }
  return { id: sid, startedAt: same ? prevSession.startedAt : nowMs, updatedAt: nowMs, windows };
}

/**
 * New saved state after a status line call. Windows that Claude Code stopped sending are kept: a reset one stays as
 * "Reset war um …" and asks for one notification (only if the reset is recent).
 * Tracks per-session percentage deltas when `session_id` is present.
 */
export function statusUpdate(prev, status, nowSec) {
  const fresh = claudeWindows(status);
  const kept = (prev?.windows ?? []).filter((w) => !fresh.some((f) => f.id === w.id));
  const notify = kept.filter((w) => w.resetsAt <= nowSec && !w.notified && nowSec - w.resetsAt <= RECENT).map((w) => w.label);
  const windows = [...kept.map((w) => (w.resetsAt <= nowSec ? { ...w, notified: true } : w)), ...fresh];
  const session = nextClaudeSession(prev?.session, status, fresh, nowSec * 1000);
  const state = { updatedAt: fresh.length ? nowSec * 1000 : (prev?.updatedAt ?? 0), windows };
  if (session) state.session = session;
  return { state, notify };
}

const dur = (s, lang = "de") => formatSpan(s, lang === "en" ? "d" : "T");
const zurich = (sec, opts, locale = "de-CH") =>
  new Intl.DateTimeFormat(locale, { timeZone: "Europe/Zurich", ...opts }).format(new Date(sec * 1000));
const clock = (sec, nowSec, lang = "de") => {
  const loc = lang === "en" ? "en-GB" : "de-CH";
  return zurich(sec, { day: "numeric", month: "numeric" }, loc) === zurich(nowSec, { day: "numeric", month: "numeric" }, loc)
    ? zurich(sec, { hour: "2-digit", minute: "2-digit" }, loc)
    : zurich(sec, { weekday: "short", hour: "2-digit", minute: "2-digit" }, loc);
};
const age = (ms, nowSec, lang = "de") => {
  const m = Math.round((nowSec * 1000 - ms) / 60_000);
  if (lang === "en") {
    return m < 1 ? "just now" : m < 60 ? `${m} min ago` : m < 48 * 60 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} days ago`;
  }
  return m < 1 ? "gerade eben" : m < 60 ? `vor ${m} Min.` : m < 48 * 60 ? `vor ${Math.round(m / 60)} Std.` : `vor ${Math.round(m / 1440)} Tagen`;
};
const pctColor = (p) => (p >= 85 ? "31" : p >= 60 ? "33" : "32");

const sessionSpan = (s, e) => {
  const day = zurich(s / 1000, { day: "2-digit", month: "2-digit" });
  const from = zurich(s / 1000, { hour: "2-digit", minute: "2-digit" });
  const to = zurich(e / 1000, { hour: "2-digit", minute: "2-digit" });
  return `${day} ${from}–${to}`;
};

/** `lott limits`: per tool the windows with percent, reset, age and per-session deltas, or "keine Daten". */
export function formatLimits({ claude, codex }, nowSec, { color = false, lang = "de" } = {}) {
  const p = paint(color);
  const en = lang === "en";
  const section = (name, data, none) => {
    if (!data?.windows?.length) return [`${p("1", name)}  ${en ? "no data" : "keine Daten"} (${none})`];
    const w = Math.max(...data.windows.map((x) => x.label.length));
    const planSuffix = data.planType ? ` · ${formatPlan(data.planType)}` : "";
    const out = [
      `${p("1", `${name}${planSuffix}`)} ${p("2", `(${en ? "as of" : "Stand"} ${age(data.updatedAt, nowSec, lang)})`)}`,
      ...data.windows.map((x) => {
        const filled = Math.round(Math.min(100, x.usedPct) / 10);
        const bar = p(pctColor(x.usedPct), "█".repeat(filled)) + p("2", "░".repeat(10 - filled));
        // After a reset the last percent is history, not the current state.
        if (x.resetsAt <= nowSec) {
          return en
            ? `  ${x.label.padEnd(w)}  ${p("2", "░".repeat(10))}  ${"–".padStart(5)}  Reset was at ${clock(x.resetsAt, nowSec, lang)} (last ${Math.round(x.usedPct)} %)`
            : `  ${x.label.padEnd(w)}  ${p("2", "░".repeat(10))}  ${"–".padStart(5)}  Reset war um ${clock(x.resetsAt, nowSec, lang)} (zuletzt ${Math.round(x.usedPct)} %)`;
        }
        return `  ${x.label.padEnd(w)}  ${bar}  ${`${Math.round(x.usedPct)} %`.padStart(5)}  Reset in ${dur(x.resetsAt - nowSec, lang)} (${clock(x.resetsAt, nowSec, lang)})`;
      }),
    ];
    const claudeWin = data.session?.windows ? Object.values(data.session.windows).filter((x) => x.samples >= 2) : [];
    if (claudeWin.length) {
      const active = nowSec * 1000 - data.session.updatedAt <= 30 * 60_000;
      const label = en ? (active ? "Current session" : "Last session") : (active ? "Aktuelle Sitzung" : "Letzte Sitzung");
      out.push(`  ${p("2", `${label}:`)} ${claudeWin.map((x) => `${x.label} +${fmtPct(x.usedPct)} %`).join(" · ")}`);
    }
    if (data.sessions?.length) {
      out.push(`  ${p("2", en ? "Usage per session:" : "Verbrauch pro Sitzung:")}`);
      for (const s of data.sessions.slice(0, 3)) {
        out.push(`    ${sessionSpan(s.startedAt, s.endedAt)}  ${s.windows.map((x) => `${x.label} +${fmtPct(x.usedPct)} %`).join(" · ")}`);
      }
    }
    return out;
  };
  return [
    ...section(
      "Claude Code",
      claude,
      en ? "set up the status line: lott init --statusline" : "die Status-Zeile einrichten: lott init --statusline",
    ),
    "",
    ...section(
      "Codex",
      codex,
      en ? "no Codex session with limit data found" : "keine Codex-Sitzung mit Limit-Angaben gefunden",
    ),
    "",
    p(
      "2",
      en
        ? "Limits stay on this machine and are never uploaded. Where a tool reports nothing, nothing is estimated."
        : "Limits liegen nur auf diesem Rechner und werden nie hochgeladen. Wo ein Tool nichts liefert, wird nichts geschätzt.",
    ),
  ].join("\n");
}

/** The one-line status line: first window with reset, the rest as percent. Empty when there is nothing current. */
export function statusLine(windows, nowSec, color = false, session = null) {
  const p = paint(color);
  return windows
    .filter((w) => w.resetsAt > nowSec)
    .map((w, i) => {
      const sw = session?.windows?.[w.id];
      const delta = sw && sw.samples >= 2 && sw.usedPct >= 0.5 ? ` ${p("2", `(+${fmtPct(sw.usedPct)} %)`)}` : "";
      return `${w.label} ${p(pctColor(w.usedPct), `${Math.round(w.usedPct)} %`)}${delta}${i === 0 ? ` ↻ ${dur(w.resetsAt - nowSec)}` : ""}`;
    })
    .join(" · ");
}

export async function loadLimits(file = limitsPath()) {
  try {
    const v = JSON.parse(await fs.readFile(file, "utf8"));
    return v && Array.isArray(v.windows) ? v : null;
  } catch {
    return null;
  }
}

export async function saveLimits(state, file = limitsPath()) {
  await fs.mkdir(path.dirname(file), { recursive: true, mode: 0o700 });
  await fs.writeFile(file, JSON.stringify(state), { encoding: "utf8", mode: 0o600 });
}

/** Desktop notification, best effort: Linux (notify-send) and macOS (osascript). Windows has none yet. */
export function notify(title, body, platform = process.platform) {
  const run = (cmd, args) => execFile(cmd, args, { timeout: 3000 }, () => {});
  if (platform === "linux") run("notify-send", [title, body]);
  else if (platform === "darwin") run("osascript", ["-e", `display notification ${JSON.stringify(body)} with title ${JSON.stringify(title)}`]);
}
