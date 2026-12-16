import assert from "node:assert/strict";
import test from "node:test";
import { formatReport } from "../src/report.js";

const rows = [
  { date: "2026-12-02", tool: "claude-code", model: "claude-opus-5-5", input_tokens: 1000, output_tokens: 2500, cache_tokens: 9_000_000 },
  { date: "2026-12-02", tool: "codex", model: "gpt-6-luna", input_tokens: 400, output_tokens: 100, cache_tokens: 0 },
  { date: "2026-12-03", tool: "claude-code", model: "claude-opus-5-5", input_tokens: 10, output_tokens: 20, cache_tokens: 5 },
];

test("score is input + output, cache is shown separately and never added", () => {
  const out = formatReport(rows);
  const first = out.split("\n").find((l) => l.startsWith("2026-12-02") && l.includes("Claude Code"));
  assert.ok(first, "row for 2026-12-02 / Claude Code exists");
  const cells = first.trim().split(/\s{2,}/);
  assert.deepEqual(cells.slice(3), ["1.000", "2.500", "3.500", "9.000.000"]);
});

test("totals per tool and overall exclude cache", () => {
  const out = formatReport(rows);
  assert.match(out, /Claude Code\s+3\.530\s*\(Eingabe 1\.010 \+ Ausgabe 2\.520\)\s+·\s+Cache 9\.000\.005/);
  assert.match(out, /Codex\s+500\s*\(Eingabe 400 \+ Ausgabe 100\)\s+·\s+Cache 0/);
  assert.match(out, /Gesamt\s+4\.030/);
});

test("explains the scoring rule and the cache column header says it is not scored", () => {
  const out = formatReport(rows);
  assert.match(out, /Cache \(nicht gewertet\)/);
  assert.match(out, /Wertung = Eingabe \+ Ausgabe/);
});

test("unknown tools keep their id and empty input says so", () => {
  assert.match(formatReport([{ ...rows[0], tool: "foo" }]), /\bfoo\b/);
  assert.equal(formatReport([]), "keine Logs gefunden");
});

test("appends estimated API list-price cost on Gesamt for priced models and omits it for unpriced models", () => {
  assert.match(formatReport(rows), /Gesamt\s+4\.030\s+· ca\. \$[\d.,]+ zu API-Preisen/);
  const unpriced = [{ date: "2026-12-02", tool: "codex", model: "unknown-model", input_tokens: 100, output_tokens: 50, cache_tokens: 0 }];
  assert.doesNotMatch(formatReport(unpriced), /zu API-Preisen/);
});
