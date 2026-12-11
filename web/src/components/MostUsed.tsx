import { useEffect, useState } from "react";
import type { CommunityItem, CommunityUsage } from "../community";
import { numberLocale, translations, type Lang } from "../i18n";
import { WORLD_USAGE } from "../worldUsage";
import type { ReactNode } from "react";
import { ModelName, ToolName } from "./Brand";
import { formatCompactTokens, TOOL_LABELS } from "./UsageChart";

type Props = {
  lang: Lang;
  /** Days of the leaderboard range, null = all time. */
  days: number | null;
  /** Name of that range, e.g. "30 days". */
  rangeName: string;
  /** Must be a stable function (useCallback). */
  loadCommunity: (days: number | null) => Promise<CommunityUsage>;
};

type State = { status: "loading" } | { status: "error" } | { status: "ok"; data: CommunityUsage };

function Bars({ items }: { items: Array<{ key: string; name: string; node: ReactNode; hint?: string; value: string; share: number }> }) {
  return (
    <ul className="breakdown-list">
      {items.map((i) => (
        <li key={i.key} className="breakdown-item">
          <div className="breakdown-row">
            <span className="breakdown-name" title={i.name}>
              {i.node}
              {i.hint && <span className="muted most-used-hint"> {i.hint}</span>}
            </span>
            <span className="breakdown-value">{i.value}</span>
          </div>
          <div className="lb-bar-track" aria-hidden="true">
            <div className="lb-bar-fill" style={{ width: `${i.share}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

const share = (n: number, max: number) => (max > 0 ? (n / max) * 100 : 0);

/** The most used tools and models: among the people you can see here, and in the world according to OpenRouter. */
export function MostUsed({ lang, days, rangeName, loadCommunity }: Props) {
  const t = translations[lang].mostUsed;
  const [state, setState] = useState<State>({ status: "loading" });

  useEffect(() => {
    let cancelled = false;
    setState({ status: "loading" });
    loadCommunity(days).then(
      (data) => !cancelled && setState({ status: "ok", data }),
      () => !cancelled && setState({ status: "error" }),
    );
    return () => {
      cancelled = true;
    };
  }, [days, loadCommunity]);

  const community = (items: CommunityItem[], withTool: boolean) => {
    const max = items[0]?.tokens ?? 0;
    return items.slice(0, 8).map((i) => ({
      key: `${i.tool}/${i.model ?? ""}`,
      name: i.model ?? TOOL_LABELS[i.tool] ?? i.tool,
      node: i.model ? <ModelName model={i.model} /> : <ToolName tool={i.tool} label={TOOL_LABELS[i.tool] ?? i.tool} />,
      hint: withTool ? TOOL_LABELS[i.tool] ?? i.tool : undefined,
      value: `${formatCompactTokens(i.tokens)} \u00b7 ${t.users(i.users)}`,
      share: share(i.tokens, max),
    }));
  };

  const tera = (n: number) => `${(n / 1e12).toLocaleString(numberLocale(lang), { maximumFractionDigits: 1 })}T`;
  const worldMax = WORLD_USAGE.models[0].tokens;
  const world = WORLD_USAGE.models.map((m) => ({
    key: `${m.author}/${m.model}`,
    name: m.model,
    node: <ModelName model={m.model} author={m.author} />,
    hint: m.author,
    value: tera(m.tokens),
    share: share(m.tokens, worldMax),
  }));

  return (
    <section className="card most-used" data-tour="most-used" aria-label={t.title}>
      <h2 className="most-used-title">{t.title}</h2>
      <div className="most-used-grid">
        <div>
          <h3 className="telemetry-label">{t.communityTitle}</h3>
          <p className="muted most-used-note">{t.communityNote(rangeName)}</p>
          {state.status === "loading" && <p className="muted">{t.loading}</p>}
          {state.status === "error" && <p className="muted">{t.error}</p>}
          {state.status === "ok" && state.data.tools.length === 0 && <p className="muted">{t.empty}</p>}
          {state.status === "ok" && state.data.tools.length > 0 && (
            <>
              <h4 className="tut-sub">{t.tools}</h4>
              <Bars items={community(state.data.tools, false)} />
              <h4 className="tut-sub">{t.models}</h4>
              <Bars items={community(state.data.models, true)} />
            </>
          )}
        </div>
        <div>
          <h3 className="telemetry-label">{t.worldTitle}</h3>
          <p className="muted most-used-note">{t.worldNote(WORLD_USAGE.date)}</p>
          <Bars items={world} />
          <p className="muted most-used-caveat">
            {t.worldCaveat}{" "}
            <a href={WORLD_USAGE.url} target="_blank" rel="noopener noreferrer">{t.source}</a>
          </p>
        </div>
      </div>
    </section>
  );
}
