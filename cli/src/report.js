import { toolLabel } from "../../shared/tools.js";
import { costOf, formatUsd } from "./cost.js";

// Own grouping instead of toLocaleString: some Node builds ship without German locale data.
export const num = (v) => String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
export const label = (tool) => toolLabel(tool);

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
export function formatReport(rows, { lang = "de" } = {}) {
  const en = lang === "en";
  if (rows.length === 0) return en ? "no logs found" : "keine Logs gefunden";

  const lines = table(
    en
      ? ["Date", "Tool", "Model", "Input", "Output", "Score", "Cache (not scored)"]
      : ["Datum", "Tool", "Modell", "Eingabe", "Ausgabe", "Wertung", "Cache (nicht gewertet)"],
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
  const totalWord = en ? "Total" : "Gesamt";
  const nameWidth = Math.max(...[...perTool.keys()].map((k) => label(k).length), totalWord.length);
  const scores = [...perTool.values()].map((t) => t.input + t.output);
  const scoreWidth = num(scores.reduce((a, b) => a + b, 0)).length;

  lines.push("", en ? "Total per tool" : "Summe pro Tool");
  for (const [tool, t] of perTool) {
    lines.push(
      `${label(tool).padEnd(nameWidth)}  ${num(t.input + t.output).padStart(scoreWidth)} ` +
        `(${en ? "Input" : "Eingabe"} ${num(t.input)} + ${en ? "Output" : "Ausgabe"} ${num(t.output)})  ·  Cache ${num(t.cache)}`
    );
  }
  const cost = costOf(rows);
  const costSuffix =
    cost.pricedTokens > 0 && cost.usd > 0
      ? en
        ? `  · approx. ${formatUsd(cost.usd, "en-US")} at API prices`
        : `  · ca. ${formatUsd(cost.usd)} zu API-Preisen`
      : "";
  lines.push(
    "",
    `${totalWord.padEnd(nameWidth)}  ${num(scores.reduce((a, b) => a + b, 0)).padStart(scoreWidth)}${costSuffix}`,
    "",
    en
      ? "Score = input + output. Cache is shown, but never counted."
      : "Wertung = Eingabe + Ausgabe. Cache wird angezeigt, zählt aber nicht."
  );
  return lines.join("\n");
}
