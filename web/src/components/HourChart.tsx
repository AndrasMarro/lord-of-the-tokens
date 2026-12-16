import type { HourRow } from "../dayDetail";
import { translations, type Lang } from "../i18n";
import { formatExactTokens } from "./UsageChart";

export type HoursState = { status: "loading" } | { status: "error" } | { status: "ok"; rows: HourRow[] };

export function HourChart({ lang, state, values }: { lang: Lang; state: HoursState; values: number[] }) {
  const t = translations[lang];
  if (state.status === "loading") return <p className="muted">{t.dayHoursLoading}</p>;
  if (state.status === "error") return <p className="muted">{t.dayHoursError}</p>;
  const max = Math.max(...values);
  if (max === 0) return <p className="muted">{t.dayHoursNone}</p>;
  const peak = values.indexOf(max);
  return (
    <>
      <p className="muted day-peak">{t.dayHoursPeak(peak)}</p>
      <div className="hour-chart" role="img" aria-label={t.dayHoursPeak(peak)}>
        {values.map((n, h) => (
          <div key={h} className="hour-col" title={`${String(h).padStart(2, "0")}:00 · ${formatExactTokens(n, lang)}`}>
            <span className={h === peak ? "hour-bar hour-bar-peak" : "hour-bar"} style={{ height: n > 0 ? `${Math.max(4, (n / max) * 100)}%` : "0" }} />
          </div>
        ))}
      </div>
      <div className="hour-axis" aria-hidden="true">
        {[0, 6, 12, 18].map((h) => <span key={h}>{String(h).padStart(2, "0")}</span>)}
      </div>
    </>
  );
}
