import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { numberLocale, translations, type Lang } from "../i18n";
import {
  prefersReducedMotion,
  springKeyframes,
  useAnimatedNumber,
} from "../motion";
import { getGitHubConnections, GitHubRateLimitError } from "../githubGraph";
import { titlesOf, type Lord, type LordTitle } from "../lords";
import { rankEntries, scoreOf } from "../ranking";
import { LordBadge, LordMarks } from "./LordBadge";
import { LordsPanel } from "./LordsPanel";
import { MostUsed } from "./MostUsed";
import type { CommunityUsage } from "../community";
import { ToolFilter } from "./ToolFilter";
import {
  formatCompactTokens,
  formatExactTokens,
  TOOL_LABELS,
} from "./UsageChart";
import { normalizeSubscriptions, subscriptionLabel } from "../subscriptions";

export type LeaderboardEntry = {
  user_id: string;
  username: string | null;
  avatar_url: string | null;
  input_tokens: number;
  output_tokens: number;
  cache_tokens: number;
  total_tokens: number;
  tools: string[];
  subscriptions?: string[];
};

export type TimeframeDays = 1 | 7 | 30 | null;

export type Visibility = "private" | "connections" | "public";

type LeaderboardPageProps = {
  lang: Lang;
  entries: LeaderboardEntry[];
  lords: Lord[];
  currentUserId: string;
  days: TimeframeDays;
  loadCommunity: (days: number | null) => Promise<CommunityUsage>;
  onChangeDays: (days: TimeframeDays) => void;
  tool: string | null;
  onChangeTool: (tool: string | null) => void;
  visibility: Visibility | undefined;
  onOpenSettings: () => void;
  onSelectProfile: (entry: LeaderboardEntry) => void;
  savingTitle: boolean;
  /** null takes the title off. */
  onEquip: (title: LordTitle | null) => void;
  realtimeLive: boolean;
  lastSynced: Date | null;
};

function AnimatedScore({ value, lang }: { value: number; lang: Lang }) {
  const animated = useAnimatedNumber(value, 460);
  return <span className="lb-total">{formatExactTokens(animated, lang)}</span>;
}

export function LeaderboardPage({
  lang,
  entries: allEntries,
  lords,
  currentUserId,
  days,
  loadCommunity,
  onChangeDays,
  tool,
  onChangeTool,
  visibility,
  onOpenSettings,
  onSelectProfile,
  savingTitle,
  onEquip,
  realtimeLive,
  lastSynced,
}: LeaderboardPageProps) {
  const t = translations[lang];
  const timeframes: Array<{ label: string; days: TimeframeDays }> = [
    { label: t.timeframeToday, days: 1 },
    { label: t.timeframe7d, days: 7 },
    { label: t.timeframe30d, days: 30 },
    { label: t.timeframeAll, days: null },
  ];

  // "My GitHub contacts": people I follow or who follow me, among those signed up here.
  // Off by default: the score is input + output. The switch only changes this view, never the titles.
  const [includeCache, setIncludeCache] = useState(false);
  const [contactsOnly, setContactsOnly] = useState(false);
  const [contacts, setContacts] = useState<Set<string> | null>(null);
  const [contactsState, setContactsState] = useState<"idle" | "loading" | "rate" | "error">("idle");
  const myLogin = allEntries.find((e) => e.user_id === currentUserId)?.username ?? null;

  useEffect(() => {
    if (!contactsOnly || contacts || !myLogin) return;
    let live = true;
    setContactsState("loading");
    getGitHubConnections(myLogin)
      .then((set) => {
        if (!live) return;
        setContacts(new Set(set.map((c) => c.login)));
        setContactsState("idle");
      })
      .catch((err) => {
        if (live) setContactsState(err instanceof GitHubRateLimitError ? "rate" : "error");
      });
    return () => {
      live = false;
    };
  }, [contactsOnly, contacts, myLogin]);

  const entries = useMemo(() => {
    const visible =
      !contactsOnly || !contacts
        ? allEntries
        : allEntries.filter(
            (e) => e.user_id === currentUserId || contacts.has((e.username ?? "").toLowerCase())
          );
    return rankEntries(visible, includeCache);
  }, [allEntries, contactsOnly, contacts, currentUserId, includeCache]);

  const rowRefs = useRef<Map<string, HTMLLIElement>>(new Map());
  const prevTopsRef = useRef<Map<string, number>>(new Map());
  const prevRanksRef = useRef<Map<string, number>>(new Map());
  const [overtakenIds, setOvertakenIds] = useState<Set<string>>(() => new Set());

  useLayoutEffect(() => {
    const nextTops = new Map<string, number>();
    const nextRanks = new Map<string, number>();
    const climbed = new Set<string>();
    const reduced = prefersReducedMotion();

    entries.forEach((entry, index) => {
      const el = rowRefs.current.get(entry.user_id);
      if (!el) return;
      // Relative to the list: scrolling, or something above the list changing height, must not make every row fly in.
      const top = el.getBoundingClientRect().top - (el.parentElement?.getBoundingClientRect().top ?? 0);
      nextTops.set(entry.user_id, top);
      nextRanks.set(entry.user_id, index);

      const prevTop = prevTopsRef.current.get(entry.user_id);
      const prevRank = prevRanksRef.current.get(entry.user_id);

      if (!reduced && prevTop !== undefined) {
        const deltaY = prevTop - top;
        if (Math.abs(deltaY) > 1 && typeof el.animate === "function") {
          const frames = springKeyframes(deltaY, 0, {
            stiffness: 290,
            damping: 25,
            steps: 34,
          });
          el.animate(
            frames.map((y) => ({ transform: `translateY(${y}px)` })),
            { duration: 540, easing: "linear" }
          );
        }
        if (prevRank !== undefined && index < prevRank) {
          climbed.add(entry.user_id);
        }
      }
    });

    prevTopsRef.current = nextTops;
    prevRanksRef.current = nextRanks;

    if (climbed.size > 0) {
      setOvertakenIds(climbed);
      const timer = window.setTimeout(() => {
        setOvertakenIds(new Set());
      }, 950);
      return () => window.clearTimeout(timer);
    }
  }, [entries]);

  const maxTokens = Math.max(
    1,
    ...entries.map((entry) => scoreOf(entry, includeCache))
  );

  const rangeName = timeframes.find((x) => x.days === days)?.label ?? "";
  const first = entries[0];
  const firstHeld = first ? titlesOf(lords, first.user_id) : [];
  const myIdx = entries.findIndex((e) => e.user_id === currentUserId);

  return (
    <div className="lb-page">
      <section className="card telemetry-hero lb-hero">
        <div className="telemetry-primary lb-hero-main">
          <div className="telemetry-head">
            <span className="telemetry-label">
              {rangeName} · {contactsOnly ? t.scopeContacts : t.scopeEveryone}
            </span>
            <div className="live-status">
              <span className={`live-dot ${realtimeLive ? "live-dot-on" : ""}`} aria-hidden="true" />
              <span>{realtimeLive ? t.liveLabel : t.autoRefreshLabel}</span>
              {lastSynced && (
                <span className="live-time">
                  · {t.checkedLabel} {lastSynced.toLocaleTimeString(numberLocale(lang))}
                </span>
              )}
            </div>
          </div>
          <div className="lb-hero-text">
            <h2 className="lb-hero-title">{t.leaderboardTitle}</h2>
            <p className="muted lb-hero-sub">{includeCache ? t.leaderboardSubtitleCache : t.leaderboardSubtitle}</p>
          </div>
        </div>
        <div className="telemetry-side lb-hero-side">
          <div className="telemetry-cell">
            <span className="telemetry-label">{t.lbFirstPlace}</span>
            <span className="telemetry-sub-value lb-hero-name">
              {first ? (first.username || t.unknownUser) : "–"}
              <LordMarks lords={firstHeld} lang={lang} />
            </span>
            {first && <span className="muted lb-hero-score">{formatExactTokens(scoreOf(first, includeCache), lang)}</span>}
          </div>
          <div className="telemetry-cell">
            <span className="telemetry-label">{t.lbYourRank}</span>
            <span className="telemetry-sub-value">
              {myIdx >= 0 ? `#${myIdx + 1}` : "–"}
              {myIdx >= 0 && <span className="telemetry-active-denom"> / {entries.length}</span>}
            </span>
            {myIdx >= 0 && <span className="muted lb-hero-score">{formatExactTokens(scoreOf(entries[myIdx], includeCache), lang)}</span>}
          </div>
          <div className="telemetry-cell">
            <span className="telemetry-label">{t.lbParticipants}</span>
            <span className="telemetry-sub-value">{entries.length}</span>
          </div>
        </div>
      </section>

      <div className="lb-toolbar">
        <div className="lb-toolbar-group">
          <div className="segmented" role="group" aria-label={t.scopeAria}>
            <button type="button" className={`seg-btn ${!contactsOnly ? "seg-btn-active" : ""}`} onClick={() => setContactsOnly(false)}>
              {t.scopeEveryone}
            </button>
            <button type="button" className={`seg-btn ${contactsOnly ? "seg-btn-active" : ""}`} onClick={() => setContactsOnly(true)}>
              {t.scopeContacts}
            </button>
          </div>
          <ToolFilter
            tools={Object.keys(TOOL_LABELS)}
            value={tool}
            onChange={onChangeTool}
            allLabel={t.toolAll}
            ariaLabel={t.toolFilterAria}
          />
        </div>
        <div className="lb-toolbar-group">
          <div className="segmented" role="group" aria-label={t.timeframeAriaLabel}>
            {timeframes.map((tf) => (
              <button key={tf.label} className={`seg-btn ${days === tf.days ? "seg-btn-active" : ""}`} onClick={() => onChangeDays(tf.days)}>
                {tf.label}
              </button>
            ))}
          </div>
          <div className="segmented" role="group" aria-label={t.includeCache}>
            <button
              type="button"
              className={`seg-btn ${includeCache ? "seg-btn-active" : ""}`}
              aria-pressed={includeCache}
              title={t.includeCacheTitle}
              onClick={() => setIncludeCache((v) => !v)}
            >
              {t.includeCache}
            </button>
          </div>
          <button className="btn btn-secondary btn-xs" onClick={onOpenSettings} title={t.visibilityTitle}>
            {t.visibilityShort} · {visibility === "private" ? t.visibilityPrivate : visibility === "connections" ? t.visibilityConnections : t.visibilityPublic}
          </button>
        </div>
      </div>

      <LordsPanel lang={lang} lords={lords} currentUserId={currentUserId} saving={savingTitle} onEquip={onEquip} />

      <section className="card lb-ranking">
      {contactsOnly && contactsState !== "idle" && (
        <p className="muted" role="status">
          {contactsState === "loading"
            ? t.contactsLoading
            : contactsState === "rate"
              ? t.contactsRateLimit
              : t.contactsError}
        </p>
      )}

      {entries.length === 0 ? (
        <div className="empty-state">
          <p>{t.leaderboardEmpty}</p>
        </div>
      ) : (
        <ol className="lb-list">
          {entries.map((entry, idx) => {
            const total = scoreOf(entry, includeCache);
            const held = titlesOf(lords, entry.user_id);
            const pct = total > 0 ? Math.max(3, (total / maxTokens) * 100) : 0;
            const isMe = entry.user_id === currentUserId;
            const climbed = overtakenIds.has(entry.user_id);

            return (
              <li
                key={entry.user_id}
                ref={(node) => {
                  if (node) rowRefs.current.set(entry.user_id, node);
                  else rowRefs.current.delete(entry.user_id);
                }}
                className={`lb-row lb-row-click ${isMe ? "lb-row-me" : ""} ${climbed ? "lb-row-overtake" : ""}`}
                // Mouse users click anywhere on the row; keyboard users use the name button (its click bubbles up).
                onClick={() => onSelectProfile(entry)}
              >
                <span className={`lb-rank ${idx < 3 ? `lb-rank-${idx + 1}` : ""}`}>
                  {idx + 1}
                </span>

                <div className="lb-user">
                  {entry.avatar_url ? (
                    <img
                      className="avatar"
                      src={entry.avatar_url}
                      alt={entry.username || t.participantFallbackAlt}
                    />
                  ) : (
                    <span className="avatar avatar-fallback" aria-hidden="true">
                      {(entry.username || "?")[0].toUpperCase()}
                    </span>
                  )}

                  <div className="lb-user-meta">
                    <div className="lb-name-row">
                      <button
                        type="button"
                        className="lb-name lb-name-btn"
                        aria-label={t.profileOpenAria(entry.username || t.unknownUser)}
                      >
                        {entry.username || t.unknownUser}
                      </button>
                      <LordMarks lords={held} lang={lang} />
                      {isMe && <span className="lb-badge">{t.youBadge}</span>}
                      {entry.tools?.map((tool) => (
                        <span key={tool} className="lb-tool-pill">
                          {TOOL_LABELS[tool] || tool}
                        </span>
                      ))}
                      {normalizeSubscriptions(entry.subscriptions).map((sub) => (
                        <span key={sub} className="lb-sub-pill">
                          {subscriptionLabel(sub)}
                        </span>
                      ))}
                    </div>
                    {held.length > 0 && (
                      <div className="lb-titles">
                        {held.map((l) => (
                          <LordBadge key={l.title} title={l.title} lang={lang} worn={l.equipped} />
                        ))}
                      </div>
                    )}
                    <div className="lb-bar-track" aria-hidden="true">
                      <div className="lb-bar-fill" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                </div>

                <div className="lb-score">
                  <AnimatedScore value={total} lang={lang} />
                  <span className="lb-breakdown">
                    {formatCompactTokens(Number(entry.input_tokens) || 0)} in ·{" "}
                    {formatCompactTokens(Number(entry.output_tokens) || 0)} out ·{" "}
                    {formatCompactTokens(Number(entry.cache_tokens) || 0)} cache
                  </span>
                </div>
              </li>
            );
          })}
        </ol>
      )}

      {contactsOnly && contacts && entries.length <= 1 && (
        <p className="muted">{t.contactsOnlyYou}</p>
      )}

      </section>

      <MostUsed lang={lang} days={days} rangeName={rangeName} loadCommunity={loadCommunity} />
    </div>
  );
}
