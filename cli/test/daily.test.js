import assert from "node:assert/strict";
import test from "node:test";
import { dailyData, formatDaily } from "../src/daily.js";

const r = (date, tool, input, output, cache = 0) => ({ date, tool, model: "m", input_tokens: input, output_tokens: output, cache_tokens: cache });
const rows = [
  r("2026-12-10", "claude-code", 100, 50),
  r("2026-12-11", "claude-code", 10, 20),
  r("2026-12-12", "codex", 1, 1),
  r("2026-12-13", "claude-code", 1000, 2500, 9_000_000),
  r("2026-12-13", "claude-code", 5, 5, 1),
  r("2026-12-13", "codex", 400, 100),
];

test("a day sums input + output per tool, cache is kept apart and never counted", () => {
  const d = dailyData(rows, { date: "2026-12-13" });
  const cc = d.days[0].tools.find((t) => t.tool === "claude-code");
  assert.deepEqual(cc, { tool: "claude-code", input: 1005, output: 2505, cache: 9_000_001, score: 3510 });
  assert.equal(d.total.score, 3510 + 500);
  assert.equal(d.total.cache, 9_000_001);
});

test("the streak counts days in a row with usage, ending on the date", () => {
  assert.equal(dailyData(rows, { date: "2026-12-13" }).streak, 4);
  assert.equal(dailyData(rows, { date: "2026-12-11" }).streak, 2);
});

test("an empty day keeps yesterday's streak alive and is flagged at risk", () => {
  const d = dailyData(rows, { date: "2026-12-14" });
  assert.equal(d.total.score, 0);
  assert.equal(d.streak, 4);
  assert.equal(d.atRisk, true);
});

test("a gap ends the streak", () => {
  assert.equal(dailyData([r("2026-12-01", "codex", 5, 5), r("2026-12-03", "codex", 5, 5)], { date: "2026-12-03" }).streak, 1);
});

test("--week covers the 7 days up to the date, oldest first, including empty days", () => {
  const d = dailyData(rows, { date: "2026-12-13", week: true });
  assert.deepEqual(d.days.map((x) => x.date), ["2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11", "2026-12-12", "2026-12-13"]);
  assert.equal(d.days[0].total.score, 0);
  assert.equal(d.total.score, 150 + 30 + 2 + 4010);
});

test("text output names the scoring rule, shows cache as not scored and the streak", () => {
  const out = formatDaily(rows, { date: "2026-12-13", today: "2026-12-13" });
  assert.match(out, /^Heute, 13\.12\.2026/);
  assert.match(out, /Claude Code\s+3\.510\s*\(Eingabe 1\.005 \+ Ausgabe 2\.505\)\s+·\s+Cache 9\.000\.001 \(nicht gewertet\)/);
  assert.match(out, /Codex\s+500\s*\(Eingabe 400 \+ Ausgabe 100\)/);
  assert.match(out, /Gesamt\s+4\.010/);
  assert.match(out, /Serie: 4 Tage/);
});

test("a day without usage says so instead of printing zeros", () => {
  const out = formatDaily(rows, { date: "2026-12-14", today: "2026-12-14" });
  assert.match(out, /Heute noch keine Nutzung/);
  assert.match(out, /Serie: 4 Tage.*bis Mitternacht/);
});

test("no logs at all", () => {
  assert.equal(formatDaily([], { date: "2026-12-13", today: "2026-12-13" }), "keine Logs gefunden");
});

const strip = (s) => s.replace(/\x1b\[[0-9;]*m/g, "");

test("colour only adds styling: without it no escape codes, stripped it is the same text", () => {
  for (const week of [false, true]) {
    const opts = { date: "2026-12-13", today: "2026-12-13", week };
    const plain = formatDaily(rows, opts);
    const coloured = formatDaily(rows, { ...opts, color: true });
    assert.ok(!plain.includes("\x1b"));
    assert.ok(coloured.includes("\x1b["));
    assert.equal(strip(coloured), plain);
  }
});

test("--week draws a bar per day, longest for the busiest day, none for an empty day", () => {
  const lines = formatDaily(rows, { date: "2026-12-13", today: "2026-12-13", week: true }).split("\n");
  const bar = (date) => (lines.find((l) => l.startsWith(date)).match(/█+/) ?? [""])[0].length;
  assert.ok(bar("2026-12-13") > bar("2026-12-10"));
  assert.equal(bar("2026-12-07"), 0);
});

test("shows API list-price estimate when priced models are present and omits it for unpriced models", () => {
  assert.equal(dailyData(rows, { date: "2026-12-13" }).usd, null);

  const priced = [
    { date: "2026-12-13", tool: "claude-code", model: "claude-opus-5-5", input_tokens: 1_000_000, output_tokens: 500_000, cache_tokens: 0 },
  ];
  const d = dailyData(priced, { date: "2026-12-13" });
  assert.equal(d.usd, 14);
  assert.match(formatDaily(priced, { date: "2026-12-13", today: "2026-12-13" }), /Gesamt\s+1\.500\.000\s+·\s+ca\. \$14 zu API-Preisen/);
  assert.match(formatDaily(priced, { date: "2026-12-13", today: "2026-12-13", week: true }), /Gesamt\s+1\.500\.000.*·\s+ca\. \$14 zu API-Preisen/);
});
