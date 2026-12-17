import { useEffect, useMemo, useState } from "react";
import {
  MID_MODEL,
  MIN_DAYS,
  MIN_USD,
  TIPS,
  TOP_SHARE_CALL,
  coachOf,
  nextStepOf,
  nightShiftOf,
  outlierOf,
  readTried,
  shareAround,
  subscriptionMultiple,
  writeTried,
  type NightHour,
  type TipId,
} from "../coach";
import { isStale } from "../playbook";
import { formatUsd } from "../../../shared/cost.js";
import { ecoFigures } from "../eco";
import { formatShortDate, numberLocale, translations, type Lang } from "../i18n";
import { formatCompactTokens } from "../format";
import type { DailyRow } from "../series";
import { CoachIcon, accentOf } from "./CoachIcon";

type CoachCopy = (typeof translations)["en"]["coach"];

const SUB_KEY = "lott_sub_usd";
const IMPACT_LEVEL = { high: 3, mid: 2, low: 1 } as const;

/** Text with `commands` between backticks, shown as code. */
function withCode(text: string) {
  return text.split("`").map((part, i) => (i % 2 ? <code key={i}>{part}</code> : part));
}

export function CoachSaveTab({
  c,
  lang,
  open,
  rows,
  today,
  onSelectDay,
  loadHours,
  onOpenTools,
}: {
  c: CoachCopy;
  lang: Lang;
  open: boolean;
  rows: DailyRow[];
  today: string;
  onSelectDay?: (date: string) => void;
  loadHours?: () => Promise<NightHour[]>;
  onOpenTools: () => void;
}) {
  const locale = numberLocale(lang);
  const coach = useMemo(() => coachOf(rows), [rows]);
  const [hours, setHours] = useState<NightHour[]>([]);
  const [tried, setTried] = useState(readTried);

  useEffect(() => {
    if (!open || !loadHours) return;
    let cancelled = false;
    loadHours().then(
      (data) => { if (!cancelled) setHours(data); },
      () => { if (!cancelled) setHours([]); },
    );
    return () => { cancelled = true; };
  }, [open, loadHours]);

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
  const outlier = useMemo(() => outlierOf(rows), [rows]);
  const night = useMemo(() => nightShiftOf(hours), [hours]);
  const step = useMemo(() => nextStepOf(rows), [rows]);
  const triedCount = TIPS.filter((tip) => tried[tip.id]).length;

  return (
    <>
      <p className="muted coach-lead">{c.lead}</p>

      <h3 className="day-h">{c.numbersTitle}</h3>
      {!coach.enough ? (
        <p className="coach-card">{c.notEnough(coach.days, formatUsd(coach.usd, locale), MIN_DAYS, MIN_USD)}</p>
      ) : (
        <div className="coach-numbers">
          {coach.mix && (
            <section className="coach-card" style={accentOf("mix")}>
              <h4 className="coach-card-h"><CoachIcon id="mix" size={26} />{c.mixTitle}</h4>
              <p className="coach-big">{topPct} %</p>
              <div className="day-bar" aria-hidden="true"><span style={{ width: `${Math.max(2, topPct)}%` }} /></div>
              <p>{coach.mix.topShare >= TOP_SHARE_CALL ? c.mixCall(topPct, coach.mix.topModel ?? "") : c.mixOk(topPct)}</p>
            </section>
          )}

          {coach.whatIf && whatIfFigures && (
            <section className="coach-card" style={accentOf("whatIf")}>
              <h4 className="coach-card-h"><CoachIcon id="whatIf" size={26} />{c.whatIfTitle}</h4>
              <p className="coach-big">− {formatUsd(coach.whatIf.usd, locale)}</p>
              <p>{c.whatIf(MID_MODEL, formatUsd(coach.whatIf.usd, locale), whatIfFigures.energy, whatIfFigures.co2)}</p>
              <p className="muted eco-period">{c.whatIfNote}</p>
            </section>
          )}

          <section className="coach-card" style={accentOf("sub")}>
            <h4 className="coach-card-h"><CoachIcon id="sub" size={26} />{c.subTitle}</h4>
            {times !== null && <p className="coach-big">{times >= 1 ? `${times.toLocaleString(locale, { maximumFractionDigits: 1 })} ×` : "< 1 ×"}</p>}
            <label className="coach-sub">
              <span>{c.subLabel}</span>
              <input type="number" min="0" step="1" inputMode="decimal" value={sub} onChange={(e) => setSubPrice(e.target.value)} />
            </label>
            <p className="muted eco-period">{c.subHint}</p>
            {times !== null && (
              <p>{times >= 1 ? c.subMore(times.toLocaleString(locale, { maximumFractionDigits: 1 }), formatUsd(coach.usd, locale)) : c.subLess(formatUsd(coach.usd, locale))}</p>
            )}
          </section>

          {outlier && (
            <section className="coach-card" style={accentOf("outlier")}>
              <h4 className="coach-card-h"><CoachIcon id="outlier" size={26} />{c.outlierTitle}</h4>
              <p className="coach-big">{outlier.factor.toLocaleString(locale, { maximumFractionDigits: 1 })} ×</p>
              <p>{c.outlier(formatShortDate(outlier.date, lang), formatCompactTokens(outlier.tokens), outlier.factor.toLocaleString(locale, { maximumFractionDigits: 1 }))}</p>
              {onSelectDay && <p className="coach-tip-actions"><button type="button" className="coach-btn" onClick={() => onSelectDay(outlier.date)}>{c.outlierButton}</button></p>}
            </section>
          )}

          {night && (
            <section className="coach-card" style={accentOf("night")}>
              <h4 className="coach-card-h"><CoachIcon id="night" size={26} />{c.nightTitle}</h4>
              <p className="coach-big">{Math.round(night.share * 100)} %</p>
              <div className="day-bar" aria-hidden="true"><span style={{ width: `${Math.max(2, Math.round(night.share * 100))}%` }} /></div>
              <p>{c.night(Math.round(night.share * 100), formatCompactTokens(night.nightTokens))}</p>
            </section>
          )}

          {step && (
            <section className="coach-card" style={accentOf("step")}>
              <h4 className="coach-card-h"><CoachIcon id="step" size={26} />{c.stepTitle}</h4>
              <p>{step.next === "skills" ? c.stepSkills : c.stepAgents(step.tools)}</p>
              {step.next === "skills" && <p className="coach-tip-actions"><button type="button" className="coach-btn" onClick={onOpenTools}>{c.stepButton}</button></p>}
            </section>
          )}
        </div>
      )}

      <div className="coach-tips-head">
        <h3 className="day-h">{c.tipsTitle}</h3>
        <span className="coach-progress muted">{c.triedCount(triedCount, TIPS.length)}</span>
      </div>
      <div className="coach-progress-bar" aria-hidden="true"><span style={{ width: `${(triedCount / TIPS.length) * 100}%` }} /></div>
      <ul className="coach-tips">
        {TIPS.map((tip, i) => {
          const text = c.tips[tip.id];
          const date = tried[tip.id];
          return (
            <li key={tip.id} className={`coach-tip ${date ? "coach-tip-done" : ""}`} style={accentOf(tip.id)}>
              <div className="coach-tip-top">
                <span className="coach-icon-wrap">
                  <CoachIcon id={tip.id} />
                  {date && <span className="coach-done-badge" aria-hidden="true">✓</span>}
                </span>
                <h4 className="coach-tip-title"><span className="coach-tip-no">{i + 1}</span>{text.title}</h4>
              </div>
              <span className={`coach-impact coach-impact-${tip.impact}`} title={c.impactLabel}>
                <span className="coach-dots" aria-hidden="true">{[0, 1, 2].map((d) => <i key={d} className={d < IMPACT_LEVEL[tip.impact] ? "on" : ""} />)}</span>
                {c.impactLabel.split(" ")[0]}: {c.impact[tip.impact]}
              </span>
              <p className="coach-tip-text">{text.text}</p>
              <details className="coach-steps">
                <summary>{c.stepsLabel}</summary>
                <ul>
                  {text.steps.map((stepText) => (
                    <li key={stepText}>{withCode(stepText)}</li>
                  ))}
                </ul>
              </details>
              <p className="coach-tip-actions">
                <button type="button" className="coach-btn" onClick={() => toggleTried(tip.id)}>
                  {date ? c.untry : c.tried}
                </button>
                {date && <span className="muted">{c.triedOn(date)}</span>}
                {tip.link && (
                  <a href={tip.link} target="_blank" rel="noreferrer" title={c.checkedOn(tip.checked)}>
                    {c.sourceLabel} ({c.checkedOn(tip.checked)})
                  </a>
                )}
                {isStale(tip.checked, today) && <span className="muted">· {c.staleNote}</span>}
              </p>
              {tip.id === "model" && date && around && (
                <p className="muted eco-period">{c.beforeAfter(Math.round(around.before * 100), Math.round(around.after * 100))}</p>
              )}
            </li>
          );
        })}
      </ul>
      <p className="muted day-note">{c.disclaimer}</p>
    </>
  );
}
