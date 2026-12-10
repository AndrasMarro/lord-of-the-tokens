import { useMemo } from "react";
import { formatLongDate, translations, type Lang } from "../i18n";
import { toDayDetail } from "../dayDetail";
import type { DailyRow } from "../series";
import { Modal } from "./Modal";
import { formatExactTokens, TOOL_LABELS } from "./UsageChart";

type Props = {
  lang: Lang;
  /** ISO date of the selected day, or null when closed. */
  date: string | null;
  rows: DailyRow[];
  onClose: () => void;
};

export function DayDetail({ lang, date, rows, onClose }: Props) {
  const t = translations[lang];
  const d = useMemo(() => (date ? toDayDetail(rows, date) : null), [rows, date]);
  const fmt = (n: number) => formatExactTokens(n, lang);
  const maxModel = d?.models[0]?.score || 1;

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
        </>
      )}
      <p className="muted day-note">{t.dayTimeNote}</p>
    </Modal>
  );
}
