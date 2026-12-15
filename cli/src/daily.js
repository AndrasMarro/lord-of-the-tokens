import { label, num, table } from "./report.js";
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
 * @returns {{date:string, days:Array, total:object, streak:number, atRisk:boolean}}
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
  return { date, days, total: totals(rows.filter((r) => dates.includes(r.date))), streak, atRisk };
}

const toolLine = (name, w, t, cw) =>
  `${name.padEnd(w)}  ${num(t.score).padStart(cw)} (Eingabe ${num(t.input)} + Ausgabe ${num(t.output)})  ·  Cache ${num(t.cache)} (nicht gewertet)`;

/** Human-readable text for `lott daily`. `today` is only passed by tests. */
export function formatDaily(rows, { date, week = false, today = todayZurich() }) {
  if (rows.length === 0) return "keine Logs gefunden";
  const d = dailyData(rows, { date, week });
  const streak = d.streak
    ? `Serie: ${d.streak} ${d.streak === 1 ? "Tag" : "Tage"}${d.atRisk ? " (heute noch nichts, die Serie bleibt bis Mitternacht Zürcher Zeit)" : ""}`
    : "Serie: 0 Tage";

  if (week) {
    const lines = [`Letzte 7 Tage bis ${dmy(date)}`, ""];
    lines.push(
      ...table(
        ["Datum", "Wertung", "Eingabe", "Ausgabe", "Cache (nicht gewertet)"],
        d.days.map(({ date: x, total: t }) => [x, num(t.score), num(t.input), num(t.output), num(t.cache)]),
        new Set([0])
      ),
      "",
      `Gesamt ${num(d.total.score)}  (Eingabe ${num(d.total.input)} + Ausgabe ${num(d.total.output)})  ·  Cache ${num(d.total.cache)} (nicht gewertet)`,
      "",
      streak
    );
    return lines.join("\n");
  }

  const head = `${date === today ? "Heute, " : ""}${dmy(date)}`;
  const day = d.days[0];
  if (day.tools.length === 0) return [head, "", date === today ? "Heute noch keine Nutzung." : "An diesem Tag keine Nutzung.", "", streak].join("\n");
  const w = Math.max("Gesamt".length, ...day.tools.map((t) => label(t.tool).length));
  const cw = num(d.total.score).length;
  return [
    head,
    "",
    ...day.tools.map((t) => toolLine(label(t.tool), w, t, cw)),
    `${"Gesamt".padEnd(w)}  ${num(d.total.score).padStart(cw)}`,
    "",
    streak,
    "",
    "Wertung = Eingabe + Ausgabe. Cache wird angezeigt, zählt aber nicht.",
  ].join("\n");
}

/** Machine-readable output for `lott daily --json` (stable, P5 reads it). */
export const dailyJson = (rows, opts) => JSON.stringify({ ...dailyData(rows, opts), scoring: "input+output, cache not scored" }, null, 2);
