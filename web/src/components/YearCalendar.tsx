import { useEffect, useMemo, useRef } from "react";
import { buildCalendar } from "../calendar";
import { formatLongDate, translations, type Lang } from "../i18n";
import type { SeriesPoint } from "../series";
import { formatCompactTokens, formatExactTokens } from "./UsageChart";
import "../year.css";

const MONDAY = Date.UTC(2024, 0, 1);

/** The last 12 months as a calendar, one square per day, darker the more was used. */
export function YearCalendar({
  series,
  today,
  lang,
  onSelectDay,
}: {
  series: SeriesPoint[];
  today: string;
  lang: Lang;
  onSelectDay?: (date: string) => void;
}) {
  const t = translations[lang].year;
  const cal = useMemo(() => buildCalendar(series, today), [series, today]);
  const scroller = useRef<HTMLDivElement>(null);

  const month = useMemo(() => new Intl.DateTimeFormat(lang, { month: "short", timeZone: "UTC" }), [lang]);
  const weekday = (i: number) => new Intl.DateTimeFormat(lang, { weekday: "short", timeZone: "UTC" }).format(new Date(MONDAY + i * 86_400_000));
  const monthOf = (i: number) => cal.weeks[i]?.[0]?.date.slice(5, 7);
  // A month name above the first week of the month. The very first column is skipped when the next one already starts a new month.
  const labels = cal.weeks.map((w, i) =>
    monthOf(i) !== monthOf(i - 1) && !(i === 0 && monthOf(1) !== monthOf(0)) ? month.format(new Date(`${w[0]!.date}T00:00:00Z`)) : "",
  );

  // On a small screen the newest weeks are the ones to see first.
  useEffect(() => {
    if (scroller.current) scroller.current.scrollLeft = scroller.current.scrollWidth;
  }, [cal]);

  return (
    <section className="card year-card" aria-label={t.title}>
      <div className="year-head">
        <h3 className="day-h year-title">{t.title}</h3>
        <p className="muted year-summary">{t.summary(cal.active, formatCompactTokens(cal.best))}</p>
      </div>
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
                      className={`year-cell year-l${d.level}${d.tokens > 0 && onSelectDay ? " year-click" : ""}${d.date === today ? " year-today" : ""}`}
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
    </section>
  );
}
