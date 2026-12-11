import { useMemo } from "react";
import { toBreakdown, type DailyRow, type Share } from "../series";
import { translations, type Lang } from "../i18n";
import { ModelName, ToolName } from "./Brand";
import { formatCompactTokens, formatExactTokens, TOOL_LABELS } from "./UsageChart";

type Props = { rows: DailyRow[]; lang: Lang };

function ShareList({ title, shares, lang, kind }: { title: string; shares: Share[]; lang: Lang; kind?: "tool" | "model" }) {
  const total = shares.reduce((sum, s) => sum + s.tokens, 0);
  return (
    <div className="breakdown-group">
      <h3 className="telemetry-label">{title}</h3>
      <ul className="breakdown-list">
        {shares.map((s) => {
          const pct = total > 0 ? (s.tokens / total) * 100 : 0;
          return (
            <li key={s.key} className="breakdown-item">
              <div className="breakdown-row">
                <span className="breakdown-name" title={s.key}>
                  {kind === "tool" ? (
                    <ToolName tool={s.key} label={TOOL_LABELS[s.key] ?? s.key} />
                  ) : kind === "model" ? (
                    <ModelName model={s.key} />
                  ) : (
                    (TOOL_LABELS[s.key] ?? s.key)
                  )}
                </span>
                <span className="breakdown-value" title={formatExactTokens(s.tokens, lang)}>
                  {formatCompactTokens(s.tokens)}
                  <span className="breakdown-pct"> · {Math.round(pct)}%</span>
                </span>
              </div>
              <div className="lb-bar-track" aria-hidden="true">
                <div className="lb-bar-fill" style={{ width: `${pct}%` }} />
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function UsageBreakdown({ rows, lang }: Props) {
  const t = translations[lang];
  const b = useMemo(() => toBreakdown(rows), [rows]);
  const typeShares: Share[] = [
    { key: t.tokenInput, tokens: b.byType.input },
    { key: t.tokenOutput, tokens: b.byType.output },
    { key: t.tokenCache, tokens: b.byType.cache },
  ];
  return (
    <section className="card breakdown-card" aria-label={t.breakdownAriaLabel}>
      <ShareList title={t.breakdownByTool} shares={b.byTool} lang={lang} kind="tool" />
      <ShareList title={t.breakdownByType} shares={typeShares} lang={lang} />
      <ShareList title={t.breakdownTopModels} shares={b.topModels} lang={lang} kind="model" />
      <details className="cache-explain">
        <summary>{t.cacheExplainTitle}</summary>
        {t.cacheExplainText.map((x) => <p key={x}>{x}</p>)}
      </details>
    </section>
  );
}
