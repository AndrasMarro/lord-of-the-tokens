import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { claudeWindows, codexPlanType, codexWindows, formatLimits, latestCodexLimits, sessionLimitDelta, statusLine, statusUpdate } from "../src/limits.js";
import { installStatusLine } from "../src/init.js";

const NOW = Date.parse("2026-12-15T12:00:00Z") / 1000;
const H = 3600;

test("claude windows come from the status line JSON, a missing or broken window is left out", () => {
  const w = claudeWindows({ rate_limits: { five_hour: { used_percentage: 42, resets_at: NOW + 2 * H }, seven_day: { used_percentage: "x" } } });
  assert.deepEqual(w, [{ id: "five_hour", label: "5 h", usedPct: 42, resetsAt: NOW + 2 * H }]);
  assert.deepEqual(claudeWindows({}), []);
  assert.deepEqual(claudeWindows(null), []);
});

test("codex windows are labelled by their length and take resets_at or resets_in_seconds plus the event time", () => {
  const w = codexWindows(
    { primary: { used_percent: 4, window_minutes: 300, resets_in_seconds: 600 }, secondary: { used_percent: 9, window_minutes: 10080, resets_at: NOW + 100 } },
    NOW * 1000
  );
  assert.deepEqual(w.map((x) => [x.label, x.usedPct, x.resetsAt]), [["5 h", 4, NOW + 600], ["Woche", 9, NOW + 100]]);
  assert.deepEqual(codexWindows({ primary: { used_percent: 4, window_minutes: 43200, resets_at: NOW }, secondary: null }, 0).map((x) => x.label), ["30 Tage"]);
  assert.deepEqual(codexWindows({ primary: { used_percent: 4, window_minutes: 300 } }, 0), []);
});

test("an expired window is kept once, flagged for a notification, and not repeated", () => {
  const prev = { updatedAt: 1, windows: [{ id: "five_hour", label: "5 h", usedPct: 83, resetsAt: NOW - 600 }, { id: "seven_day", label: "Woche", usedPct: 10, resetsAt: NOW + 5 * H }] };
  const a = statusUpdate(prev, {}, NOW);
  assert.deepEqual(a.notify, ["5 h"]);
  assert.equal(a.state.windows.find((w) => w.id === "five_hour").notified, true);
  assert.equal(a.state.windows.find((w) => w.id === "seven_day").usedPct, 10);
  assert.deepEqual(statusUpdate(a.state, {}, NOW + 60).notify, []);
});

test("a new reading replaces the old window, and a long-expired one does not notify", () => {
  const prev = { updatedAt: 1, windows: [{ id: "five_hour", label: "5 h", usedPct: 83, resetsAt: NOW - 600 }] };
  const fresh = { rate_limits: { five_hour: { used_percentage: 1, resets_at: NOW + 5 * H } } };
  const a = statusUpdate(prev, fresh, NOW);
  assert.deepEqual(a.notify, []);
  assert.deepEqual(a.state.windows.map((w) => [w.id, w.usedPct]), [["five_hour", 1]]);
  const old = { updatedAt: 1, windows: [{ id: "five_hour", label: "5 h", usedPct: 83, resetsAt: NOW - 20 * H }] };
  assert.deepEqual(statusUpdate(old, {}, NOW).notify, []);
});

test("the report shows percent, reset, age, 'Reset war um' for expired windows and 'keine Daten' otherwise", () => {
  const out = formatLimits(
    {
      claude: { updatedAt: NOW * 1000 - 3 * 60_000, windows: [{ id: "five_hour", label: "5 h", usedPct: 42, resetsAt: NOW + 2 * H + 13 * 60 }, { id: "x", label: "Woche", usedPct: 18, resetsAt: NOW - 600, notified: true }] },
      codex: null,
    },
    NOW
  );
  assert.match(out, /Claude Code.*Stand vor 3 Min\./);
  assert.match(out, /5 h\s+.*42 %\s+Reset in 2 h 13 min/);
  assert.match(out, /Woche\s+.*Reset war um .*zuletzt 18 %/);
  assert.match(out, /Codex\s+keine Daten/);
});

test("the status line is short, empty without windows", () => {
  assert.equal(statusLine([], NOW), "");
  const s = statusLine([{ id: "a", label: "5 h", usedPct: 42, resetsAt: NOW + 2 * H + 13 * 60 }, { id: "b", label: "Woche", usedPct: 18, resetsAt: NOW + 3 * 24 * H }], NOW);
  assert.match(s, /5 h 42 % ↻ 2 h 13 min/);
  assert.match(s, /Woche 18 %/);
});

test("the newest codex rate_limits event wins, events without limits are skipped", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "lott-codex-"));
  const ev = (ts, rl) => JSON.stringify({ timestamp: ts, payload: { type: "token_count", rate_limits: rl } });
  await fs.writeFile(path.join(dir, "rollout-2026-12-01.jsonl"), ev("2026-12-01T10:00:00Z", { primary: { used_percent: 1, window_minutes: 300, resets_at: 111 } }) + "\n");
  await fs.writeFile(
    path.join(dir, "rollout-2026-12-02.jsonl"),
    [ev("2026-12-02T10:00:00Z", { primary: { used_percent: 7, window_minutes: 300, resets_at: 222 } }), ev("2026-12-02T11:00:00Z", null)].join("\n") + "\n"
  );
  const got = await latestCodexLimits(dir);
  assert.equal(got.windows[0].usedPct, 7);
  assert.equal(got.updatedAt, Date.parse("2026-12-02T10:00:00Z"));
  assert.equal(await latestCodexLimits(path.join(dir, "missing")), null);
});

test("the status line is only installed when none is set, and an own one is not duplicated", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "lott-settings-"));
  const file = path.join(dir, "settings.json");
  assert.equal(await installStatusLine(file, "node lott.mjs statusline"), "added");
  assert.equal(await installStatusLine(file, "node lott.mjs statusline"), "exists");
  await fs.writeFile(file, JSON.stringify({ statusLine: { type: "command", command: "mine.sh" }, keep: 1 }));
  assert.equal(await installStatusLine(file, "node lott.mjs statusline"), "other");
  assert.equal(JSON.parse(await fs.readFile(file, "utf8")).statusLine.command, "mine.sh");
});

test("tracks per-session Claude Code 5h and weekly deltas across statusline updates and resets", () => {
  const s1 = statusUpdate(null, { session_id: "sess-1", rate_limits: { five_hour: { used_percentage: 20, resets_at: NOW + 4 * H }, seven_day: { used_percentage: 10, resets_at: NOW + 5 * 24 * H } } }, NOW);
  assert.equal(s1.state.session.windows.five_hour.usedPct, 0);
  assert.equal(s1.state.session.windows.five_hour.samples, 1);

  const s2 = statusUpdate(s1.state, { session_id: "sess-1", rate_limits: { five_hour: { used_percentage: 34.5, resets_at: NOW + 4 * H }, seven_day: { used_percentage: 13, resets_at: NOW + 5 * 24 * H } } }, NOW + 600);
  assert.equal(s2.state.session.windows.five_hour.usedPct, 14.5);
  assert.equal(s2.state.session.windows.seven_day.usedPct, 3);

  // Mid-session 5h window reset: adds new window's used_percentage on top
  const s3 = statusUpdate(s2.state, { session_id: "sess-1", rate_limits: { five_hour: { used_percentage: 6, resets_at: NOW + 9 * H }, seven_day: { used_percentage: 15, resets_at: NOW + 5 * 24 * H } } }, NOW + 5 * H);
  assert.equal(s3.state.session.windows.five_hour.usedPct, 20.5);
  assert.equal(s3.state.session.windows.seven_day.usedPct, 5);

  const line = statusLine(s3.state.windows, NOW + 5 * H, false, s3.state.session);
  assert.match(line, /5 h 6 % \(\+20,5 %\)/);
  assert.match(line, /Woche 15 % \(\+5 %\)/);

  const report = formatLimits({ claude: s3.state, codex: null }, NOW + 5 * H + 60);
  assert.match(report, /Aktuelle Sitzung: 5 h \+20,5 % · Woche \+5 %/);

  // New session resets delta back to 0
  const s4 = statusUpdate(s3.state, { session_id: "sess-2", rate_limits: { five_hour: { used_percentage: 6, resets_at: NOW + 9 * H } } }, NOW + 5 * H + 120);
  assert.equal(s4.state.session.id, "sess-2");
  assert.equal(s4.state.session.windows.five_hour.usedPct, 0);
});

test("computes Codex per-session limit deltas and extracts plan_type", async () => {
  assert.equal(codexPlanType({ plan_type: "Plus" }), "plus");
  assert.equal(codexPlanType({}), null);

  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "lott-codex-sess-"));
  const ev = (ts, p, s, r1 = NOW + 4 * H, r2 = NOW + 5 * 24 * H) =>
    JSON.stringify({
      timestamp: ts,
      payload: {
        type: "token_count",
        rate_limits: {
          plan_type: "pro",
          primary: { used_percent: p, window_minutes: 300, resets_at: r1 },
          secondary: { used_percent: s, window_minutes: 10080, resets_at: r2 },
        },
      },
    });
  await fs.writeFile(
    path.join(dir, "rollout-2026-12-15.jsonl"),
    [ev("2026-12-15T10:00:00Z", 10, 4), ev("2026-12-15T10:25:00Z", 24, 7), ev("2026-12-15T10:40:00Z", 29, 8.5)].join("\n") + "\n"
  );
  const got = await latestCodexLimits(dir);
  assert.equal(got.planType, "pro");
  assert.equal(got.sessions.length, 1);
  assert.deepEqual(got.sessions[0].windows.map((w) => [w.label, w.usedPct]), [["5 h", 19], ["Woche", 4.5]]);

  const report = formatLimits({ claude: null, codex: got }, NOW);
  assert.match(report, /Codex · Pro/);
  assert.match(report, /Verbrauch pro Sitzung:/);
  assert.match(report, /5 h \+19 % · Woche \+4,5 %/);

  // Single reading produces no fake delta
  assert.equal(sessionLimitDelta([{ at: 1000, windows: [{ id: "primary", label: "5 h", usedPct: 50, resetsAt: 9999 }] }]), null);
});
