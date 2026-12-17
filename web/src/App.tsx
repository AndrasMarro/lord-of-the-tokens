import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { AppFooter, AppHeader, BgGrid, type Route } from "./components/AppChrome";
import { Landing } from "./components/Landing";
import type { LeaderboardEntry, TimeframeDays } from "./components/LeaderboardPage";
import { LocalView } from "./components/LocalView";
import { OverviewPage } from "./components/OverviewPage";
import { PwaBar } from "./components/PwaBar";
import { SyncPanel } from "./components/SyncPanel";
import { DEMO_LIMITS, isDevDemoMode } from "./demoData";
import { detectInitialLang, persistLang, translations, type Lang } from "./i18n";
import { imprintReady } from "./imprint";
import { readLimits, type LimitReading } from "./limits";
import { titlesOf } from "./lords";
import { startViewTransitionSafe } from "./motion";
import { detectOS, type OS } from "./os";
import { RANGES, rowsInRange, type Range } from "./series";
import { isSupabaseConfigured } from "./supabase";
import { applyTheme, detectInitialTheme, type Theme } from "./theme";
import { TOUR_STEPS, type StepId } from "./tour";
import { useAccountActions } from "./useAccountActions";
import { useAuthSession } from "./useAuthSession";
import { useLeaderboardData } from "./useLeaderboardData";
import { useOwnUsage } from "./useOwnUsage";
import { useSyncToken } from "./useSyncToken";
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

import "./chrome.css";
import "./telemetry.css";
import "./chart.css";
import "./layout.css";
import "./modal.css";

const RANGE_DAYS: Record<Range, TimeframeDays> = { today: 1, "7d": 7, "30d": 30, all: null };
const TUTORIAL_KEY = "lott_tutorial_seen";
type AppModal = "settings" | "tutorial" | "eco" | "cost" | "coach" | "tour" | null;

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
  const [theme, setTheme] = useState<Theme>(() => {
    const initial = detectInitialTheme();
    applyTheme(initial);
    return initial;
  });
  const [lang, setLang] = useState<Lang>(() => {
    const initial = detectInitialLang();
    persistLang(initial);
    return initial;
  });
  const langRef = useRef<Lang>(lang);
  langRef.current = lang;

  const [route, setRoute] = useState<Route>(() => readHashRoute());
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [leaderboardTick, setLeaderboardTick] = useState(0);
  const [accountDeleted, setAccountDeleted] = useState(false);

  const [syncExpanded, setSyncExpanded] = useState(false);
  const [syncTab, setSyncTab] = useState<"auto" | "manual">("auto");
  const [dashTool, setDashTool] = useState<string | null>(null);
  const [range, setRange] = useState<Range>(() => {
    const saved = localStorage.getItem("lott_range");
    return RANGES.includes(saved as Range) ? (saved as Range) : "30d";
  });
  const [modal, setModal] = useState<AppModal>(null);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [selectedProfile, setSelectedProfile] = useState<LeaderboardEntry | null>(null);
  const [os, setOs] = useState<OS>(detectOS);
  const [limits, setLimits] = useState<LimitReading | null>(() => (demoMode ? DEMO_LIMITS : readLimits()));

  const todayZurich = useZurichToday();
  const t = translations[lang];
  const loadAll = range === "all";
  const leaderboardDays = RANGE_DAYS[range];
  const bumpReload = useCallback(() => setReloadKey((k) => k + 1), []);
  const bumpLeaderboard = () => setLeaderboardTick((n) => n + 1);
  const clearLimitsState = () => setLimits(null);

  const { clearSyncToken, ...syncTokenProps } = useSyncToken({ demoMode, os, onError: setError });

  function navigate(next: Route) {
    const targetHash = routeToHash(next, demoMode);
    if (window.location.hash !== targetHash) window.history.replaceState(null, "", targetHash);
    setRoute((prev) => {
      if (prev === next) return prev;
      startViewTransitionSafe(() => setRoute(next));
      return prev;
    });
  }

  const auth = useAuthSession({
    demoMode,
    onError: setError,
    onClearLimits: clearLimitsState,
    onSignedOut: clearSyncToken,
  });
  const userId = auth.session?.user.id;
  const isAuthenticated = demoMode || Boolean(auth.session);
  const effectiveUserId = demoMode ? "demo-me" : (userId ?? "");

  const usage = useOwnUsage({
    demoMode,
    session: auth.session,
    loadAll,
    todayZurich,
    reloadKey,
    onError: setError,
    onLeaderboardTick: bumpLeaderboard,
  });

  const imp = useUsageImport({
    demoMode,
    userId,
    langRef,
    onError: setError,
    onUploaded: bumpReload,
    onLimits: setLimits,
  });

  const acct = useAccountActions({
    demoMode,
    session: auth.session,
    profile: usage.profile,
    setProfile: usage.setProfile,
    rowsRef: usage.rowsRef,
    setRows: usage.setRows,
    onError: setError,
    onLeaderboardTick: bumpLeaderboard,
    onClearLimits: clearLimitsState,
    onAccountDeleted: () => {
      imp.resetLocalState();
      setAccountDeleted(true);
      setModal(null);
      clearSyncToken();
      navigate("overview");
    },
    deleteFailedText: t.deleteFailed,
  });

  const lb = useLeaderboardData({
    demoMode,
    userId,
    effectiveUserId,
    route,
    leaderboardDays,
    leaderboardTick,
    rowsRef: usage.rowsRef,
    langRef,
    onError: setError,
    onTick: bumpLeaderboard,
  });

  useEffect(() => {
    const onHash = () => startViewTransitionSafe(() => setRoute(readHashRoute()));
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  // First visit with an empty dashboard: open the guide once. Closing or skipping it remembers that.
  useEffect(() => {
    if (!auth.authReady || !isAuthenticated || usage.loadingData || usage.rows.length > 0) return;
    try {
      if (!localStorage.getItem(TUTORIAL_KEY)) setModal("tutorial");
    } catch { /* storage blocked: the header button still opens the guide */ }
  }, [auth.authReady, isAuthenticated, usage.loadingData, usage.rows.length]);

  function closeTutorial(next: AppModal = null) {
    setModal(next);
    try { localStorage.setItem(TUTORIAL_KEY, "1"); } catch { /* ignore */ }
  }

  function changeRange(next: Range) {
    setRange(next);
    localStorage.setItem("lott_range", next);
  }

  async function onLogin() {
    setAccountDeleted(false);
    await auth.handleGitHubLogin();
  }

  const myTitles = titlesOf(lb.lords, effectiveUserId);
  const displayName = usage.profile?.username || (auth.session?.user.user_metadata?.user_name as string | undefined) || "GitHub";
  const avatarUrl = usage.profile?.avatar_url || (auth.session?.user.user_metadata?.avatar_url as string | undefined) || "";
  const rangeNames: Record<Range, string> = { today: t.timeframeToday, "7d": t.timeframe7d, "30d": t.timeframe30d, all: t.timeframeAll };
  const modalRangeRows = modal === "eco" || modal === "cost" ? rowsInRange(usage.rows, range, todayZurich) : [];
  const modalCostRows =
    modal === "cost" && dashTool && usage.rows.some((r) => r.tool === dashTool)
      ? modalRangeRows.filter((r) => r.tool === dashTool)
      : modalRangeRows;
  const ready = (demoMode || isSupabaseConfigured) && auth.authReady;
  const isLegalRoute = route === "privacy" || route === "imprint";

  return (
    <>
      <BgGrid />
      <div className="shell">
        <AppHeader
          lang={lang} theme={theme} route={route} isAuthenticated={isAuthenticated}
          displayName={displayName} avatarUrl={avatarUrl} myTitles={myTitles}
          onNavigate={navigate}
          onToggleTheme={() => { const next: Theme = theme === "light" ? "dark" : "light"; applyTheme(next); setTheme(next); }}
          onChangeLang={(next) => { persistLang(next); setLang(next); }}
          onOpenTutorial={() => setModal("tutorial")}
          onOpenSettings={() => setModal("settings")}
          onOpenEco={() => setModal("eco")}
          onLogout={auth.handleLogout}
        />

        <main className="main page-stage">
          {!demoMode && !isSupabaseConfigured && (
            <section className="card">
              <h2>{t.missingConfigTitle}</h2>
              <p className="muted">
                {t.missingConfigPrefix} <code>web/.env.local</code> {t.missingConfigAnd}{" "}
                <code>VITE_SUPABASE_URL</code> &amp; <code>VITE_SUPABASE_ANON_KEY</code>{t.missingConfigSuffix}
              </p>
            </section>
          )}
          {error && <div className="alert alert-error" role="alert">{error}</div>}
          {(demoMode || isSupabaseConfigured) && !auth.authReady && (
            <section className="card"><p className="muted">{t.loadingSession}</p></section>
          )}

          <Suspense fallback={null}>
            {route === "privacy" && <PrivacyPage lang={lang} />}
            {route === "imprint" && <ImprintPage lang={lang} />}
          </Suspense>

          {accountDeleted && !isAuthenticated && !isLegalRoute && (
            <section className="card" role="status"><p>{t.deleteDone}</p></section>
          )}

          {ready && !isAuthenticated && !isLegalRoute && (
            <Landing lang={lang} onLogin={onLogin} local={<LocalView lang={lang} theme={theme} onLogin={onLogin} />} />
          )}

          {ready && isAuthenticated && route === "overview" && (
            <>
              <OverviewPage
                lang={lang} theme={theme} demoMode={demoMode} todayZurich={todayZurich} reloadKey={reloadKey}
                loadingData={usage.loadingData} rows={usage.rows} range={range} onChangeRange={changeRange}
                dashTool={dashTool} onSelectTool={setDashTool} limits={limits}
                realtimeLive={usage.realtimeLive} staleAt={usage.staleAt} lastSynced={usage.lastSynced}
                lastUpload={imp.lastUpload} queued={imp.queued} loadHours={usage.loadHours}
                onOpenCoach={() => setModal("coach")} onOpenCost={() => setModal("cost")}
                onOpenEco={() => setModal("eco")} onSelectDay={setSelectedDay}
                onOpenSync={() => setSyncExpanded(true)}
              />
              <SyncPanel
                lang={lang} expanded={syncExpanded} onToggleExpanded={() => setSyncExpanded((p) => !p)}
                tab={syncTab} onTabChange={setSyncTab} os={os} onChangeOs={setOs} {...syncTokenProps}
                importing={imp.importing} importStatus={imp.importStatus}
                onFolderPicked={imp.handleFolderPicked} onCsvPicked={imp.handleCsvPicked}
                savedFolders={imp.savedFolders} onPickRemembered={imp.handlePickRemembered}
                onRefreshSaved={imp.handleRefreshSaved} onForgetFolders={imp.handleForgetFolders}
              />
            </>
          )}

          {ready && isAuthenticated && route === "leaderboard" && (
            <Suspense fallback={<p className="muted" role="status">…</p>}>
              <LeaderboardPage
                lang={lang} entries={lb.leaderboard} lords={lb.lords} currentUserId={effectiveUserId}
                days={leaderboardDays} loadCommunity={lb.loadCommunity}
                onChangeDays={(days) => changeRange(RANGES.find((r) => RANGE_DAYS[r] === days) ?? "30d")}
                tool={lb.leaderboardTool} onChangeTool={lb.setLeaderboardTool}
                visibility={usage.profile?.visibility} onOpenSettings={() => setModal("settings")}
                onSelectProfile={setSelectedProfile} savingTitle={lb.savingTitle} onEquip={lb.handleEquipTitle}
                realtimeLive={usage.realtimeLive} lastSynced={usage.lastSynced}
              />
            </Suspense>
          )}
        </main>

        {isAuthenticated && (
          <Suspense fallback={null}>
            {modal === "tour" && (
              <Tour
                lang={lang} open os={os} onChangeOs={setOs} onClose={() => setModal(null)}
                onStep={(id: StepId) => {
                  const page = TOUR_STEPS.find((s) => s.id === id)?.route;
                  if (page && page !== route) navigate(page);
                  if (id === "folder" || id === "dialog") { setSyncExpanded(true); setSyncTab("manual"); }
                }}
              />
            )}
            {modal === "eco" && <EcoModal lang={lang} open rows={modalRangeRows} rangeName={rangeNames[range]} onClose={() => setModal(null)} />}
            {modal === "cost" && <CostModal lang={lang} open rows={modalCostRows} rangeName={rangeNames[range]} onClose={() => setModal(null)} />}
            {modal === "coach" && <CoachModal lang={lang} open rows={rowsInRange(usage.rows, "30d", todayZurich)} today={todayZurich} onSelectDay={setSelectedDay} loadHours={usage.loadCoachHours} onClose={() => setModal(null)} />}
            {selectedDay !== null && <DayDetail lang={lang} date={selectedDay} rows={usage.rows} loadHours={usage.loadHours} onClose={() => setSelectedDay(null)} />}
            {selectedProfile !== null && <ProfileModal lang={lang} theme={theme} entry={selectedProfile} titles={titlesOf(lb.lords, selectedProfile.user_id).map((l) => l.title)} loadUsage={lb.loadProfileUsage} onClose={() => setSelectedProfile(null)} />}
            {modal === "tutorial" && (
              <Tutorial
                lang={lang} open onClose={() => closeTutorial()} os={os} onChangeOs={setOs}
                importing={imp.importing} importStatus={imp.importStatus} onFolderPicked={imp.handleFolderPicked}
                onStartTour={() => { navigate("overview"); closeTutorial("tour"); }}
                {...syncTokenProps}
              />
            )}
            {modal === "settings" && (
              <AccountSettings
                lang={lang} open onClose={() => setModal(null)} displayName={displayName} avatarUrl={avatarUrl}
                visibility={usage.profile?.visibility} savingVisibility={acct.savingVisibility}
                onChangeVisibility={acct.handleChangeVisibility}
                subscriptions={usage.profile?.subscriptions} savingSubscriptions={acct.savingSubscriptions}
                onChangeSubscriptions={acct.handleChangeSubscriptions}
                planType={limits?.planType} rows={usage.rows} blockedTools={usage.profile?.blocked_tools}
                toolsRange={rangeNames[loadAll ? "all" : "30d"]} busyTool={acct.busyTool} toolResult={acct.toolResult}
                onDeleteTool={acct.handleDeleteTool} onAllowTool={acct.handleAllowTool}
                connections={acct.connections} titles={myTitles}
                exporting={acct.exporting} exportFailed={acct.exportFailed} onExport={acct.handleExport}
                deleting={acct.deletingAccount} onDelete={acct.handleDeleteAccount}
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
