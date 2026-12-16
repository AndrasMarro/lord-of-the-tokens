import { costOf, formatUsd } from "./cost.js";

const TOOL_LABELS = { "claude-code": "Claude Code", codex: "Codex", antigravity: "Antigravity", grok: "Grok", perplexity: "Perplexity" };

// Own grouping instead of toLocaleString: some Node builds ship without German locale data.
export const num = (v) => String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
export const label = (tool) => TOOL_LABELS[tool] ?? tool;

export function table(header, body, textCols) {
  const widths = header.map((h, i) => Math.max(h.length, ...body.map((r) => r[i].length)));
  const fmt = (r) =>
    r.map((c, i) => (textCols.has(i) ? c.padEnd(widths[i]) : c.padStart(widths[i]))).join("  ").trimEnd();
  return [fmt(header), ...body.map(fmt)];
}

/**
 * Human-readable report. Score = input + output; cache is shown but never counted
 * (same rule as the website's dashboard and leaderboard).
 * @param {Array<{date:string,tool:string,model:string,input_tokens:number,output_tokens:number,cache_tokens:number}>} rows
 * @returns {string}
 */
export function formatReport(rows) {
  if (rows.length === 0) return "keine Logs gefunden";

  const lines = table(
    ["Datum", "Tool", "Modell", "Eingabe", "Ausgabe", "Wertung", "Cache (nicht gewertet)"],
    rows.map((r) => [
      r.date,
      label(r.tool),
      r.model,
      num(r.input_tokens),
      num(r.output_tokens),
      num(r.input_tokens + r.output_tokens),
      num(r.cache_tokens),
    ]),
    new Set([0, 1, 2])
  );

  const perTool = new Map();
  for (const r of rows) {
    const t = perTool.get(r.tool) ?? { input: 0, output: 0, cache: 0 };
    t.input += r.input_tokens;
    t.output += r.output_tokens;
    t.cache += r.cache_tokens;
    perTool.set(r.tool, t);
  }
  const nameWidth = Math.max(...[...perTool.keys()].map((k) => label(k).length), "Gesamt".length);
  const scores = [...perTool.values()].map((t) => t.input + t.output);
  const scoreWidth = num(scores.reduce((a, b) => a + b, 0)).length;

  lines.push("", "Summe pro Tool");
  for (const [tool, t] of perTool) {
    lines.push(
      `${label(tool).padEnd(nameWidth)}  ${num(t.input + t.output).padStart(scoreWidth)} ` +
        `(Eingabe ${num(t.input)} + Ausgabe ${num(t.output)})  ·  Cache ${num(t.cache)}`
    );
  }
  const cost = costOf(rows);
  const costSuffix = cost.pricedTokens > 0 && cost.usd > 0 ? `  · ca. ${formatUsd(cost.usd)} zu API-Preisen` : "";
  lines.push(
    "",
    `${"Gesamt".padEnd(nameWidth)}  ${num(scores.reduce((a, b) => a + b, 0)).padStart(scoreWidth)}${costSuffix}`,
    "",
    "Wertung = Eingabe + Ausgabe. Cache wird angezeigt, zählt aber nicht."
  );
  return lines.join("\n");
}
