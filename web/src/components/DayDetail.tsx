import { useEffect, useMemo, useState } from "react";
import { costOf, formatUsd } from "../cost";
import { formatLongDate, numberLocale, translations, type Lang } from "../i18n";
import { toDayDetail, toHourly, type HourRow } from "../dayDetail";
import type { DailyRow } from "../series";
import { Modal } from "./Modal";
import { formatExactTokens, TOOL_LABELS } from "./UsageChart";

type Props = {
  lang: Lang;
  /** ISO date of the selected day, or null when closed. */
  date: string | null;
  rows: DailyRow[];
  /** Loads the hourly counters of one day. Must be a stable function (useCallback). */
  loadHours: (date: string) => Promise<HourRow[]>;
  onClose: () => void;
};

type HoursState = { status: "loading" } | { status: "error" } | { status: "ok"; values: number[] };

function HourChart({ lang, state }: { lang: Lang; state: HoursState }) {
  const t = translations[lang];
  if (state.status === "loading") return <p className="muted">{t.dayHoursLoading}</p>;
  if (state.status === "error") return <p className="muted">{t.dayHoursError}</p>;
  const max = Math.max(...state.values);
  if (max === 0) return <p className="muted">{t.dayHoursNone}</p>;
  const peak = state.values.indexOf(max);
  return (
    <>
      <p className="muted day-peak">{t.dayHoursPeak(peak)}</p>
      <div className="hour-chart" role="img" aria-label={t.dayHoursPeak(peak)}>
        {state.values.map((n, h) => (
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

export function DayDetail({ lang, date, rows, loadHours, onClose }: Props) {
  const t = translations[lang];
  const d = useMemo(() => (date ? toDayDetail(rows, date) : null), [rows, date]);
  const fmt = (n: number) => formatExactTokens(n, lang);
  const cost = useMemo(() => (date ? costOf(rows.filter((r) => r.date === date)) : null), [rows, date]);
  const maxModel = d?.models[0]?.score || 1;
  const [hours, setHours] = useState<HoursState>({ status: "loading" });

  useEffect(() => {
    if (!date) return;
    let cancelled = false;
    setHours({ status: "loading" });
    loadHours(date).then(
      (r) => !cancelled && setHours({ status: "ok", values: toHourly(r) }),
      () => !cancelled && setHours({ status: "error" }),
    );
    return () => {
      cancelled = true;
    };
  }, [date, loadHours]);

  return (
    <Modal open={date !== null} onClose={onClose} title={date ? formatLongDate(date, lang) : ""} closeLabel={t.modalClose}>
      {d && d.models.length === 0 && <p className="muted">{t.dayEmpty}</p>}
      {d && d.models.length > 0 && (
        <>
          <p className="day-total">
            <span className="day-total-num">{fmt(d.score)}</span>
            <span className="muted">{t.dayScoreLabel}</span>
          </p>

          <dl className="day-kpis">
            <div><dt>{t.tokenInput}</dt><dd>{fmt(d.input)}</dd></div>
            <div><dt>{t.tokenOutput}</dt><dd>{fmt(d.output)}</dd></div>
            <div><dt>{t.tokenCache}</dt><dd className="day-dim">{fmt(d.cache)}</dd></div>
          </dl>
          {cost && cost.pricedTokens > 0 && (
            <p className="muted day-cost">{t.cost.dayCost(formatUsd(cost.usd, numberLocale(lang)))}</p>
          )}

          {d.tools.length > 1 && (
            <>
              <h3 className="day-h">{t.dayByTool}</h3>
              <ul className="day-list">
                {d.tools.map((x) => (
                  <li key={x.tool}>
                    <span>{TOOL_LABELS[x.tool] ?? x.tool}</span>
                    <span className="day-num">{fmt(x.score)}</span>
                  </li>
                ))}
              </ul>
            </>
          )}

          <h3 className="day-h">{t.dayByModel}</h3>
          <ul className="day-models">
            {d.models.map((m) => (
              <li key={`${m.tool}|${m.model}`}>
                <div className="day-model-top">
                  <span className="day-model-name">{m.model}</span>
                  <span className="day-num">{fmt(m.score)}</span>
                </div>
                <div className="day-bar" aria-hidden="true">
                  <span style={{ width: `${Math.max(2, (m.score / maxModel) * 100)}%` }} />
                </div>
                <div className="day-model-sub">
                  {TOOL_LABELS[m.tool] ?? m.tool} · {fmt(m.input)} {t.tokenInput.toLowerCase()} · {fmt(m.output)}{" "}
                  {t.tokenOutput.toLowerCase()} · <span className="day-dim">{fmt(m.cache)} cache</span>
                </div>
              </li>
            ))}
          </ul>

          <h3 className="day-h">{t.dayHoursTitle}</h3>
          <HourChart lang={lang} state={hours} />
        </>
      )}
      <p className="muted day-note">{t.dayTimeNote}</p>
    </Modal>
  );
}
