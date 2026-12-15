import { execFile } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { configPath } from "./config.js";
import { paint } from "./daily.js";
import { collectFiles, defaultCodexRoot } from "./parse.js";

/**
 * Limit readings (5 hours, week) of the tools we can read them from. They are personal, short-lived state: they stay on
 * this computer (~/.config/lott/limits.json) and are never uploaded. Where a tool gives no reading, there is none:
 * nothing is estimated.
 */
export const limitsPath = () => path.join(path.dirname(configPath()), "limits.json");

/** A reset older than this no longer triggers a notification (a stale file must not wake up days later). */
const RECENT = 6 * 3600;

const LABEL = (min) => (min === 300 ? "5 h" : min === 10080 ? "Woche" : min === 43200 ? "30 Tage" : `${min} min`);
const num = (v) => typeof v === "number" && Number.isFinite(v);

/** Windows out of the JSON Claude Code hands to the status line (rate_limits.five_hour / seven_day, resets_at in Unix seconds). */
export function claudeWindows(status) {
  const rl = status?.rate_limits ?? {};
  return [["five_hour", "5 h"], ["seven_day", "Woche"]].flatMap(([id, label]) => {
    const w = rl[id];
    return w && num(w.used_percentage) && num(w.resets_at) ? [{ id, label, usedPct: w.used_percentage, resetsAt: w.resets_at }] : [];
  });
}

/** Windows out of a Codex token_count `rate_limits` object. The format is not documented: resets_at or resets_in_seconds. */
export function codexWindows(rl, eventMs) {
  return ["primary", "secondary"].flatMap((id) => {
    const w = rl?.[id];
    if (!w || !num(w.used_percent)) return [];
    const resetsAt = num(w.resets_at) ? w.resets_at : num(w.resets_in_seconds) && eventMs ? Math.round(eventMs / 1000 + w.resets_in_seconds) : null;
    return resetsAt === null ? [] : [{ id, label: LABEL(w.window_minutes), usedPct: w.used_percent, resetsAt }];
  });
}

/** The newest Codex reading: looks at the newest session files only, newest event with limits wins. */
export async function latestCodexLimits(root = defaultCodexRoot()) {
  const files = (await collectFiles(root, (name) => name.endsWith(".jsonl"))).sort().reverse().slice(0, 5);
  for (const file of files) {
    let best = null;
    for (const line of (await fs.readFile(file, "utf8")).split("\n")) {
      if (!line.includes('"rate_limits"')) continue;
      try {
        const j = JSON.parse(line);
        const at = Date.parse(j.timestamp);
        const windows = codexWindows(j.payload?.rate_limits, at);
        if (windows.length && at && (!best || at > best.updatedAt)) best = { windows, updatedAt: at };
      } catch {
        // not a JSON line
      }
    }
    if (best) return best;
  }
  return null;
}

/**
 * New saved state after a status line call. Windows that Claude Code stopped sending are kept: a reset one stays as
 * "Reset war um …" and asks for one notification (only if the reset is recent).
 * @returns {{state: {updatedAt: number, windows: object[]}, notify: string[]}}
 */
export function statusUpdate(prev, status, nowSec) {
  const fresh = claudeWindows(status);
  const kept = (prev?.windows ?? []).filter((w) => !fresh.some((f) => f.id === w.id));
  const notify = kept.filter((w) => w.resetsAt <= nowSec && !w.notified && nowSec - w.resetsAt <= RECENT).map((w) => w.label);
  const windows = [...kept.map((w) => (w.resetsAt <= nowSec ? { ...w, notified: true } : w)), ...fresh];
  return { state: { updatedAt: fresh.length ? nowSec * 1000 : (prev?.updatedAt ?? 0), windows }, notify };
}

const dur = (s) => {
  const m = Math.max(1, Math.round(s / 60));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return m % 60 ? `${h} h ${m % 60} min` : `${h} h`;
  return h % 24 ? `${Math.floor(h / 24)} T ${h % 24} h` : `${Math.floor(h / 24)} T`;
};
const zurich = (sec, opts) => new Intl.DateTimeFormat("de-CH", { timeZone: "Europe/Zurich", ...opts }).format(new Date(sec * 1000));
const clock = (sec, nowSec) =>
  zurich(sec, { day: "numeric", month: "numeric" }) === zurich(nowSec, { day: "numeric", month: "numeric" })
    ? zurich(sec, { hour: "2-digit", minute: "2-digit" })
    : zurich(sec, { weekday: "short", hour: "2-digit", minute: "2-digit" });
const age = (ms, nowSec) => {
  const m = Math.round((nowSec * 1000 - ms) / 60_000);
  return m < 1 ? "gerade eben" : m < 60 ? `vor ${m} Min.` : m < 48 * 60 ? `vor ${Math.round(m / 60)} Std.` : `vor ${Math.round(m / 1440)} Tagen`;
};
const pctColor = (p) => (p >= 85 ? "31" : p >= 60 ? "33" : "32");

/** `lott limits`: per tool the windows with percent, reset and age, or "keine Daten". */
export function formatLimits({ claude, codex }, nowSec, { color = false } = {}) {
  const p = paint(color);
  const section = (name, data, none) => {
    if (!data?.windows?.length) return [`${p("1", name)}  keine Daten (${none})`];
    const w = Math.max(...data.windows.map((x) => x.label.length));
    return [
      `${p("1", name)} ${p("2", `(Stand ${age(data.updatedAt, nowSec)})`)}`,
      ...data.windows.map((x) => {
        const filled = Math.round(Math.min(100, x.usedPct) / 10);
        const bar = p(pctColor(x.usedPct), "█".repeat(filled)) + p("2", "░".repeat(10 - filled));
        // After a reset the last percent is history, not the current state.
        if (x.resetsAt <= nowSec) return `  ${x.label.padEnd(w)}  ${p("2", "░".repeat(10))}  ${"–".padStart(5)}  Reset war um ${clock(x.resetsAt, nowSec)} (zuletzt ${Math.round(x.usedPct)} %)`;
        return `  ${x.label.padEnd(w)}  ${bar}  ${`${Math.round(x.usedPct)} %`.padStart(5)}  Reset in ${dur(x.resetsAt - nowSec)} (${clock(x.resetsAt, nowSec)})`;
      }),
    ];
  };
  return [
    ...section("Claude Code", claude, "die Status-Zeile einrichten: lott init --statusline"),
    "",
    ...section("Codex", codex, "keine Codex-Sitzung mit Limit-Angaben gefunden"),
    "",
    p("2", "Limits liegen nur auf diesem Rechner und werden nie hochgeladen. Wo ein Tool nichts liefert, wird nichts geschätzt."),
  ].join("\n");
}

/** The one-line status line: first window with reset, the rest as percent. Empty when there is nothing current. */
export function statusLine(windows, nowSec, color = false) {
  const p = paint(color);
  return windows
    .filter((w) => w.resetsAt > nowSec)
    .map((w, i) => `${w.label} ${p(pctColor(w.usedPct), `${Math.round(w.usedPct)} %`)}${i === 0 ? ` ↻ ${dur(w.resetsAt - nowSec)}` : ""}`)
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
