import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { costOf, formatUsd } from "../cost";
import { formatShortDate, numberLocale, translations, type Lang } from "../i18n";
import { todayZurichDate } from "../parseLogs";
import { summarizeSeries, toBreakdown, toSeries, type DailyRow } from "../series";
import type { LordTitle } from "../lords";
import type { Theme } from "../theme";
import { GitHubIcon } from "./GitHubIcon";
import type { LeaderboardEntry } from "./LeaderboardPage";
import { LordBadge } from "./LordBadge";
import { streakOf } from "../streak";
import { Flame } from "./StreakCard";
import { Modal } from "./Modal";
import { ToolName } from "./Brand";
import { formatCompactTokens, formatExactTokens, TOOL_LABELS, UsageBarChart } from "./UsageChart";
import { normalizeSubscriptions, subscriptionLabel } from "../subscriptions";

const DayDetail = lazy(() => import("./DayDetail").then((m) => ({ default: m.DayDetail })));

type Props = {
  lang: Lang;
  theme: Theme;
  /** The person to show, or null when closed. */
  entry: LeaderboardEntry | null;
  /** Every Lord title this person holds, the highest first. */
  titles: LordTitle[];
  /** Loads the last 30 days of one person's daily rows. Must be a stable function (useCallback). */
  loadUsage: (userId: string) => Promise<DailyRow[]>;
  onClose: () => void;
};

type State = { status: "loading" } | { status: "error" } | { status: "ok"; rows: DailyRow[] };

const DAYS = 30;

function Body({ lang, theme, rows }: { lang: Lang; theme: Theme; rows: DailyRow[] }) {
  const t = translations[lang];
  const locale = numberLocale(lang);
  const fmt = (n: number) => formatExactTokens(n, lang);
  const [day, setDay] = useState<string | null>(null);
  const series = useMemo(() => toSeries(rows, DAYS, todayZurichDate()), [rows]);
  const sum = useMemo(() => summarizeSeries(series), [series]);
  const b = useMemo(() => toBreakdown(rows, 8), [rows]);
  const cost = useMemo(() => costOf(rows), [rows]);
  if (sum.score === 0) return <p className="muted">{t.profileEmpty}</p>;
  const streak = streakOf(series);
  const avg = sum.activeDays > 0 ? Math.round(sum.score / sum.activeDays) : 0;
  const maxModel = b.topModels[0]?.tokens || 1;

  return (
    <>
      <p className="day-total">
        <span className="day-total-num">{fmt(sum.score)}</span>
        <span className="muted">{t.profileScoreLabel}</span>
      </p>
      <dl className="day-kpis profile-kpis">
        <div><dt>{t.profileActiveDays}</dt><dd>{sum.activeDays} / {DAYS}</dd></div>
        <div><dt>{t.profileStreak}</dt><dd className="profile-streak"><Flame lit={streak.current > 0} />{streak.current}{streak.capped ? "+" : ""}</dd></div>
        <div><dt>{t.profileAvg}</dt><dd>{formatCompactTokens(avg)}</dd></div>
        <div>
          <dt>{t.profileBestDay}</dt>
          <dd>{sum.best ? `${formatShortDate(sum.best.date, lang)} · ${formatCompactTokens(sum.best.tokens)}` : "–"}</dd>
        </div>
        {cost.pricedTokens > 0 && (
          <div><dt>{t.profileValue}</dt><dd>≈ {formatUsd(cost.usd, locale)}</dd></div>
        )}
        <div><dt>{t.tokenCache}</dt><dd className="day-dim">{fmt(b.byType.cache)}</dd></div>
      </dl>

      <UsageBarChart series={series} lang={lang} theme={theme} onSelectDay={setDay} />

      <div className="day-cols">
        {b.byTool.length > 0 && (
          <div>
            <h3 className="day-h">{t.dayByTool}</h3>
            <ul className="day-list">
              {b.byTool.map((x) => (
                <li key={x.key}>
                  <ToolName tool={x.key} label={TOOL_LABELS[x.key] ?? x.key} />
                  <span className="day-num">
                    {fmt(x.tokens)} <span className="muted">· {Math.round((x.tokens / sum.score) * 100)} %</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
        <div>
          <h3 className="day-h">{t.dayByModel}</h3>
          <ul className="day-models">
            {b.topModels.map((m) => (
              <li key={m.key}>
                <div className="day-model-top">
                  <span className="day-model-name">{m.key}</span>
                  <span className="day-num">{fmt(m.tokens)}</span>
                </div>
                <div className="day-bar" aria-hidden="true">
                  <span style={{ width: `${Math.max(2, (m.tokens / maxModel) * 100)}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
      {/* Hourly counters are private to their owner, so this detail has no hour chart. */}
      {day !== null && (
        <Suspense fallback={null}>
          <DayDetail lang={lang} date={day} rows={rows} onClose={() => setDay(null)} />
        </Suspense>
      )}
    </>
  );
}

export function ProfileModal({ lang, theme, entry, titles, loadUsage, onClose }: Props) {
  const t = translations[lang];
  const [state, setState] = useState<State>({ status: "loading" });
  const userId = entry?.user_id;

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    setState({ status: "loading" });
    loadUsage(userId).then(
      (rows) => !cancelled && setState({ status: "ok", rows }),
      () => !cancelled && setState({ status: "error" }),
    );
    return () => {
      cancelled = true;
    };
  }, [userId, loadUsage]);

  const name = entry?.username || t.unknownUser;
  // Only a plain GitHub login may end up in the link.
  const ghUrl = entry?.username && /^[A-Za-z0-9-]+$/.test(entry.username) ? `https://github.com/${entry.username}` : null;

  return (
    <Modal open={entry !== null} onClose={onClose} title={name} closeLabel={t.modalClose} wide>
      {entry && (
        <div className="profile-head">
          {entry.avatar_url ? (
            <img className="avatar avatar-lg" src={entry.avatar_url} alt="" />
          ) : (
            <span className="avatar avatar-lg avatar-fallback" aria-hidden="true">{name[0]?.toUpperCase()}</span>
          )}
          <div className="profile-head-meta">
            <div className="profile-tools">
              {titles.map((x) => <LordBadge key={x} title={x} lang={lang} />)}
              {entry.tools?.map((x) => <span key={x} className="lb-tool-pill"><ToolName tool={x} label={TOOL_LABELS[x] ?? x} link={false} /></span>)}
              {normalizeSubscriptions(entry.subscriptions).map((sub) => <span key={sub} className="lb-sub-pill">{subscriptionLabel(sub)}</span>)}
            </div>
            {ghUrl && (
              <a className="btn btn-secondary btn-xs profile-gh" href={ghUrl} target="_blank" rel="noopener noreferrer">
                <GitHubIcon />
                {t.profileGithub}
              </a>
            )}
          </div>
        </div>
      )}
      <p className="muted profile-range">{t.profile30Days}</p>
      {state.status === "loading" && <p className="muted">{t.profileLoading}</p>}
      {state.status === "error" && <p className="muted">{t.profileError}</p>}
      {state.status === "ok" && <Body lang={lang} theme={theme} rows={state.rows} />}
    </Modal>
  );
}
