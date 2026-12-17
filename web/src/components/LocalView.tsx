import { lazy, Suspense, useCallback, useMemo, useState, type ChangeEvent } from "react";
import { coachOf, type NightHour } from "../coach";
import { costOf, formatUsd } from "../../../shared/cost.js";
import { addUtcDays, todayZurichDate } from "../../../shared/parseCore.js";
import { formatExactTokens } from "../format";
import { numberLocale, translations, type Lang } from "../i18n";
import { parseFiles } from "../parseLogs";
import { mergeModelSpellings, rowsInRange, toSeries, type DailyRow } from "../series";
import type { Theme } from "../theme";
import { StreakCard } from "./StreakCard";
import { UsageBreakdown } from "./UsageBreakdown";
import { UsageBarChart } from "./UsageChart";

const CoachModal = lazy(() => import("./CoachModal").then((m) => ({ default: m.CoachModal })));

type Props = { lang: Lang; theme: Theme; onLogin: () => void };

/**
 * Local mode: pick the log folder, see the overview and the coach without an account. Everything is computed in this
 * tab from the logs: nothing is sent and nothing is stored, closing the tab drops it. The leaderboard needs an account.
 */
export function LocalView({ lang, theme, onLogin }: Props) {
  const t = translations[lang];
  const L = t.local;
  const [rows, setRows] = useState<DailyRow[] | null>(null);
  const [hourly, setHourly] = useState<Array<{ date: string; hour: number; tokens: number }>>([]);
  const [status, setStatus] = useState<string | null>(null);
  const [coachOpen, setCoachOpen] = useState(false);
  const today = todayZurichDate();

  async function onPicked(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (files.length === 0) return;
    setStatus(L.reading);
    try {
      const usage = await parseFiles(files, (done, total) => setStatus(`${L.reading} ${done}/${total}`));
      if (usage.length === 0) {
        setStatus(L.noLogs);
        return;
      }
      setRows(mergeModelSpellings(usage.map(({ date, tool, model, input_tokens, output_tokens, cache_tokens }) => ({ date, tool, model, input_tokens, output_tokens, cache_tokens }))));
      setHourly(
        usage.flatMap((u) =>
          Object.entries(u.hours ?? {}).map(([h, tokens]) => ({ date: u.date, hour: Number(h), tokens })),
        ),
      );
      setStatus(null);
    } catch (err) {
      setStatus(err instanceof Error ? err.message : String(err));
    }
  }

  const last30 = useMemo(() => (rows ? rowsInRange(rows, "30d", today) : []), [rows, today]);
  const series = useMemo(() => toSeries(last30, 30, today), [last30, today]);
  const cost = useMemo(() => costOf(last30), [last30]);
  const coachSummary = useMemo(() => coachOf(last30), [last30]);
  const loadLocalHours = useCallback(async (): Promise<NightHour[]> => {
    const start = addUtcDays(today, -29);
    return hourly.filter((h) => h.date >= start).map(({ hour, tokens }) => ({ hour, tokens }));
  }, [hourly, today]);

  if (!rows) {
    return (
      <section className="card local-card">
        <h2>{L.title}</h2>
        <p className="muted">{L.text}</p>
        <label className="btn btn-secondary">
          {L.choose}
          <input type="file" multiple onChange={onPicked} style={{ display: "none" }} {...({ webkitdirectory: "", directory: "" } as Record<string, string>)} />
        </label>
        {status && <p className="sync-status" role="status">{status}</p>}
      </section>
    );
  }

  const total = series.reduce((s, p) => s + p.tokens, 0);
  const active = series.filter((p) => p.tokens > 0).length;
  return (
    <>
      <section className="card local-card">
        <div className="local-head">
          <h2>{L.resultTitle}</h2>
          <div className="local-actions">
            <button type="button" className="btn btn-primary btn-xs" onClick={onLogin}>{L.compare}</button>
            <button type="button" className="btn btn-secondary btn-xs" onClick={() => { setRows(null); setHourly([]); }}>{L.discard}</button>
          </div>
        </div>
        <dl className="local-kpis">
          <div><dt>{L.kpiTotal}</dt><dd>{formatExactTokens(total, lang)}</dd></div>
          <div><dt>{L.kpiDays}</dt><dd>{active} / 30</dd></div>
          {cost.pricedTokens > 0 && <div><dt>{t.kpiValue}</dt><dd>≈ {formatUsd(cost.usd, numberLocale(lang))}</dd></div>}
          {cost.pricedTokens > 0 && (
            <div>
              <dt>{t.coach.kpiLabel}</dt>
              <dd>
                <button type="button" className="coach-chip" onClick={() => setCoachOpen(true)}>
                  ✦ {coachSummary.enough && coachSummary.mix ? t.coach.kpiShare(Math.round(coachSummary.mix.topShare * 100)) : t.coach.kpiValue}
                </button>
              </dd>
            </div>
          )}
        </dl>
        <p className="muted local-note">{L.note}</p>
      </section>
      <StreakCard series={series} lang={lang} />
      <section className="card chart-card">
        <UsageBarChart series={series} lang={lang} theme={theme} />
      </section>
      <UsageBreakdown rows={last30} lang={lang} />
      {coachOpen && (
        <Suspense fallback={null}>
          <CoachModal lang={lang} open={coachOpen} rows={last30} today={today} loadHours={loadLocalHours} onClose={() => setCoachOpen(false)} />
        </Suspense>
      )}
    </>
  );
}
