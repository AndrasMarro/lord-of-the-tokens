import assert from "node:assert/strict";
import test from "node:test";
import { briefLine, compact } from "../src/brief.js";

const NOW = Date.parse("2026-12-15T12:00:00Z") / 1000;
const win = (label, usedPct, resetsIn) => ({ label, usedPct, resetsAt: NOW + resetsIn });

test("compact numbers for a status line", () => {
  assert.equal(compact(950), "950");
  assert.equal(compact(38_463), "38 Tsd.");
  assert.equal(compact(1_234_567), "1,2 Mio.");
});

test("brief line: current limit windows, then today; expired windows and missing parts are left out", () => {
  const claude = { windows: [win("5 h", 42, 2 * 3600 + 13 * 60), win("Woche", 18, 3 * 86400)] };
  assert.equal(briefLine({ claude, codex: null, today: 1_234_567 }, NOW), "5 h 42 % ↻ 2 h 13 min · Woche 18 % · heute 1,2 Mio.");
  assert.equal(briefLine({ claude: { windows: [win("5 h", 42, -60)] }, codex: null, today: 0 }, NOW), "heute 0");
  assert.equal(briefLine({ claude: null, codex: null }, NOW), "");
  assert.match(briefLine({ claude: null, codex: { windows: [win("30 Tage", 4, 86400)] }, today: 5 }, NOW), /^Codex 30 Tage 4 %/);
  assert.equal(briefLine({ claude: null, codex: null, today: 1_234_567, usd: 14.2 }, NOW), "heute 1,2 Mio. ≈ $14,2");
  assert.equal(briefLine({ claude: null, codex: null, today: 1_234_567, usd: null }, NOW), "heute 1,2 Mio.");
});
