import { useMemo, useState } from "react";
import { MID_MODEL, MIN_DAYS, MIN_USD, TIPS, TOP_SHARE_CALL, coachOf, readTried, shareAround, subscriptionMultiple, writeTried, type TipId } from "../coach";
import { formatUsd } from "../cost";
import { ecoFigures } from "../eco";
import { numberLocale, translations, type Lang } from "../i18n";
import type { DailyRow } from "../series";
import { Modal } from "./Modal";
import "../eco.css";
import "../coach.css";

type Props = {
  lang: Lang;
  open: boolean;
  /** Rows of the last 30 days, all tools. The Coach does not follow the range switch. */
  rows: DailyRow[];
  /** Today in Zurich time, for the "I tried it" marker. */
  today: string;
  onClose: () => void;
};

const SUB_KEY = "lott_sub_usd";

/** Coach (beta): hints on saving, read from the counters of the last 30 days. See coach.ts for the rules. */
export function CoachModal({ lang, open, rows, today, onClose }: Props) {
  const t = translations[lang];
  const c = t.coach;
  const locale = numberLocale(lang);
  const coach = useMemo(() => coachOf(rows), [rows]);
  const [tried, setTried] = useState(readTried);
  const [sub, setSub] = useState(() => {
    try {
      return localStorage.getItem(SUB_KEY) ?? "";
    } catch {
      return "";
    }
  });

  const setSubPrice = (v: string) => {
    setSub(v);
    try {
      localStorage.setItem(SUB_KEY, v);
    } catch {
      /* the value just does not stick */
    }
  };
  const toggleTried = (id: TipId) => {
    const next = { ...tried };
    if (next[id]) delete next[id];
    else next[id] = today;
    setTried(next);
    writeTried(next);
  };

  const topPct = coach.mix ? Math.round(coach.mix.topShare * 100) : 0;
  const times = subscriptionMultiple(coach.usd, Number(sub));
  const whatIfFigures = coach.whatIf ? ecoFigures({ wh: coach.whatIf.wh, waterMl: 0, co2g: coach.whatIf.co2g, lines: [] }, lang) : null;
  const around = tried.model ? shareAround(rows, tried.model) : null;

  return (
    <Modal open={open} onClose={onClose} title={c.title} closeLabel={t.modalClose}>
      <p className="muted">{c.lead}</p>

      {!coach.enough ? (
        <p className="coach-card">{c.notEnough(coach.days, formatUsd(coach.usd, locale), MIN_DAYS, MIN_USD)}</p>
      ) : (
        <>
          {coach.mix && (
            <section className="coach-card">
              <h3 className="day-h">{c.mixTitle}</h3>
              <p>{coach.mix.topShare >= TOP_SHARE_CALL ? c.mixCall(topPct, coach.mix.topModel ?? "") : c.mixOk(topPct)}</p>
              <div className="day-bar" aria-hidden="true"><span style={{ width: `${Math.max(2, topPct)}%` }} /></div>
            </section>
          )}

          {coach.whatIf && whatIfFigures && (
            <section className="coach-card">
              <h3 className="day-h">{c.whatIfTitle}</h3>
              <p>{c.whatIf(MID_MODEL, formatUsd(coach.whatIf.usd, locale), whatIfFigures.energy, whatIfFigures.co2)}</p>
              <p className="muted eco-period">{c.whatIfNote}</p>
            </section>
          )}

          <section className="coach-card">
            <h3 className="day-h">{c.subTitle}</h3>
            <label className="coach-sub">
              <span>{c.subLabel}</span>
              <input type="number" min="0" step="1" inputMode="decimal" value={sub} onChange={(e) => setSubPrice(e.target.value)} />
            </label>
            <p className="muted eco-period">{c.subHint}</p>
            {times !== null && (
              <p>{times >= 1 ? c.subMore(times.toLocaleString(locale, { maximumFractionDigits: 1 }), formatUsd(coach.usd, locale)) : c.subLess(formatUsd(coach.usd, locale))}</p>
            )}
          </section>
        </>
      )}

      <h3 className="day-h">{c.tipsTitle}</h3>
      <ul className="coach-tips">
        {TIPS.map((tip) => {
          const text = c.tips[tip.id];
          const date = tried[tip.id];
          return (
            <li key={tip.id}>
              <details>
                <summary>
                  {text.title}
                  {date && <span className="coach-done"> ✓</span>}
                </summary>
                <p>{text.text}</p>
                <p className="coach-tip-actions">
                  <button type="button" className="coach-btn" onClick={() => toggleTried(tip.id)}>
                    {date ? c.untry : c.tried}
                  </button>
                  {date && <span className="muted">{c.triedOn(date)}</span>}
                  {tip.link && <a href={tip.link} target="_blank" rel="noreferrer">{c.sourceLabel}</a>}
                </p>
                {tip.id === "model" && date && around && (
                  <p className="muted eco-period">{c.beforeAfter(Math.round(around.before * 100), Math.round(around.after * 100))}</p>
                )}
              </details>
            </li>
          );
        })}
      </ul>
      <p className="muted day-note">{c.disclaimer}</p>
    </Modal>
  );
}
