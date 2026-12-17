import { useMemo } from "react";
import { CACHE_WRITE_SHARE, costOf, formatUsd, priceOf } from "../../../shared/cost.js";
import { numberLocale, translations, type Lang } from "../i18n";
import type { DailyRow } from "../series";
import { Modal } from "./Modal";
import { ModelName } from "./Brand";
import { TOOL_LABELS } from "../format";
import "../eco.css";

type Props = { lang: Lang; open: boolean; rows: DailyRow[]; rangeName: string; onClose: () => void };

const today = () => new Date().toISOString().slice(0, 10);

/** The value of the shown usage at API list prices, per model, with the prices used and how they were derived. */
export function CostModal({ lang, open, rows, rangeName, onClose }: Props) {
  const t = translations[lang];
  const locale = numberLocale(lang);
  const c = useMemo(() => costOf(rows), [rows]);
  const priced = c.lines.filter((l) => l.usd !== null);
  const unpriced = c.lines.filter((l) => l.usd === null);
  const total = c.pricedTokens + c.unpricedTokens;
  const pct = total > 0 ? Math.floor((c.pricedTokens / total) * 100) : 100;
  const max = priced[0]?.usd || 1;
  const num = (n: number) => n.toLocaleString(locale, { maximumFractionDigits: 3 });

  return (
    <Modal open={open} onClose={onClose} title={t.cost.title} closeLabel={t.modalClose}>
      <p className="muted">{t.cost.lead}</p>
      {c.lines.length === 0 ? (
        <p className="muted">{t.cost.empty}</p>
      ) : (
        <>
          <p className="day-total">
            <span className="day-total-num">≈ {formatUsd(c.usd, locale)}</span>
            <span className="muted">{t.cost.period(rangeName)}</span>
          </p>
          {pct < 100 && <p className="muted eco-period">{t.cost.coverage(pct)}</p>}

          {priced.length > 0 && (
            <>
              <h3 className="day-h">{t.cost.modelsTitle}</h3>
              <ul className="day-models">
                {priced.slice(0, 10).map((l) => (
                  <li key={`${l.tool}|${l.model}`}>
                    <div className="day-model-top">
                      <span className="day-model-name"><ModelName model={l.model} /></span>
                      <span className="day-num">{formatUsd(l.usd ?? 0, locale)}</span>
                    </div>
                    <div className="day-bar" aria-hidden="true">
                      <span style={{ width: `${Math.max(2, ((l.usd ?? 0) / max) * 100)}%` }} />
                    </div>
                    <div className="day-model-sub">{TOOL_LABELS[l.tool] ?? l.tool}</div>
                  </li>
                ))}
              </ul>
            </>
          )}

          {unpriced.length > 0 && (
            <>
              <h3 className="day-h">{t.cost.unpricedTitle}</h3>
              <p className="muted eco-period">{t.cost.unpricedNote}</p>
              <ul className="day-list">
                {unpriced.slice(0, 8).map((l) => (
                  <li key={`${l.tool}|${l.model}`}>
                    <span><ModelName model={l.model} /> <span className="muted">· {TOOL_LABELS[l.tool] ?? l.tool}</span></span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}

      <details className="eco-how">
        <summary>{t.cost.howTitle}</summary>
        {priced.length > 0 && (
          <>
            <table className="eco-table">
              <thead>
                <tr><th>{t.cost.colModel}</th><th>{t.cost.colIn}</th><th>{t.cost.colOut}</th><th>{t.cost.colCache}</th></tr>
              </thead>
              <tbody>
                {priced.slice(0, 10).map((l) => {
                  const p = priceOf(l.model, today());
                  return p && (
                    <tr key={`${l.tool}|${l.model}`}>
                      <td>{l.model}</td><td>{num(p[0])}</td><td>{num(p[1])}</td><td>{num(p[2])}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <p className="muted eco-unit">{t.cost.unit}</p>
          </>
        )}
        <ul className="eco-how-list">
          {t.cost.how(CACHE_WRITE_SHARE).map((x) => <li key={x}>{x}</li>)}
        </ul>
        <p>
          {t.cost.sources}{" "}
          <a href="https://platform.claude.com/docs/en/about-claude/pricing" target="_blank" rel="noreferrer">Anthropic</a>
          {" · "}
          <a href="https://developers.openai.com/api/docs/pricing" target="_blank" rel="noreferrer">OpenAI</a>
          {" · "}
          <a href="https://ai.google.dev/gemini-api/docs/pricing" target="_blank" rel="noreferrer">Google</a>
          {" · "}
          <a href="https://docs.x.ai/docs/pricing" target="_blank" rel="noreferrer">xAI</a>
          {" · "}
          <a href="https://docs.perplexity.ai/getting-started/pricing" target="_blank" rel="noreferrer">Perplexity</a>
        </p>
      </details>
      <p className="muted day-note">{t.cost.disclaimer}</p>
    </Modal>
  );
}
