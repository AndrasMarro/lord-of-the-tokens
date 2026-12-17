import { costOf, formatUsd } from "../../shared/cost.js";
import { TOOL_ANSI_COLORS, toolLabel } from "../../shared/tools.js";
import { num, table } from "./report.js";
import { toZurichDate } from "./parse.js";

const DAY = 86_400_000;
const ms = (date) => Date.parse(`${date}T00:00:00Z`);
const addDays = (date, n) => new Date(ms(date) + n * DAY).toISOString().slice(0, 10);
const dmy = (date) => date.split("-").reverse().join(".");
const sum = (a, k) => a.reduce((s, x) => s + x[k], 0);

/** Today in Zurich time, same day boundary as everywhere else. */
export const todayZurich = () => toZurichDate(new Date().toISOString());

function totals(rows) {
  const input = sum(rows, "input_tokens");
  const output = sum(rows, "output_tokens");
  return { input, output, cache: sum(rows, "cache_tokens"), score: input + output };
}

/**
 * One day (or the 7 days up to it) out of the usage rows. Score = input + output, cache is kept apart.
 * The streak is exact here (the CLI reads the whole log history, the website only sees 30 days).
 * @returns {{date:string, days:Array, total:object, usd:number|null, streak:number, atRisk:boolean}}
 */
export function dailyData(rows, { date, week = false }) {
  const dates = week ? Array.from({ length: 7 }, (_, i) => addDays(date, i - 6)) : [date];
  const days = dates.map((d) => {
    const dayRows = rows.filter((r) => r.date === d);
    const tools = [...new Set(dayRows.map((r) => r.tool))].map((tool) => ({ tool, ...totals(dayRows.filter((r) => r.tool === tool)) }));
    return { date: d, tools, total: totals(dayRows) };
  });
  const active = new Set(rows.filter((r) => r.input_tokens + r.output_tokens > 0).map((r) => r.date));
  const atRisk = !active.has(date);
  let streak = 0;
  for (let d = atRisk ? addDays(date, -1) : date; active.has(d); d = addDays(d, -1)) streak++;
  const windowRows = rows.filter((r) => dates.includes(r.date));
  const cost = costOf(windowRows);
  return {
    date,
    days,
    total: totals(windowRows),
    usd: cost.pricedTokens > 0 ? Math.round(cost.usd * 1000) / 1000 : null,
    streak,
    atRisk,
  };
}

// ANSI styling, only when asked for (see wantsColor). Padding happens before painting, so columns stay aligned.
export const paint = (on) => (code, s) => (on ? `\x1b[${code}m${s}\x1b[0m` : s);
const BAR_WIDTH = 16;
const bar = (v, max) => "█".repeat(max > 0 && v > 0 ? Math.max(1, Math.round((v / max) * BAR_WIDTH)) : 0);

/** Colour when stdout is a terminal, unless NO_COLOR is set; --color / --no-color override. */
export const wantsColor = (flags = {}, env = process.env, isTTY = process.stdout.isTTY) =>
  flags["no-color"] ? false : flags.color || env.FORCE_COLOR ? true : Boolean(isTTY) && !env.NO_COLOR && env.TERM !== "dumb";

const toolLine = (name, w, t, cw, p, tool, en = false) =>
  `${p(`1;${TOOL_ANSI_COLORS[tool] ?? "36"}`, name.padEnd(w))}  ${p("1;32", num(t.score).padStart(cw))} ${p("2", en ? `(Input ${num(t.input)} + Output ${num(t.output)})  ·  Cache ${num(t.cache)} (not scored)` : `(Eingabe ${num(t.input)} + Ausgabe ${num(t.output)})  ·  Cache ${num(t.cache)} (nicht gewertet)`)}`;

/** Human-readable text for `lott daily`. `today` is only passed by tests. */
export function formatDaily(rows, { date, week = false, today = todayZurich(), color = false, lang = "de" }) {
  const en = lang === "en";
  if (rows.length === 0) return en ? "no logs found" : "keine Logs gefunden";
  const p = paint(color);
  const d = dailyData(rows, { date, week });
  const streak = p(
    d.atRisk ? "33" : "1;33",
    d.streak
      ? en
        ? `Streak: ${d.streak} ${d.streak === 1 ? "day" : "days"}${d.atRisk ? " (nothing yet today, streak stays alive until midnight Zurich time)" : ""}`
        : `Serie: ${d.streak} ${d.streak === 1 ? "Tag" : "Tage"}${d.atRisk ? " (heute noch nichts, die Serie bleibt bis Mitternacht Zürcher Zeit)" : ""}`
      : en
        ? "Streak: 0 days"
        : "Serie: 0 Tage"
  );

  const totalWord = en ? "Total" : "Gesamt";
  const costText =
    d.usd !== null && d.usd > 0
      ? `  ${p("2", en ? `· approx. ${formatUsd(d.usd, "en-US")} at API prices` : `· ca. ${formatUsd(d.usd)} zu API-Preisen`)}`
      : "";

  if (week) {
    const max = Math.max(...d.days.map((x) => x.total.score));
    const [head, ...body] = table(
      en
        ? ["Date", "Score", "Input", "Output", "Cache (not scored)", "Trend"]
        : ["Datum", "Wertung", "Eingabe", "Ausgabe", "Cache (nicht gewertet)", "Verlauf"],
      d.days.map(({ date: x, total: t }) => [x, num(t.score), num(t.input), num(t.output), num(t.cache), bar(t.score, max)]),
      new Set([0, 5])
    );
    return [
      p("1", en ? `Last 7 days through ${dmy(date)}` : `Letzte 7 Tage bis ${dmy(date)}`),
      "",
      p("1;2", head),
      ...body.map((l) => l.replace(/█+/, (b) => p("38;5;208", b))),
      "",
      `${p("1", totalWord)} ${p("1;32", num(d.total.score))}  ${p("2", en ? `(Input ${num(d.total.input)} + Output ${num(d.total.output)})  ·  Cache ${num(d.total.cache)} (not scored)` : `(Eingabe ${num(d.total.input)} + Ausgabe ${num(d.total.output)})  ·  Cache ${num(d.total.cache)} (nicht gewertet)`)}${costText}`,
      "",
      streak,
    ].join("\n");
  }

  const head = p("1", `${date === today ? (en ? "Today, " : "Heute, ") : ""}${dmy(date)}`);
  const day = d.days[0];
  if (day.tools.length === 0) {
    const emptyMsg = date === today
      ? (en ? "No usage yet today." : "Heute noch keine Nutzung.")
      : (en ? "No usage on this day." : "An diesem Tag keine Nutzung.");
    return [head, "", emptyMsg, "", streak].join("\n");
  }
  const w = Math.max(totalWord.length, ...day.tools.map((t) => toolLabel(t.tool).length));
  const cw = num(d.total.score).length;
  return [
    head,
    "",
    ...day.tools.map((t) => toolLine(toolLabel(t.tool), w, t, cw, p, t.tool, en)),
    `${p("1", totalWord.padEnd(w))}  ${p("1;32", num(d.total.score).padStart(cw))}${costText}`,
    "",
    streak,
    "",
    p("2", en ? "Score = input + output. Cache is shown, but never counted." : "Wertung = Eingabe + Ausgabe. Cache wird angezeigt, zählt aber nicht."),
  ].join("\n");
}

/** Machine-readable output for `lott daily --json` (stable, P5 reads it). */
export const dailyJson = (rows, opts) => JSON.stringify({ ...dailyData(rows, opts), scoring: "input+output, cache not scored" }, null, 2);
