import { useMemo, useState } from "react";
import { coachOf } from "../coach";
import { costOf } from "../../../shared/cost.js";
import { addUtcDays } from "../../../shared/parseCore.js";
import { ecoOf } from "../eco";
import { translations, type Lang } from "../i18n";
import type { LimitReading } from "../limits";
import { RANGES, bucketSeries, rangeDays, rowsInRange, toBreakdown, toSeries, type DailyRow, type Granularity, type Range } from "../series";
import type { Theme } from "../theme";
import type { HourRow } from "../dayDetail";
import { LimitsCard } from "./LimitsCard";
import { OverviewHero } from "./OverviewHero";
import { StreakCard } from "./StreakCard";
import { TodayHours } from "./TodayHours";
import { ToolFilter } from "./ToolFilter";
import { UsageBreakdown } from "./UsageBreakdown";
import { UsageBarChart } from "./UsageChart";
import { YearCalendar } from "./YearCalendar";

type Props = {
  lang: Lang;
  theme: Theme;
  demoMode: boolean;
  todayZurich: string;
  reloadKey: number;
  loadingData: boolean;
  rows: DailyRow[];
  range: Range;
  onChangeRange: (next: Range) => void;
  dashTool: string | null;
  onSelectTool: (tool: string | null) => void;
  limits: LimitReading | null;
  realtimeLive: boolean;
  staleAt: number | null;
  lastSynced: Date | null;
  lastUpload: Date | null;
  queued: number;
  loadHours: (date: string) => Promise<HourRow[]>;
  onOpenCoach: () => void;
  onOpenCost: () => void;
  onOpenEco: () => void;
  onSelectDay: (date: string) => void;
  onOpenSync: () => void;
};

export function OverviewPage({
  lang,
  theme,
  demoMode,
  todayZurich,
  reloadKey,
  loadingData,
  rows,
  range,
  onChangeRange,
  dashTool,
  onSelectTool,
  limits,
  realtimeLive,
  staleAt,
  lastSynced,
  lastUpload,
  queued,
  loadHours,
  onOpenCoach,
  onOpenCost,
  onOpenEco,
  onSelectDay,
  onOpenSync,
}: Props) {
  const t = translations[lang];
  const [gran, setGran] = useState<Granularity>(() => {
    const saved = localStorage.getItem("lott_gran");
    return saved === "week" || saved === "month" ? saved : "day";
  });

  const rangeNames: Record<Range, string> = {
    today: t.timeframeToday,
    "7d": t.timeframe7d,
    "30d": t.timeframe30d,
    all: t.timeframeAll,
  };
  const toolsInRows = useMemo(
    () => [...new Set(rows.map((r) => r.tool).filter((x): x is string => !!x))].sort(),
    [rows],
  );
  const activeTool = dashTool && toolsInRows.includes(dashTool) ? dashTool : null;
  const rangeRows = useMemo(() => rowsInRange(rows, range, todayZurich), [rows, range, todayZurich]);
  const shownRows = useMemo(
    () => (activeTool ? rangeRows.filter((r) => r.tool === activeTool) : rangeRows),
    [rangeRows, activeTool],
  );
  const coachSummary = useMemo(() => coachOf(rowsInRange(rows, "30d", todayZurich)), [rows, todayZurich]);
  const streakSeries = useMemo(() => toSeries(rows, 30, todayZurich), [rows, todayZurich]);
  const series = useMemo(
    () => toSeries(shownRows, rangeDays(range, rows, todayZurich), todayZurich),
    [rows, shownRows, range, todayZurich],
  );

  const granOptions: Granularity[] = range === "all" ? ["day", "week", "month"] : range === "30d" ? ["day", "week"] : [];
  const unit: Granularity = granOptions.includes(gran) ? gran : "day";
  const chartSeries = useMemo(() => bucketSeries(series, unit), [series, unit]);
  const granNames: Record<Granularity, string> = { day: t.granDay, week: t.granWeek, month: t.granMonth };

  const totalTokens = useMemo(() => series.reduce((sum, p) => sum + p.tokens, 0), [series]);
  const cost = useMemo(() => costOf(shownRows), [shownRows]);
  const yearSeries = useMemo(
    () => (range === "all" ? toSeries(shownRows, 371, todayZurich) : []),
    [range, shownRows, todayZurich],
  );
  const yearTools = useMemo(() => {
    if (range !== "all") return [];
    const cutoff = addUtcDays(todayZurich, -371);
    return toBreakdown(rows.filter((r) => r.date > cutoff)).byTool;
  }, [range, rows, todayZurich]);
  const eco = useMemo(() => ecoOf(rangeRows), [rangeRows]);
  const newestDay = useMemo(() => rows.reduce<string | null>((m, r) => (m === null || r.date > m ? r.date : m), null), [rows]);
  const todayTokens = series[series.length - 1]?.tokens ?? 0;
  const activeDays = useMemo(() => series.filter((p) => p.tokens > 0).length, [series]);

  return (
    <>
      <div className="range-bar">
        {(cost.pricedTokens > 0 || coachSummary.usd > 0) && (
          <button type="button" className="coach-chip" data-tour="coach" title={t.coach.kpiHint} onClick={onOpenCoach}>
            <span aria-hidden="true">✦</span>{" "}
            {coachSummary.enough && coachSummary.mix
              ? `Coach · ${t.coach.kpiShare(Math.round(coachSummary.mix.topShare * 100))}`
              : t.coach.kpiLabel}
          </button>
        )}
        <div className="segmented" role="group" aria-label={t.rangeAria}>
          {RANGES.map((r) => (
            <button key={r} type="button" className={`seg-btn ${range === r ? "seg-btn-active" : ""}`} aria-pressed={range === r} onClick={() => onChangeRange(r)}>
              {rangeNames[r]}
            </button>
          ))}
        </div>
      </div>

      <OverviewHero
        lang={lang}
        demoMode={demoMode}
        rangeLabel={rangeNames[range]}
        totalTokens={totalTokens}
        todayTokens={todayTokens}
        activeDays={activeDays}
        totalDays={series.length}
        cost={cost}
        eco={eco}
        realtimeLive={realtimeLive}
        staleAt={staleAt}
        lastSynced={lastSynced}
        lastUpload={lastUpload}
        newestDay={newestDay}
        queued={queued}
        onOpenCost={onOpenCost}
        onOpenEco={onOpenEco}
      />

      <StreakCard series={streakSeries} lang={lang} />
      {limits && <LimitsCard lang={lang} reading={limits} />}

      <section className="card chart-card" data-tour="chart">
        {!loadingData && toolsInRows.length > 1 && (
          <ToolFilter
            tools={toolsInRows}
            value={activeTool}
            onChange={onSelectTool}
            allLabel={t.toolAll}
            ariaLabel={t.toolFilterAria}
          />
        )}
        {loadingData ? (
          <p className="muted">{t.loadingUsage}</p>
        ) : rows.length === 0 ? (
          <div className="empty-state">
            <p>
              {t.emptyUsageBefore}{" "}
              <strong>{t.emptyUsageStrong}</strong>{" "}
              {t.emptyUsageAfter}
            </p>
            <button type="button" className="btn btn-secondary btn-xs" onClick={onOpenSync}>
              {t.emptyOpenSyncCta}
            </button>
          </div>
        ) : range === "today" ? (
          <TodayHours lang={lang} date={todayZurich} loadHours={loadHours} tool={activeTool} refreshKey={reloadKey} />
        ) : (
          <UsageBarChart
            series={chartSeries}
            unit={unit}
            lang={lang}
            theme={theme}
            onSelectDay={unit === "day" ? onSelectDay : undefined}
            headerRight={
              granOptions.length > 0 ? (
                <div className="segmented" role="group" aria-label={t.granAria}>
                  {granOptions.map((g) => (
                    <button
                      key={g}
                      type="button"
                      className={`seg-btn ${unit === g ? "seg-btn-active" : ""}`}
                      aria-pressed={unit === g}
                      onClick={() => {
                        setGran(g);
                        localStorage.setItem("lott_gran", g);
                      }}
                    >
                      {granNames[g]}
                    </button>
                  ))}
                </div>
              ) : undefined
            }
          />
        )}
      </section>

      {!loadingData && range === "all" && rows.length > 0 && (
        <YearCalendar series={yearSeries} today={todayZurich} lang={lang} tools={yearTools} activeTool={activeTool} onSelectTool={onSelectTool} onSelectDay={onSelectDay} />
      )}

      {!loadingData && rows.length > 0 && <UsageBreakdown rows={rangeRows} lang={lang} />}
    </>
  );
}
