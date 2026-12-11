import { useEffect, useMemo, useState, type ReactNode } from "react";
import { costOf, formatUsd } from "../cost";
import { formatLongDate, numberLocale, translations, type Lang } from "../i18n";
import {
  matchesFilter,
  toDayDetail,
  toHourDetails,
  toHourly,
  type DayFilter,
  type HourDetail,
  type HourRow,
} from "../dayDetail";
import type { DailyRow } from "../series";
import { Modal } from "./Modal";
import { ModelName, ToolMark, ToolName } from "./Brand";
import { formatCompactTokens, formatExactTokens, TOOL_LABELS } from "./UsageChart";

type Props = {
  lang: Lang;
  /** ISO date of the selected day, or null when closed. */
  date: string | null;
  rows: DailyRow[];
  /** Loads the hourly counters of one day. Must be a stable function (useCallback). Without it no hours are shown. */
  loadHours?: (date: string) => Promise<HourRow[]>;
  onClose: () => void;
};

export type HoursState = { status: "loading" } | { status: "error" } | { status: "ok"; rows: HourRow[] };

const NO_FILTER: DayFilter = { tool: null, model: null };

const hourRange = (h: number) => `${String(h).padStart(2, "0")}:00–${String((h + 1) % 24).padStart(2, "0")}:00`;

function Chips({
  label,
  allLabel,
  value,
  options,
  onChange,
}: {
  label: string;
  allLabel: string;
  value: string | null;
  options: { key: string; label: string; mark?: ReactNode }[];
  onChange: (v: string | null) => void;
}) {
  return (
    <div className="segmented day-filter" role="group" aria-label={label}>
      <button type="button" className={`seg-btn ${value === null ? "seg-btn-active" : ""}`} aria-pressed={value === null} onClick={() => onChange(null)}>
        {allLabel}
      </button>
      {options.map((o) => (
        <button key={o.key} type="button" className={`seg-btn ${value === o.key ? "seg-btn-active" : ""}`} aria-pressed={value === o.key} onClick={() => onChange(o.key)}>
          {o.mark}
          {o.label}
        </button>
      ))}
    </div>
  );
}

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

function HourList({ lang, details }: { lang: Lang; details: HourDetail[] }) {
  const t = translations[lang];
  if (details.length === 0) return null;
  return (
    <details className="hour-detail" open>
      <summary>{t.dayHoursListTitle(details.length)}</summary>
      <ul className="day-list">
        {details.map((d) => (
          <li key={d.hour}>
            <span className="hour-label">
              {hourRange(d.hour)}
              <span className="day-model-sub">
                {d.models.map((m) => `${m.model} ${formatCompactTokens(m.tokens)}`).join(" · ")}
              </span>
            </span>
            <span className="day-num">{formatExactTokens(d.tokens, lang)}</span>
          </li>
        ))}
      </ul>
    </details>
  );
}

export function DayDetail({ lang, date, rows, loadHours, onClose }: Props) {
  const t = translations[lang];
  const fmt = (n: number) => formatExactTokens(n, lang);
  const [filter, setFilter] = useState<DayFilter>(NO_FILTER);
  const [hours, setHours] = useState<HoursState>({ status: "loading" });

  const dayRows = useMemo(() => (date ? rows.filter((r) => r.date === date) : []), [rows, date]);
  const all = useMemo(() => (date ? toDayDetail(dayRows, date) : null), [dayRows, date]);
  const shown = useMemo(() => dayRows.filter((r) => matchesFilter(filter, r)), [dayRows, filter]);
  const d = useMemo(() => (date ? toDayDetail(shown, date) : null), [shown, date]);
  const cost = useMemo(() => costOf(shown), [shown]);
  const maxModel = d?.models[0]?.score || 1;

  const keep = (r: HourRow) => matchesFilter(filter, r);
  const hourValues = useMemo(() => (hours.status === "ok" ? toHourly(hours.rows, keep) : []), [hours, filter]); // eslint-disable-line react-hooks/exhaustive-deps
  const hourDetails = useMemo(() => (hours.status === "ok" ? toHourDetails(hours.rows, keep) : []), [hours, filter]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    setFilter(NO_FILTER);
    if (!date || !loadHours) return;
    let cancelled = false;
    setHours({ status: "loading" });
    loadHours(date).then(
      (r) => !cancelled && setHours({ status: "ok", rows: r }),
      () => !cancelled && setHours({ status: "error" }),
    );
    return () => {
      cancelled = true;
    };
  }, [date, loadHours]);

  // Models can only be narrowed down once a tool is chosen (or there is only one tool).
  const toolOptions = (all?.tools ?? []).map((x) => ({ key: x.tool, label: TOOL_LABELS[x.tool] ?? x.tool, mark: <ToolMark tool={x.tool} /> }));
  const modelScope = (all?.models ?? []).filter((m) => filter.tool === null ? toolOptions.length === 1 : m.tool === filter.tool);
  const modelOptions = modelScope.length > 1 ? modelScope.map((m) => ({ key: m.model, label: m.model })) : [];

  return (
    <Modal open={date !== null} onClose={onClose} title={date ? formatLongDate(date, lang) : ""} closeLabel={t.modalClose} wide={loadHours !== undefined}>
      {d && all && all.models.length === 0 && <p className="muted">{t.dayEmpty}</p>}
      {d && all && all.models.length > 0 && (
        <>
          {(toolOptions.length > 1 || modelOptions.length > 0) && (
            <div className="day-filters">
              {toolOptions.length > 1 && (
                <Chips
                  label={t.dayFilterTool}
                  allLabel={t.dayFilterAll}
                  value={filter.tool}
                  options={toolOptions}
                  onChange={(tool) => setFilter({ tool, model: null })}
                />
              )}
              {modelOptions.length > 0 && (
                <Chips
                  label={t.dayFilterModel}
                  allLabel={t.dayFilterAll}
                  value={filter.model}
                  options={modelOptions}
                  onChange={(model) => setFilter({ ...filter, model })}
                />
              )}
            </div>
          )}

          <div className={loadHours ? "day-cols" : "day-cols day-cols-one"}>
            <div>
              <p className="day-total">
                <span className="day-total-num">{fmt(d.score)}</span>
                <span className="muted">{t.dayScoreLabel}</span>
              </p>

              <dl className="day-kpis">
                <div><dt>{t.tokenInput}</dt><dd>{fmt(d.input)}</dd></div>
                <div><dt>{t.tokenOutput}</dt><dd>{fmt(d.output)}</dd></div>
                <div><dt>{t.tokenCache}</dt><dd className="day-dim">{fmt(d.cache)}</dd></div>
              </dl>
              {cost.pricedTokens > 0 && (
                <p className="muted day-cost">{t.cost.dayCost(formatUsd(cost.usd, numberLocale(lang)))}</p>
              )}

              {d.tools.length > 1 && (
                <>
                  <h3 className="day-h">{t.dayByTool}</h3>
                  <ul className="day-list">
                    {d.tools.map((x) => (
                      <li key={x.tool}>
                        <ToolName tool={x.tool} label={TOOL_LABELS[x.tool] ?? x.tool} />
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
                      <span className="day-model-name"><ModelName model={m.model} /></span>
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
            </div>

            {loadHours && (
              <div>
                <h3 className="day-h day-h-first">{t.dayHoursTitle}</h3>
                <HourChart lang={lang} state={hours} values={hourValues} />
                <HourList lang={lang} details={hourDetails} />
              </div>
            )}
          </div>
        </>
      )}
      {loadHours && <p className="muted day-note">{t.dayTimeNote}</p>}
    </Modal>
  );
}
