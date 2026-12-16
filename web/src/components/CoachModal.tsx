import { useEffect, useMemo, useState } from "react";
import { COACH_TOOLS } from "../coachTools";
import { MID_MODEL, MIN_DAYS, MIN_USD, TIPS, TOP_SHARE_CALL, coachOf, nextStepOf, nightShiftOf, outlierOf, readTried, shareAround, subscriptionMultiple, writeTried, type NightHour, type TipId } from "../coach";
import { CONFIG_TEMPLATES, PLAYBOOK, ROUTER_GUIDES, ROUTING_SNIPPET, advise, buildCopyPrompt, isStale, type TaskKind, type WizardInput } from "../playbook";
import { formatUsd } from "../cost";
import { ecoFigures } from "../eco";
import { formatShortDate, numberLocale, translations, type Lang } from "../i18n";
import { formatCompactTokens } from "./UsageChart";
import type { DailyRow } from "../series";
import { CoachIcon, accentOf } from "./CoachIcon";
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
  /** Opens the day view of a date (the outlier card). */
  onSelectDay?: (date: string) => void;
  /** Loads the owner's hourly counters on demand for the night-shift observation. */
  loadHours?: () => Promise<NightHour[]>;
  onClose: () => void;
};

const SUB_KEY = "lott_sub_usd";
const IMPACT_LEVEL = { high: 3, mid: 2, low: 1 } as const;

/** Coach (beta): hints on saving, read from the counters of the last 30 days. See coach.ts for the rules. */
export function CoachModal({ lang, open, rows, today, onSelectDay, loadHours, onClose }: Props) {
  const t = translations[lang];
  const c = t.coach;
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
  const [tab, setTab] = useState<"save" | "tools" | "advisor">("save");
  const [wizard, setWizard] = useState<WizardInput>({
    task: "code-feature",
    privacy: "normal",
    urgency: "now",
    hardware: "cloud",
    quality: "balanced",
  });
  const advice = useMemo(() => advise(wizard), [wizard]);
  const [copied, setCopied] = useState("");
  const copy = (line: string) => {
    navigator.clipboard?.writeText(line).then(() => {
      setCopied(line);
      setTimeout(() => setCopied((c) => (c === line ? "" : c)), 1500);
    }, () => {});
  };

  return (
    <Modal open={open} onClose={onClose} title={c.title} closeLabel={t.modalClose} wide>
      <div className="segmented coach-tabs" role="tablist">
        {(["save", "tools", "advisor"] as const).map((id) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} className={`seg-btn ${tab === id ? "seg-btn-active" : ""}`} onClick={() => setTab(id)}>
            {id === "save" ? c.tabSave : id === "tools" ? c.tabTools : c.tabAdvisor}
          </button>
        ))}
      </div>

      {tab === "advisor" ? (
        <AdvisorPanel c={c} lang={lang} today={today} wizard={wizard} setWizard={setWizard} advice={advice} copied={copied} copy={copy} />
      ) : tab === "tools" ? (
        <>
          <p className="muted coach-lead">{c.toolsLead}</p>
          {(["skill", "mcp"] as const).map((kind) => (
          <section key={kind}>
          <h3 className="day-h coach-kind">{c.toolKind[kind]} <span className="coach-kind-count">{COACH_TOOLS.filter((x) => x.kind === kind).length}</span></h3>
          <ul className="coach-tips coach-tools">
            {COACH_TOOLS.filter((x) => x.kind === kind).map((tool) => {
              const text = c.tools[tool.id];
              return (
                <li key={tool.id} className="coach-tip" style={accentOf(tool.id)}>
                  <div className="coach-tip-top">
                    <CoachIcon id={tool.id} />
                    <h4 className="coach-tip-title">{text.name}</h4>
                  </div>
                  <p className="coach-tip-text">{text.text}</p>
                  {text.tokens && <p className="coach-tip-text muted"><strong>{c.toolTokens}:</strong> {text.tokens}</p>}
                  {tool.install.map((line) => (
                    <div key={line} className="coach-install">
                      <code>{line}</code>
                      <button type="button" className="coach-btn" onClick={() => copy(line)}>{copied === line ? c.toolCopied : c.toolCopy}</button>
                    </div>
                  ))}
                  {text.installHint && <p className="coach-tip-text muted">{text.installHint}</p>}
                  <p className="coach-tip-actions"><a href={tool.link} target="_blank" rel="noreferrer">{c.toolSource}</a></p>
                </li>
              );
            })}
          </ul>
          </section>
          ))}
          <p className="muted day-note">{c.toolsConnectors}</p>
          <p className="muted day-note">{c.toolsDisclaimer}</p>
        </>
      ) : (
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
              {step.next === "skills" && <p className="coach-tip-actions"><button type="button" className="coach-btn" onClick={() => setTab("tools")}>{c.stepButton}</button></p>}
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
                  {text.steps.map((step) => (
                    <li key={step}>{withCode(step)}</li>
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
      )}
    </Modal>
  );
}

/** Text with `commands` between backticks, shown as code. */
function withCode(text: string) {
  return text.split("`").map((part, i) => (i % 2 ? <code key={i}>{part}</code> : part));
}

function AdvisorPanel({
  c,
  lang,
  today,
  wizard,
  setWizard,
  advice,
  copied,
  copy,
}: {
  c: (typeof translations)["en"]["coach"];
  lang: Lang;
  today: string;
  wizard: WizardInput;
  setWizard: (next: WizardInput) => void;
  advice: ReturnType<typeof advise>;
  copied: string;
  copy: (line: string) => void;
}) {
  const adv = c.advisor;
  const entryText = adv.entries[advice.entry.id];
  const promptText = buildCopyPrompt(wizard, lang, entryText.title);
  const routingCode = ROUTING_SNIPPET[lang];

  return (
    <>
      <p className="muted coach-lead">{adv.lead}</p>
      <div className="advisor-grid">
        <label className="advisor-field">
          <span>{adv.taskLabel}</span>
          <select value={wizard.task} onChange={(e) => setWizard({ ...wizard, task: e.target.value as TaskKind })}>
            {PLAYBOOK.map((p) => (
              <option key={p.id} value={p.id}>{adv.entries[p.id].title}</option>
            ))}
          </select>
        </label>
        <div className="advisor-field">
          <span>{adv.privacyLabel}</span>
          <div className="segmented" role="group" aria-label={adv.privacyLabel}>
            {(["normal", "sensitive"] as const).map((v) => (
              <button key={v} type="button" className={`seg-btn ${wizard.privacy === v ? "seg-btn-active" : ""}`} onClick={() => setWizard({ ...wizard, privacy: v })}>
                {adv.privacyOptions[v]}
              </button>
            ))}
          </div>
        </div>
        <div className="advisor-field">
          <span>{adv.urgencyLabel}</span>
          <div className="segmented" role="group" aria-label={adv.urgencyLabel}>
            {(["now", "batch"] as const).map((v) => (
              <button key={v} type="button" className={`seg-btn ${wizard.urgency === v ? "seg-btn-active" : ""}`} onClick={() => setWizard({ ...wizard, urgency: v })}>
                {adv.urgencyOptions[v]}
              </button>
            ))}
          </div>
        </div>
        <div className="advisor-field">
          <span>{adv.hardwareLabel}</span>
          <div className="segmented" role="group" aria-label={adv.hardwareLabel}>
            {(["cloud", "local-gpu"] as const).map((v) => (
              <button key={v} type="button" className={`seg-btn ${wizard.hardware === v ? "seg-btn-active" : ""}`} onClick={() => setWizard({ ...wizard, hardware: v })}>
                {adv.hardwareOptions[v]}
              </button>
            ))}
          </div>
        </div>
        <div className="advisor-field">
          <span>{adv.qualityLabel}</span>
          <div className="segmented" role="group" aria-label={adv.qualityLabel}>
            {(["balanced", "max"] as const).map((v) => (
              <button key={v} type="button" className={`seg-btn ${wizard.quality === v ? "seg-btn-active" : ""}`} onClick={() => setWizard({ ...wizard, quality: v })}>
                {adv.qualityOptions[v]}
              </button>
            ))}
          </div>
        </div>
      </div>

      <section className="advisor-result">
        <h3 className="day-h">{adv.resultTitle}: {entryText.title}</h3>
        <p className="advisor-meta">
          <strong>{adv.modelClassLabel}:</strong> {adv.modelClassNames[advice.entry.modelClass]} ·{" "}
          <strong>{adv.toolsLabel}:</strong> {advice.entry.tools.join(", ")}
        </p>
        <p>{entryText.way}</p>
        <p className="muted"><strong>{adv.costLabel}:</strong> {entryText.cost}</p>
        <p className="muted"><strong>{adv.limitsLabel}:</strong> {entryText.limits}</p>
        {advice.flags.length > 0 && (
          <ul className="advisor-flags">
            {advice.flags.map((f) => <li key={f}>{adv.flagLabels[f]}</li>)}
          </ul>
        )}
        <p className="coach-tip-actions">
          <a href={advice.entry.link} target="_blank" rel="noreferrer">{c.sourceLabel} ({c.checkedOn(advice.entry.checked)})</a>
          {isStale(advice.entry.checked, today) && <span className="muted">· {c.staleNote}</span>}
        </p>
      </section>

      <h3 className="day-h">{adv.promptTitle}</h3>
      <p className="muted coach-lead">{adv.promptHint}</p>
      <div className="advisor-copy-box">
        <pre className="advisor-pre">{promptText}</pre>
        <button type="button" className="coach-btn" onClick={() => copy(promptText)}>{copied === promptText ? c.toolCopied : c.toolCopy}</button>
      </div>

      <details className="coach-steps advisor-catalog">
        <summary>{adv.catalogSummary}</summary>
        <ul className="advisor-list">
          {PLAYBOOK.map((item) => {
            const txt = adv.entries[item.id];
            return (
              <li key={item.id}>
                <strong>{txt.title}</strong> ({adv.modelClassNames[item.modelClass]} · {item.tools.join(", ")}): {txt.way}{" "}
                <a href={item.link} target="_blank" rel="noreferrer">{c.checkedOn(item.checked)}</a>
              </li>
            );
          })}
        </ul>
      </details>

      <h3 className="day-h">{adv.templatesTitle}</h3>
      <div className="advisor-templates">
        <div className="advisor-tpl">
          <p className="muted">{adv.templates.routing}</p>
          <div className="advisor-copy-box">
            <pre className="advisor-pre">{routingCode}</pre>
            <button type="button" className="coach-btn" onClick={() => copy(routingCode)}>{copied === routingCode ? c.toolCopied : c.toolCopy}</button>
          </div>
        </div>
        {CONFIG_TEMPLATES.map((tpl) => (
          <div key={tpl.id} className="advisor-tpl">
            <p className="muted">{adv.templates[tpl.id]}</p>
            <div className="advisor-copy-box">
              <pre className="advisor-pre">{tpl.code}</pre>
              <button type="button" className="coach-btn" onClick={() => copy(tpl.code)}>{copied === tpl.code ? c.toolCopied : c.toolCopy}</button>
            </div>
          </div>
        ))}
      </div>

      <h3 className="day-h">{adv.routersTitle}</h3>
      <p className="muted coach-lead">{adv.routersLead}</p>
      <ul className="advisor-routers">
        {ROUTER_GUIDES.map((rg) => (
          <li key={rg.id}>
            <strong>{adv.routers[rg.id].name}:</strong> {adv.routers[rg.id].text}{" "}
            <a href={rg.link} target="_blank" rel="noreferrer">{c.sourceLabel} ({c.checkedOn(rg.checked)})</a>
          </li>
        ))}
      </ul>
      <p className="muted day-note">{adv.privacyNote}</p>
    </>
  );
}
