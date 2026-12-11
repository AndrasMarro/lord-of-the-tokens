import { useEffect, useMemo, useRef } from "react";
import { buildCalendar, yearStats } from "../calendar";
import { formatLongDate, translations, type Lang } from "../i18n";
import type { SeriesPoint, Share } from "../series";
import { ToolMark } from "./Brand";
import { formatCompactTokens, formatExactTokens, TOOL_LABELS } from "./UsageChart";
import "../year.css";

const MONDAY = Date.UTC(2024, 0, 1);

/** The last 12 months as a calendar, one square per day, darker the more was used; next to it the year, the biggest day and the tools. */
export function YearCalendar({
  series,
  today,
  lang,
  tools,
  activeTool,
  onSelectTool,
  onSelectDay,
}: {
  series: SeriesPoint[];
  today: string;
  lang: Lang;
  /** Tokens per tool over the 12 months, all tools (not narrowed by the filter). */
  tools: Share[];
  activeTool: string | null;
  onSelectTool: (tool: string | null) => void;
  onSelectDay?: (date: string) => void;
}) {
  const t = translations[lang].year;
  const cal = useMemo(() => buildCalendar(series, today), [series, today]);
  const scroller = useRef<HTMLDivElement>(null);
  const stats = useMemo(() => yearStats(series), [series]);

  const month = useMemo(() => new Intl.DateTimeFormat(lang, { month: "short", timeZone: "UTC" }), [lang]);
  const weekday = (i: number) => new Intl.DateTimeFormat(lang, { weekday: "short", timeZone: "UTC" }).format(new Date(MONDAY + i * 86_400_000));
  const monthOf = (i: number) => cal.weeks[i]?.[0]?.date.slice(5, 7);
  const yearOf = (i: number) => cal.weeks[i]?.[0]?.date.slice(0, 4);
  // A month name above the first week of the month, with the year where it begins (January and the very first label).
  const labels = cal.weeks.map((w, i) => {
    if (monthOf(i) === monthOf(i - 1) || (i === 0 && monthOf(1) !== monthOf(0))) return "";
    const name = month.format(new Date(`${w[0]!.date}T00:00:00Z`));
    return monthOf(i) === "01" || i <= 1 ? `${name} ${yearOf(i)}` : name;
  });

  const weekdayLong = (i: number) => new Intl.DateTimeFormat(lang, { weekday: "long", timeZone: "UTC" }).format(new Date(MONDAY + i * 86_400_000));
  const monthLong = (ym: string) => new Intl.DateTimeFormat(lang, { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${ym}-01T00:00:00Z`));
  const firstYear = cal.weeks[0]?.[0]?.date.slice(0, 4) ?? today.slice(0, 4);
  const lastYear = today.slice(0, 4);
  const maxTool = tools[0]?.tokens ?? 0;

  // On a small screen the newest weeks are the ones to see first.
  useEffect(() => {
    if (scroller.current) scroller.current.scrollLeft = scroller.current.scrollWidth;
  }, [cal]);

  return (
    <section className="card year-card" aria-label={t.title}>
      <div className="year-head">
        <h3 className="day-h year-title">{t.title}</h3>
        <p className="muted year-summary">{t.summary(cal.active)}</p>
      </div>
      <div className="year-layout">
        <div className="year-main">
          <div className="year-scroll" ref={scroller}>
            <div className="year-body">
              <div className="year-days" aria-hidden="true">
                {[0, 1, 2, 3, 4, 5, 6].map((i) => (
                  <span key={i}>{i === 0 || i === 2 || i === 4 ? weekday(i) : ""}</span>
                ))}
              </div>
              <div>
                <div className="year-months" aria-hidden="true">
                  {labels.map((l, i) => (
                    <span key={i}>{l}</span>
                  ))}
                </div>
                <div className="year-grid" role="img" aria-label={t.aria(cal.active)}>
                  {cal.weeks.flatMap((w, wi) =>
                    w.map((d, di) =>
                      d ? (
                        <div
                          key={d.date}
                          className={`year-cell year-l${d.level}${d.tokens > 0 && onSelectDay ? " year-click" : ""}${d.date === today ? " year-today" : ""}${d.date === cal.bestDate ? " year-best" : ""}`}
                          title={t.day(formatLongDate(d.date, lang), formatExactTokens(d.tokens, lang))}
                          onClick={d.tokens > 0 && onSelectDay ? () => onSelectDay(d.date) : undefined}
                        />
                      ) : (
                        <div key={`n${wi}-${di}`} className="year-cell year-none" />
                      ),
                    ),
                  )}
                </div>
              </div>
            </div>
          </div>
          <div className="year-legend" aria-hidden="true">
            <span>{t.less}</span>
            {[0, 1, 2, 3, 4].map((l) => (
              <i key={l} className={`year-cell year-l${l}`} />
            ))}
            <span>{t.more}</span>
          </div>
          {cal.active > 0 && (
            <dl className="year-stats">
              <div><dt>{t.statStreak}</dt><dd>{t.days(stats.longestStreak)}</dd></div>
              <div><dt>{t.statAvg}</dt><dd>{formatCompactTokens(stats.avgPerActiveDay)}</dd></div>
              {stats.busiestWeekday !== null && <div><dt>{t.statWeekday}</dt><dd>{weekdayLong(stats.busiestWeekday)}</dd></div>}
              {stats.busiestMonth && <div><dt>{t.statMonth}</dt><dd>{monthLong(stats.busiestMonth)}</dd></div>}
            </dl>
          )}
        </div>

        <aside className="year-side">
          <p className="year-years" aria-hidden="true">
            {firstYear === lastYear ? lastYear : `${firstYear}–${lastYear}`}
          </p>
          {cal.bestDate && (
            <button type="button" className="year-bestday" onClick={onSelectDay ? () => onSelectDay(cal.bestDate!) : undefined} disabled={!onSelectDay}>
              <span className="telemetry-label">{t.bestDay}</span>
              <strong>{formatLongDate(cal.bestDate, lang)}</strong>
              <span className="year-best-num">{formatCompactTokens(cal.best)} <span>TOKENS</span></span>
            </button>
          )}
          {tools.length > 0 && (
            <div>
              <h4 className="telemetry-label year-tools-title">{t.toolsTitle}</h4>
              <ul className="year-chips">
                {tools.map((s) => (
                  <li key={s.key}>
                    <button
                      type="button"
                      className={`year-chip ${activeTool === s.key ? "year-chip-on" : ""}`}
                      aria-pressed={activeTool === s.key}
                      title={t.toolsHelp}
                      onClick={() => onSelectTool(activeTool === s.key ? null : s.key)}
                    >
                      <ToolMark tool={s.key} />
                      <span>{TOOL_LABELS[s.key] ?? s.key}</span>
                      <span className="year-chip-n">{formatCompactTokens(s.tokens)}</span>
                      <i className="year-chip-bar" style={{ width: `${maxTool > 0 ? Math.max(6, (s.tokens / maxTool) * 100) : 0}%` }} />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </aside>
      </div>
    </section>
  );
}
