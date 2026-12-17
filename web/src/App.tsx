import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { coachOf } from "./coach";
import { AppFooter, AppHeader, type Route } from "./components/AppChrome";
import { Landing } from "./components/Landing";
import type { LeaderboardEntry, TimeframeDays } from "./components/LeaderboardPage";
import { LimitsCard } from "./components/LimitsCard";
import { LocalView } from "./components/LocalView";
import { OverviewHero } from "./components/OverviewHero";
import { PwaBar } from "./components/PwaBar";
import { StreakCard } from "./components/StreakCard";
import { SyncPanel } from "./components/SyncPanel";
import { TodayHours } from "./components/TodayHours";
import { ToolFilter } from "./components/ToolFilter";
import { UsageBreakdown } from "./components/UsageBreakdown";
import { UsageBarChart } from "./components/UsageChart";
import { YearCalendar } from "./components/YearCalendar";
import { costOf } from "../../shared/cost.js";
import { addUtcDays } from "../../shared/parseCore.js";
import { DEMO_LIMITS, isDevDemoMode } from "./demoData";
import { ecoOf } from "./eco";
import { canRememberFolders } from "./folderMemory";
import { detectInitialLang, persistLang, translations, type Lang } from "./i18n";
import { imprintReady } from "./imprint";
import { readLimits, type LimitReading } from "./limits";
import { titlesOf } from "./lords";
import { prefersReducedMotion, startViewTransitionSafe } from "./motion";
import { buildLoginCommand, detectOS, type OS } from "./os";
import { RANGES, bucketSeries, rangeDays, rowsInRange, toBreakdown, toSeries, type Granularity, type Range } from "./series";
import { isSupabaseConfigured, supabase, supabaseAnonKey, supabaseUrl } from "./supabase";
import { applyTheme, detectInitialTheme, type Theme } from "./theme";
import { TOUR_STEPS, type StepId } from "./tour";
import { useAuthAndUsage } from "./useAuthAndUsage";
import { detectedSubscription, toolSummaries } from "./accountTools";
import { readSignupChoice, saveSignupChoice } from "./signupVisibility";
import type { Visibility } from "./components/LeaderboardPage";
import { subscriptionLabel } from "./subscriptions";
import { TOOL_LABELS } from "./format";
import { useLeaderboardData } from "./useLeaderboardData";
import { useUsageImport } from "./useUsageImport";
import { useZurichToday } from "./useZurichToday";

// Modals and secondary pages load in their own files after the first paint; the first screen only needs the code above.
const AccountSettings = lazy(() => import("./components/AccountSettings").then((m) => ({ default: m.AccountSettings })));
const ProfileModal = lazy(() => import("./components/ProfileModal").then((m) => ({ default: m.ProfileModal })));
const Tutorial = lazy(() => import("./components/Tutorial").then((m) => ({ default: m.Tutorial })));
const DayDetail = lazy(() => import("./components/DayDetail").then((m) => ({ default: m.DayDetail })));
const EcoModal = lazy(() => import("./components/EcoModal").then((m) => ({ default: m.EcoModal })));
const CostModal = lazy(() => import("./components/CostModal").then((m) => ({ default: m.CostModal })));
const CoachModal = lazy(() => import("./components/CoachModal").then((m) => ({ default: m.CoachModal })));
const Tour = lazy(() => import("./components/Tour").then((m) => ({ default: m.Tour })));
const PrivacyPage = lazy(() => import("./components/PrivacyPage").then((m) => ({ default: m.PrivacyPage })));
const ImprintPage = lazy(() => import("./components/ImprintPage").then((m) => ({ default: m.ImprintPage })));
const LeaderboardPage = lazy(() => import("./components/LeaderboardPage").then((m) => ({ default: m.LeaderboardPage })));

import "./App.css";
import "./layout.css";
import "./modal.css";

const RANGE_DAYS: Record<Range, TimeframeDays> = { today: 1, "7d": 7, "30d": 30, all: null };
const TUTORIAL_KEY = "lott_tutorial_seen";

export function readHashRoute(hash = window.location.hash): Route {
  if (hash.startsWith("#/privacy")) return "privacy";
  if (hash.startsWith("#/imprint") && imprintReady()) return "imprint";
  return hash.startsWith("#/leaderboard") ? "leaderboard" : "overview";
}

export function routeToHash(next: Route, demoMode: boolean): string {
  const suffix = demoMode ? "?preview=demo" : "";
  if (next === "leaderboard") return `#/leaderboard${suffix}`;
  if (next === "privacy") return `#/privacy${suffix}`;
  if (next === "imprint") return `#/imprint${suffix}`;
  return `#/${suffix}`;
}

export default function App() {
  const demoMode = isDevDemoMode();
  const [theme, setTheme] = useState<Theme>(() => detectInitialTheme());
  const [lang, setLang] = useState<Lang>(() => detectInitialLang());
  const langRef = useRef<Lang>(lang);
  langRef.current = lang;

  const [route, setRoute] = useState<Route>(() => readHashRoute());
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [leaderboardTick, setLeaderboardTick] = useState(0);
  const [accountDeleted, setAccountDeleted] = useState(false);

  const [syncExpanded, setSyncExpanded] = useState(false);
  const [syncTab, setSyncTab] = useState<"auto" | "manual">("auto");
  const [syncToken, setSyncToken] = useState<string | null>(null);
  const [creatingToken, setCreatingToken] = useState(false);
  const [copied, setCopied] = useState(false);

  const [dashTool, setDashTool] = useState<string | null>(null);
  const [range, setRange] = useState<Range>(() => {
    const saved = localStorage.getItem("lott_range");
    return RANGES.includes(saved as Range) ? (saved as Range) : "30d";
  });
  const leaderboardDays = RANGE_DAYS[range];
  const [gran, setGran] = useState<Granularity>(() => {
    const saved = localStorage.getItem("lott_gran");
    return saved === "week" || saved === "month" ? saved : "day";
  });
  const loadAll = range === "all";

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [selectedProfile, setSelectedProfile] = useState<LeaderboardEntry | null>(null);
  const detectedOS = useMemo(() => detectOS(), []);
  const [os, setOs] = useState<OS>(detectedOS);
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const [ecoOpen, setEcoOpen] = useState(false);
  const [costOpen, setCostOpen] = useState(false);
  const [coachOpen, setCoachOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [signupVis, setSignupVis] = useState<Visibility>(readSignupChoice);
  const [limits, setLimits] = useState<LimitReading | null>(() => (demoMode ? DEMO_LIMITS : readLimits()));

  const gridGlowRef = useRef<HTMLDivElement | null>(null);
  const todayZurich = useZurichToday();
  const t = translations[lang];

  const bumpReload = useCallback(() => setReloadKey((k) => k + 1), []);
  const bumpLeaderboard = useCallback(() => setLeaderboardTick((n) => n + 1), []);
  const clearLimitsState = useCallback(() => setLimits(null), []);

  const navigate = useCallback(
    (next: Route) => {
      const targetHash = routeToHash(next, demoMode);
      if (window.location.hash !== targetHash) {
        window.history.replaceState(null, "", targetHash);
      }
      setRoute((prev) => {
        if (prev === next) return prev;
        startViewTransitionSafe(() => setRoute(next));
        return prev;
      });
    },
    [demoMode],
  );

  const clearLeaderboardRef = useRef<() => void>(() => {});
  const handleSignedOut = useCallback(() => {
    clearLeaderboardRef.current();
    setSyncToken(null);
  }, []);

  const resetImportRef = useRef<() => void>(() => {});
  const handleAccountDeletedDone = useCallback(() => {
    resetImportRef.current();
    setAccountDeleted(true);
    setSettingsOpen(false);
    setSyncToken(null);
    navigate("overview");
  }, [navigate]);

  const {
    session,
    authReady,
    profile,
    rows,
    rowsRef,
    loadingData,
    lastSynced,
    realtimeLive,
    staleAt,
    deletingAccount,
    savingVisibility,
    savingSubscriptions,
    connections,
    busyTool,
    toolResult,
    exporting,
    exportFailed,
    handleDeleteTool,
    handleAllowTool,
    handleGitHubLogin,
    handleLogout,
    handleDeleteAccount,
    handleChangeVisibility,
    handleChangeSubscriptions,
    loadHours,
    loadCoachHours,
    handleExport,
  } = useAuthAndUsage({
    demoMode,
    loadAll,
    todayZurich,
    reloadKey,
    onError: setError,
    onLeaderboardTick: bumpLeaderboard,
    onClearLimits: clearLimitsState,
    onSignedOut: handleSignedOut,
    onAccountDeleted: handleAccountDeletedDone,
    deleteFailedText: t.deleteFailed,
    signupVisibility: signupVis,
  });

  const isAuthenticated = demoMode || Boolean(session);
  const effectiveUserId = demoMode ? "demo-me" : (session?.user.id ?? "");

  const {
    leaderboard,
    leaderboardTool,
    setLeaderboardTool,
    lords,
    savingTitle,
    handleEquipTitle,
    loadCommunity,
    loadProfileUsage,
    clearLeaderboard,
  } = useLeaderboardData({
    demoMode,
    userId: session?.user.id,
    effectiveUserId,
    route,
    leaderboardDays,
    leaderboardTick,
    rowsRef,
    langRef,
    onError: setError,
    onTick: bumpLeaderboard,
  });
  clearLeaderboardRef.current = clearLeaderboard;

  const {
    importStatus,
    importing,
    queued,
    lastUpload,
    savedFolders,
    handleCsvPicked,
    handleFolderPicked,
    handlePickRemembered,
    handleRefreshSaved,
    handleForgetFolders,
    resetLocalState,
  } = useUsageImport({
    demoMode,
    userId: session?.user.id,
    langRef,
    onError: setError,
    onUploaded: bumpReload,
    onLimits: setLimits,
  });

  resetImportRef.current = resetLocalState;

  const myTitles = useMemo(() => titlesOf(lords, effectiveUserId), [lords, effectiveUserId]);

  useEffect(() => {
    persistLang(lang);
  }, [lang]);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  // Shortcut next to the visible button: typing "eco" anywhere outside a text field.
  useEffect(() => {
    let typed = "";
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (e.ctrlKey || e.metaKey || e.altKey || el?.closest("input, textarea, select, [contenteditable]")) return;
      typed = (typed + e.key.toLowerCase()).slice(-3);
      if (typed === "eco") setEcoOpen(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (prefersReducedMotion()) return;
    let rafId = 0;
    let targetX = window.innerWidth * 0.5;
    let targetY = 180;

    const applyPos = () => {
      rafId = 0;
      const el = gridGlowRef.current;
      if (!el) return;
      el.style.setProperty("--mx", `${targetX}px`);
      el.style.setProperty("--my", `${targetY}px`);
    };

    const onPointerMove = (e: globalThis.PointerEvent) => {
      targetX = e.clientX;
      targetY = e.clientY;
      if (!rafId) rafId = window.requestAnimationFrame(applyPos);
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  useEffect(() => {
    function handleHashChange() {
      const next = readHashRoute();
      startViewTransitionSafe(() => setRoute(next));
    }
    window.addEventListener("hashchange", handleHashChange);
    return () => window.removeEventListener("hashchange", handleHashChange);
  }, []);

  // First visit with an empty dashboard: open the guide once. Closing or skipping it remembers that.
  useEffect(() => {
    if (!authReady || !isAuthenticated || loadingData || rows.length > 0) return;
    try {
      if (!localStorage.getItem(TUTORIAL_KEY)) setTutorialOpen(true);
    } catch {
      /* storage blocked: the header button still opens the guide */
    }
  }, [authReady, isAuthenticated, loadingData, rows.length]);

  function closeTutorial() {
    setTutorialOpen(false);
    try {
      localStorage.setItem(TUTORIAL_KEY, "1");
    } catch {
      /* ignore */
    }
  }

  async function onLogin() {
    setAccountDeleted(false);
    await handleGitHubLogin();
  }

  async function handleCreateToken() {
    if (demoMode) {
      setSyncToken("demo_64_char_sync_token_preview");
      return;
    }
    if (!supabase) return;
    setCreatingToken(true);
    setCopied(false);
    setError(null);

    const { data, error: rpcErr } = await supabase.rpc("create_sync_token");
    setCreatingToken(false);

    if (rpcErr) {
      setError(rpcErr.message);
      return;
    }
    if (typeof data === "string") setSyncToken(data);
  }

  const setupScriptUrl = new URL("setup.js", window.location.origin + import.meta.env.BASE_URL).toString();
  const loginCommand = syncToken
    ? buildLoginCommand(os, setupScriptUrl, supabaseUrl || "https://example.supabase.co", supabaseAnonKey || "anon-key", syncToken)
    : "";

  async function handleCopyCommand() {
    if (!loginCommand) return;
    try {
      await navigator.clipboard.writeText(loginCommand);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  const toolsInRows = useMemo(
    () => [...new Set(rows.map((r) => r.tool).filter((x): x is string => !!x))].sort(),
    [rows],
  );
  const activeTool = dashTool && toolsInRows.includes(dashTool) ? dashTool : null;
  const streakSeries = useMemo(() => toSeries(rows, 30, todayZurich), [rows, todayZurich]);
  const rangeRows = useMemo(() => rowsInRange(rows, range, todayZurich), [rows, range, todayZurich]);
  const shownRows = useMemo(
    () => (activeTool ? rangeRows.filter((r) => r.tool === activeTool) : rangeRows),
    [rangeRows, activeTool],
  );
  const series = useMemo(
    () => toSeries(shownRows, rangeDays(range, rows, todayZurich), todayZurich),
    [rows, shownRows, range, todayZurich],
  );

  const granOptions: Granularity[] = range === "all" ? ["day", "week", "month"] : range === "30d" ? ["day", "week"] : [];
  const unit: Granularity = granOptions.includes(gran) ? gran : "day";
  const chartSeries = useMemo(() => bucketSeries(series, unit), [series, unit]);
  const granNames: Record<Granularity, string> = { day: t.granDay, week: t.granWeek, month: t.granMonth };

  const totalTokens = useMemo(() => series.reduce((sum, p) => sum + p.tokens, 0), [series]);
  const coachRows = useMemo(() => rowsInRange(rows, "30d", todayZurich), [rows, todayZurich]);
  const coachSummary = useMemo(() => coachOf(coachRows), [coachRows]);
  const cost = useMemo(() => costOf(shownRows), [shownRows]);
  const yearSeries = useMemo(
    () => (range === "all" ? toSeries(shownRows, 371, todayZurich) : []),
    [range, shownRows, todayZurich],
  );
  const yearTools = useMemo(() => {
    if (range !== "all") return [];
    const cutoff = addUtcDays(todayZurich, -371);
    return toBreakdown(rows.filter((r) => r.date > cutoff)).byTool;
  }, [range, rows, todayZurich]);
  const eco = useMemo(() => ecoOf(rangeRows), [rangeRows]);
  const newestDay = useMemo(() => rows.reduce<string | null>((m, r) => (m === null || r.date > m ? r.date : m), null), [rows]);
  const todayTokens = series[series.length - 1]?.tokens ?? 0;
  const activeDays = useMemo(() => series.filter((p) => p.tokens > 0).length, [series]);

  const displayName =
    profile?.username ||
    (session?.user.user_metadata?.user_name as string | undefined) ||
    "GitHub";
  const avatarUrl =
    profile?.avatar_url ||
    (session?.user.user_metadata?.avatar_url as string | undefined) ||
    "";

  const detected = detectedSubscription(limits?.planType);
  const detectedPlan = detected ? { id: detected.id, label: subscriptionLabel(detected.id), source: detected.source } : null;
  const toolStatus = !toolResult
    ? null
    : toolResult.kind === "deleted"
      ? t.toolDeleted(TOOL_LABELS[toolResult.tool] ?? toolResult.tool, toolResult.rows)
      : t.toolAllowed(TOOL_LABELS[toolResult.tool] ?? toolResult.tool);
  const rangeNames: Record<Range, string> = {
    today: t.timeframeToday,
    "7d": t.timeframe7d,
    "30d": t.timeframe30d,
    all: t.timeframeAll,
  };
  function changeRange(next: Range) {
    setRange(next);
    localStorage.setItem("lott_range", next);
  }

  return (
    <>
      <div className="bg-grid" aria-hidden="true" />
      <div className="bg-grid-glow" ref={gridGlowRef} aria-hidden="true" />

      <div className="shell">
        <AppHeader
          lang={lang}
          theme={theme}
          route={route}
          isAuthenticated={isAuthenticated}
          displayName={displayName}
          avatarUrl={avatarUrl}
          myTitles={myTitles}
          onNavigate={navigate}
          onToggleTheme={() => setTheme((prev) => (prev === "light" ? "dark" : "light"))}
          onChangeLang={setLang}
          onOpenTutorial={() => setTutorialOpen(true)}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenEco={() => setEcoOpen(true)}
          onLogout={handleLogout}
        />

        <main className="main page-stage">
          {!demoMode && !isSupabaseConfigured && (
            <section className="card">
              <h2>{t.missingConfigTitle}</h2>
              <p className="muted">
                {t.missingConfigPrefix} <code>web/.env.local</code>{" "}
                {t.missingConfigAnd} <code>VITE_SUPABASE_URL</code> &amp;{" "}
                <code>VITE_SUPABASE_ANON_KEY</code>
                {t.missingConfigSuffix}
              </p>
            </section>
          )}

          {error && (
            <div className="alert alert-error" role="alert">
              {error}
            </div>
          )}

          {(demoMode || isSupabaseConfigured) && !authReady && (
            <section className="card">
              <p className="muted">{t.loadingSession}</p>
            </section>
          )}

          <Suspense fallback={null}>
            {route === "privacy" && <PrivacyPage lang={lang} />}
            {route === "imprint" && <ImprintPage lang={lang} />}
          </Suspense>

          {accountDeleted && !isAuthenticated && route !== "privacy" && route !== "imprint" && (
            <section className="card" role="status">
              <p>{t.deleteDone}</p>
            </section>
          )}

          {(demoMode || isSupabaseConfigured) &&
            authReady &&
            !isAuthenticated &&
            route !== "privacy" &&
            route !== "imprint" && (
              <Landing
                lang={lang}
                onLogin={onLogin}
                visibility={signupVis}
                onChangeVisibility={(v) => { setSignupVis(v); saveSignupChoice(v); }}
                local={<LocalView lang={lang} theme={theme} onLogin={onLogin} />}
              />
            )}

          {(demoMode || isSupabaseConfigured) && authReady && isAuthenticated && route === "overview" && (
            <>
              <div className="range-bar">
                {(cost.pricedTokens > 0 || coachSummary.usd > 0) && (
                  <button type="button" className="coach-chip" data-tour="coach" title={t.coach.kpiHint} onClick={() => setCoachOpen(true)}>
                    <span aria-hidden="true">✦</span>{" "}
                    {coachSummary.enough && coachSummary.mix
                      ? `Coach · ${t.coach.kpiShare(Math.round(coachSummary.mix.topShare * 100))}`
                      : t.coach.kpiLabel}
                  </button>
                )}
                <div className="segmented" role="group" aria-label={t.rangeAria}>
                  {RANGES.map((r) => (
                    <button key={r} type="button" className={`seg-btn ${range === r ? "seg-btn-active" : ""}`} aria-pressed={range === r} onClick={() => changeRange(r)}>
                      {rangeNames[r]}
                    </button>
                  ))}
                </div>
              </div>

              <OverviewHero
                lang={lang}
                demoMode={demoMode}
                rangeLabel={rangeNames[range]}
                totalTokens={totalTokens}
                todayTokens={todayTokens}
                activeDays={activeDays}
                totalDays={series.length}
                cost={cost}
                eco={eco}
                realtimeLive={realtimeLive}
                staleAt={staleAt}
                lastSynced={lastSynced}
                lastUpload={lastUpload}
                newestDay={newestDay}
                queued={queued}
                onOpenCost={() => setCostOpen(true)}
                onOpenEco={() => setEcoOpen(true)}
              />

              <StreakCard series={streakSeries} lang={lang} />
              {limits && <LimitsCard lang={lang} reading={limits} />}

              <section className="card chart-card" data-tour="chart">
                {!loadingData && toolsInRows.length > 1 && (
                  <ToolFilter
                    tools={toolsInRows}
                    value={activeTool}
                    onChange={setDashTool}
                    allLabel={t.toolAll}
                    ariaLabel={t.toolFilterAria}
                  />
                )}
                {loadingData ? (
                  <p className="muted">{t.loadingUsage}</p>
                ) : rows.length === 0 ? (
                  <div className="empty-state">
                    <p>
                      {t.emptyUsageBefore}{" "}
                      <strong>{t.emptyUsageStrong}</strong>{" "}
                      {t.emptyUsageAfter}
                    </p>
                    <button type="button" className="btn btn-secondary btn-xs" onClick={() => setSyncExpanded(true)}>
                      {t.emptyOpenSyncCta}
                    </button>
                  </div>
                ) : range === "today" ? (
                  <TodayHours lang={lang} date={todayZurich} loadHours={loadHours} tool={activeTool} refreshKey={reloadKey} />
                ) : (
                  <UsageBarChart
                    series={chartSeries}
                    unit={unit}
                    lang={lang}
                    theme={theme}
                    onSelectDay={unit === "day" ? setSelectedDay : undefined}
                    headerRight={
                      granOptions.length > 0 ? (
                        <div className="segmented" role="group" aria-label={t.granAria}>
                          {granOptions.map((g) => (
                            <button
                              key={g}
                              type="button"
                              className={`seg-btn ${unit === g ? "seg-btn-active" : ""}`}
                              aria-pressed={unit === g}
                              onClick={() => {
                                setGran(g);
                                localStorage.setItem("lott_gran", g);
                              }}
                            >
                              {granNames[g]}
                            </button>
                          ))}
                        </div>
                      ) : undefined
                    }
                  />
                )}
              </section>

              {!loadingData && range === "all" && rows.length > 0 && (
                <YearCalendar series={yearSeries} today={todayZurich} lang={lang} tools={yearTools} activeTool={activeTool} onSelectTool={setDashTool} onSelectDay={setSelectedDay} />
              )}

              {!loadingData && rows.length > 0 && <UsageBreakdown rows={rangeRows} lang={lang} />}

              <SyncPanel
                lang={lang}
                expanded={syncExpanded}
                onToggleExpanded={() => setSyncExpanded((prev) => !prev)}
                tab={syncTab}
                onTabChange={setSyncTab}
                syncToken={syncToken}
                creatingToken={creatingToken}
                loginCommand={loginCommand}
                os={os}
                onChangeOs={setOs}
                copied={copied}
                importing={importing}
                importStatus={importStatus}
                onCreateToken={handleCreateToken}
                onCopyCommand={handleCopyCommand}
                onFolderPicked={handleFolderPicked}
                onCsvPicked={handleCsvPicked}
                canRemember={canRememberFolders}
                savedFolders={savedFolders}
                onPickRemembered={handlePickRemembered}
                onRefreshSaved={handleRefreshSaved}
                onForgetFolders={handleForgetFolders}
              />
            </>
          )}

          {(demoMode || isSupabaseConfigured) && authReady && isAuthenticated && route === "leaderboard" && (
            <Suspense fallback={<p className="muted" role="status">…</p>}>
              <LeaderboardPage
                lang={lang}
                entries={leaderboard}
                lords={lords}
                currentUserId={effectiveUserId}
                days={leaderboardDays}
                loadCommunity={loadCommunity}
                onChangeDays={(days) => changeRange(RANGES.find((r) => RANGE_DAYS[r] === days) ?? "30d")}
                tool={leaderboardTool}
                onChangeTool={setLeaderboardTool}
                visibility={profile?.visibility}
                onOpenSettings={() => setSettingsOpen(true)}
                onSelectProfile={setSelectedProfile}
                savingTitle={savingTitle}
                onEquip={handleEquipTitle}
                realtimeLive={realtimeLive}
                lastSynced={lastSynced}
              />
            </Suspense>
          )}
        </main>

        {isAuthenticated && (
          <Suspense fallback={null}>
            {tourOpen && (
              <Tour
                lang={lang}
                open={tourOpen}
                os={os}
                onChangeOs={setOs}
                onStep={(id: StepId) => {
                  const page = TOUR_STEPS.find((s) => s.id === id)?.route;
                  if (page && page !== route) navigate(page);
                  if (id === "folder" || id === "dialog") {
                    setSyncExpanded(true);
                    setSyncTab("manual");
                  }
                }}
                onClose={() => setTourOpen(false)}
              />
            )}
            {ecoOpen && <EcoModal lang={lang} open={ecoOpen} rows={rangeRows} rangeName={rangeNames[range]} onClose={() => setEcoOpen(false)} />}
            {costOpen && <CostModal lang={lang} open={costOpen} rows={shownRows} rangeName={rangeNames[range]} onClose={() => setCostOpen(false)} />}
            {coachOpen && <CoachModal lang={lang} open={coachOpen} rows={coachRows} today={todayZurich} onSelectDay={setSelectedDay} loadHours={loadCoachHours} onClose={() => setCoachOpen(false)} />}
            {selectedDay !== null && <DayDetail lang={lang} date={selectedDay} rows={rows} loadHours={loadHours} onClose={() => setSelectedDay(null)} />}
            {selectedProfile !== null && <ProfileModal lang={lang} theme={theme} entry={selectedProfile} titles={titlesOf(lords, selectedProfile.user_id).map((l) => l.title)} loadUsage={loadProfileUsage} onClose={() => setSelectedProfile(null)} />}
            {tutorialOpen && (
              <Tutorial
                lang={lang}
                open={tutorialOpen}
                onClose={closeTutorial}
                os={os}
                detectedOS={detectedOS}
                onChangeOs={setOs}
                importing={importing}
                importStatus={importStatus}
                onFolderPicked={handleFolderPicked}
                onStartTour={() => {
                  closeTutorial();
                  navigate("overview");
                  setTourOpen(true);
                }}
                syncToken={syncToken}
                creatingToken={creatingToken}
                onCreateToken={handleCreateToken}
                loginCommand={loginCommand}
                copied={copied}
                onCopyCommand={handleCopyCommand}
              />
            )}
            {settingsOpen && (
              <AccountSettings
                lang={lang}
                open={settingsOpen}
                onClose={() => setSettingsOpen(false)}
                displayName={displayName}
                avatarUrl={avatarUrl}
                visibility={profile?.visibility}
                savingVisibility={savingVisibility}
                onChangeVisibility={handleChangeVisibility}
                subscriptions={profile?.subscriptions}
                savingSubscriptions={savingSubscriptions}
                onChangeSubscriptions={handleChangeSubscriptions}
                detectedPlan={detectedPlan}
                tools={toolSummaries(rows, profile?.blocked_tools)}
                toolsRange={rangeNames[loadAll ? "all" : "30d"]}
                busyTool={busyTool}
                toolStatus={toolStatus}
                onDeleteTool={handleDeleteTool}
                onAllowTool={handleAllowTool}
                connections={connections}
                titles={myTitles}
                exporting={exporting}
                exportFailed={exportFailed}
                onExport={handleExport}
                deleting={deletingAccount}
                onDelete={handleDeleteAccount}
              />
            )}
          </Suspense>
        )}

        <PwaBar lang={lang} />
        <AppFooter lang={lang} />
      </div>
    </>
  );
}
