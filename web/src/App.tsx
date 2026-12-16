import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { buildDemoHours, mergeHourSpellings, type HourRow } from "./dayDetail";
import { RANGES, bucketSeries, mergeModelSpellings, toBreakdown, rangeDays, rowsInRange, toSeries, type DailyRow, type Granularity, type Range } from "./series";
import { TodayHours } from "./components/TodayHours";
import { parseCommunity, type CommunityUsage } from "./community";
import {
  isSupabaseConfigured,
  supabase,
  supabaseAnonKey,
  supabaseUrl,
} from "./supabase";
import { todayZurichDate } from "./parseLogs";
import { detectInitialLang, persistLang, translations, type Lang } from "./i18n";
import { applyTheme, detectInitialTheme, type Theme } from "./theme";
import { prefersReducedMotion, startViewTransitionSafe } from "./motion";
import { UsageBarChart } from "./components/UsageChart";
import { SyncPanel } from "./components/SyncPanel";
import type { ConnectionsStatus } from "./components/AccountSettings";
import { parseLords, titlesOf, type Lord, type LordTitle } from "./lords";
import { Landing } from "./components/Landing";
import { buildLoginCommand, detectOS, type OS } from "./os";
import { ecoOf } from "./eco";
import { StreakCard } from "./components/StreakCard";
import { LimitsCard } from "./components/LimitsCard";
import { LocalView } from "./components/LocalView";
import { clearOffline, loadOwn, saveOwn } from "./offlineCache";
import { clearLimits, readLimits, type LimitReading } from "./limits";
import { PwaBar } from "./components/PwaBar";
import { YearCalendar } from "./components/YearCalendar";
import { dailyCsv, downloadText, exportJson, type HourlyRow } from "./exportData";
import { canRememberFolders } from "./folderMemory";
import { costOf } from "./cost";
import { coachOf } from "./coach";
import { normalizeSubscriptions, type SubscriptionId } from "./subscriptions";
import { TOUR_STEPS, type StepId } from "./tour";
import { imprintReady } from "./imprint";
import { ToolFilter } from "./components/ToolFilter";
import { clearGitHubConnectionsCache, getGitHubConnections, GitHubRateLimitError } from "./githubGraph";
import { UsageBreakdown } from "./components/UsageBreakdown";
import { AppFooter, AppHeader, type Route } from "./components/AppChrome";
import { OverviewHero } from "./components/OverviewHero";
import {
  DEMO_COMMUNITY,
  DEMO_LIMITS,
  buildDemoLeaderboard,
  buildDemoLords,
  buildDemoRows,
  buildDemoUsage,
  isDevDemoMode,
} from "./demoData";
import { fetchHourlyRows, fetchUsageRows, isNetworkError } from "./usageApi";
import { useUsageImport } from "./useUsageImport";
import {
  type LeaderboardEntry,
  type TimeframeDays,
  type Visibility,
} from "./components/LeaderboardPage";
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

type Profile = {
  username: string | null;
  avatar_url: string | null;
  visibility?: Visibility;
  subscriptions?: string[];
};

const RANGE_DAYS: Record<Range, TimeframeDays> = { today: 1, "7d": 7, "30d": 30, all: null };
const TUTORIAL_KEY = "lott_tutorial_seen";

function readHashRoute(): Route {
  const hash = window.location.hash;
  if (hash.startsWith("#/privacy")) return "privacy";
  if (hash.startsWith("#/imprint") && imprintReady()) return "imprint";
  return hash.startsWith("#/leaderboard") ? "leaderboard" : "overview";
}

export default function App() {
  const demoMode = isDevDemoMode();
  const [theme, setTheme] = useState<Theme>(() => detectInitialTheme());
  const [lang, setLang] = useState<Lang>(() => detectInitialLang());
  const langRef = useRef<Lang>(lang);
  langRef.current = lang;

  const [route, setRoute] = useState<Route>(() => readHashRoute());
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(demoMode || !isSupabaseConfigured);
  const [profile, setProfile] = useState<Profile | null>(() =>
    demoMode ? { username: "alex", avatar_url: null, visibility: "public" } : null,
  );
  const [rows, setRows] = useState<DailyRow[]>(() => (demoMode ? buildDemoRows() : []));
  const rowsRef = useRef(rows);
  rowsRef.current = rows;
  const [loadingData, setLoadingData] = useState(false);
  const [syncExpanded, setSyncExpanded] = useState(false);
  const [syncToken, setSyncToken] = useState<string | null>(null);
  const [creatingToken, setCreatingToken] = useState(false);
  const [copied, setCopied] = useState(false);
  const [lastSynced, setLastSynced] = useState<Date | null>(() => (demoMode ? new Date() : null));
  const [realtimeLive, setRealtimeLive] = useState(demoMode);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>(() =>
    demoMode ? buildDemoLeaderboard(30) : [],
  );
  const [leaderboardTool, setLeaderboardTool] = useState<string | null>(null);
  const [lords, setLords] = useState<Lord[]>([]);
  const [savingTitle, setSavingTitle] = useState(false);
  const [demoTitle, setDemoTitle] = useState<LordTitle | null>("week");
  // Bumped by every usage refresh and visibility change, so the leaderboard effect refetches.
  const [leaderboardTick, setLeaderboardTick] = useState(0);
  const [dashTool, setDashTool] = useState<string | null>(null);
  const [range, setRange] = useState<Range>(() => {
    const saved = localStorage.getItem("lott_range");
    return RANGES.includes(saved as Range) ? (saved as Range) : "30d";
  });
  // The leaderboard follows the overview's period (one switch for both pages).
  const leaderboardDays = RANGE_DAYS[range];
  // How many days one bar of the history chart stands for. Only offered where it makes sense (see granOptions).
  const [gran, setGran] = useState<Granularity>(() => {
    const saved = localStorage.getItem("lott_gran");
    return saved === "week" || saved === "month" ? saved : "day";
  });
  // 30 days are always loaded (the flame needs them); "All time" reads the whole history.
  const loadAll = range === "all";
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [accountDeleted, setAccountDeleted] = useState(false);
  const [savingVisibility, setSavingVisibility] = useState(false);
  const [savingSubscriptions, setSavingSubscriptions] = useState(false);
  const [selectedProfile, setSelectedProfile] = useState<LeaderboardEntry | null>(null);
  const detectedOS = useMemo(() => detectOS(), []);
  const [os, setOs] = useState<OS>(detectedOS);
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const [ecoOpen, setEcoOpen] = useState(false);
  const [costOpen, setCostOpen] = useState(false);
  const [coachOpen, setCoachOpen] = useState(false);
  // Offline help: the overview shows the last loaded numbers (staleAt = when), counters wait in the queue.
  const [staleAt, setStaleAt] = useState<number | null>(null);
  const [limits, setLimits] = useState<LimitReading | null>(() => (demoMode ? DEMO_LIMITS : readLimits()));
  const [tourOpen, setTourOpen] = useState(false);
  const [syncTab, setSyncTab] = useState<"auto" | "manual">("auto");
  const [connections, setConnections] = useState<ConnectionsStatus>({ state: "idle", count: null });
  const [exporting, setExporting] = useState(false);
  const [exportFailed, setExportFailed] = useState(false);

  const gridGlowRef = useRef<HTMLDivElement | null>(null);

  const t = translations[lang];
  const isAuthenticated = demoMode || Boolean(session);
  const effectiveUserId = demoMode ? "demo-me" : (session?.user.id ?? "");
  const myTitles = useMemo(() => titlesOf(lords, effectiveUserId), [lords, effectiveUserId]);

  const bumpReload = useCallback(() => setReloadKey((k) => k + 1), []);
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
  } = useUsageImport({
    demoMode,
    userId: session?.user.id,
    langRef,
    onError: setError,
    onUploaded: bumpReload,
    onLimits: setLimits,
  });

  function patchProfile(patch: Partial<Profile>) {
    setProfile((prev) => ({
      username: prev?.username ?? null,
      avatar_url: prev?.avatar_url ?? null,
      visibility: prev?.visibility ?? "public",
      subscriptions: prev?.subscriptions,
      ...patch,
    }));
  }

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

  function navigate(next: Route) {
    const suffix = demoMode ? "?preview=demo" : "";
    const targetHash = next === "leaderboard" ? `#/leaderboard${suffix}` : `#/${suffix}`;
    if (window.location.hash !== targetHash) {
      window.history.replaceState(null, "", targetHash);
    }
    if (route === next) return;
    startViewTransitionSafe(() => setRoute(next));
  }

  useEffect(() => {
    if (demoMode || !supabase) return;

    let mounted = true;
    supabase.auth.getSession().then(({ data, error: sessionErr }) => {
      if (!mounted) return;
      if (sessionErr) setError(sessionErr.message);
      setSession(data.session ?? null);
      setAuthReady(true);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession);
      if (!nextSession) {
        setProfile(null);
        setRows([]);
        setLeaderboard([]);
        setSyncToken(null);
      }
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, [demoMode]);

  useEffect(() => {
    if (demoMode || !supabase || !session?.user) return;
    const client = supabase;
    const userId = session.user.id;
    let mounted = true;
    let hadCache = false;
    let lastProfile: unknown = null;

    async function fetchUsage(initial = false) {
      if (initial) {
        setLoadingData(true);
        setError(null);
        // Open with the last loaded numbers while the network answers (or does not).
        const cached = await loadOwn(userId);
        if (cached && mounted) {
          hadCache = true;
          setRows(mergeModelSpellings(cached.rows));
          if (cached.profile) setProfile(cached.profile as Profile);
          lastProfile = cached.profile;
          setStaleAt(cached.savedAt);
        }
      }

      const [profileRes, usageRes] = await Promise.all([
        initial
          ? client.from("profiles").select("*").eq("id", userId).maybeSingle()
          : Promise.resolve({ data: null, error: null }),
        fetchUsageRows(client, loadAll ? null : toSeries([], 30, todayZurichDate())[0].date),
      ]);

      if (!mounted) return;

      if (profileRes.error) {
        setError(profileRes.error.message);
      } else if (profileRes.data) {
        setProfile(profileRes.data as Profile);
        lastProfile = profileRes.data;
      }

      if (usageRes.error) {
        // With a stored copy on screen, an unreachable server is no error: the overview says how old the numbers are.
        if (initial && !hadCache) setError(usageRes.error.message);
      } else {
        const fresh = mergeModelSpellings((usageRes.data as DailyRow[] | null) ?? []);
        setRows(fresh);
        setLastSynced(new Date());
        setStaleAt(null);
        void saveOwn(userId, fresh, lastProfile);
      }

      if (initial) setLoadingData(false);
      else setLeaderboardTick((n) => n + 1);
    }

    fetchUsage(true);

    const channel = client
      .channel(`daily_usage_live_${userId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "daily_usage" }, () => {
        fetchUsage(false);
      })
      .subscribe((status) => {
        if (!mounted) return;
        setRealtimeLive(status === "SUBSCRIBED");
      });

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === "visible") fetchUsage(false);
    }, 15_000);

    function handleVisibilityChange() {
      if (document.visibilityState === "visible") fetchUsage(false);
    }
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      mounted = false;
      setRealtimeLive(false);
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      client.removeChannel(channel);
    };
  }, [demoMode, session?.user?.id, reloadKey, loadAll]);

  useEffect(() => {
    if (demoMode) {
      setLeaderboard(buildDemoLeaderboard(leaderboardDays));
      return;
    }
    if (!supabase || !session?.user || route !== "leaderboard") return;
    // Only this effect loads the leaderboard; `mounted` drops answers for an older range or tool.
    let mounted = true;
    supabase
      .rpc("get_leaderboard", { p_days: leaderboardDays, p_tool: leaderboardTool })
      .then(({ data, error: lbErr }) => {
        if (!mounted) return;
        if (lbErr) setError(isNetworkError(lbErr) ? translations[langRef.current].leaderboardOffline : lbErr.message);
        else if (Array.isArray(data)) setLeaderboard(data as LeaderboardEntry[]);
      });
    return () => {
      mounted = false;
    };
  }, [demoMode, session?.user?.id, route, leaderboardDays, leaderboardTool, leaderboardTick]);

  // Titles are cosmetic, so a failed request just leaves them out instead of showing an error.
  useEffect(() => {
    if (demoMode) {
      setLords(buildDemoLords(demoTitle));
      return;
    }
    if (!supabase || !session?.user) return;
    let mounted = true;
    supabase.rpc("get_lords").then(({ data }) => {
      if (mounted) setLords(parseLords(data));
    });
    return () => {
      mounted = false;
    };
  }, [demoMode, session?.user?.id, route, leaderboardTick, demoTitle]);

  async function handleEquipTitle(next: LordTitle | null) {
    // Optimistic: the ring moves at once, the server answer only corrects it if saving failed.
    const me = effectiveUserId;
    setLords((prev) => prev.map((l) => (l.user_id === me ? { ...l, equipped: l.title === next } : l)));
    if (demoMode) {
      setDemoTitle(next);
      return;
    }
    if (!supabase || !session?.user) return;
    setSavingTitle(true);
    setError(null);
    const { error: updErr } = await supabase
      .from("profiles")
      .update({ equipped_title: next })
      .eq("id", session.user.id);
    setSavingTitle(false);
    if (updErr) setError(updErr.message);
    setLeaderboardTick((n) => n + 1);
  }

  const todayZurich = todayZurichDate();
  const toolsInRows = useMemo(
    () => [...new Set(rows.map((r) => r.tool).filter((x): x is string => !!x))].sort(),
    [rows],
  );
  const activeTool = dashTool && toolsInRows.includes(dashTool) ? dashTool : null;
  // The flame counts any tool, so it ignores the tool filter of the chart.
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
  const yearSeries = useMemo(() => toSeries(shownRows, 371, todayZurich), [shownRows, todayZurich]);
  const yearTools = useMemo(
    () => toBreakdown(rows.filter((r) => r.date > new Date(Date.parse(todayZurich) - 371 * 86_400_000).toISOString().slice(0, 10))).byTool,
    [rows, todayZurich],
  );
  const eco = useMemo(() => ecoOf(rangeRows), [rangeRows]);
  const newestDay = useMemo(() => rows.reduce<string | null>((m, r) => (m === null || r.date > m ? r.date : m), null), [rows]);
  const todayTokens = series[series.length - 1]?.tokens ?? 0;
  const activeDays = useMemo(() => series.filter((p) => p.tokens > 0).length, [series]);

  async function handleGitHubLogin() {
    if (!supabase) return;
    setError(null);
    setAccountDeleted(false);
    const { error: loginErr } = await supabase.auth.signInWithOAuth({
      provider: "github",
      options: { redirectTo: window.location.origin + import.meta.env.BASE_URL },
    });
    if (loginErr) setError(loginErr.message);
  }

  // Hourly counters of one day. They live in their own table, so they are loaded on demand.
  const loadHours = useCallback(
    async (date: string): Promise<HourRow[]> => {
      if (demoMode) {
        return rowsRef.current
          .filter((r) => r.date === date)
          .flatMap((r) =>
            buildDemoHours(`${date}${r.model}`, r.input_tokens + r.output_tokens).map((tokens, hour) => ({
              hour,
              tokens,
              tool: r.tool,
              model: r.model,
            })),
          );
      }
      if (!supabase) return [];
      const { data, error: hourErr } = await supabase.from("hourly_usage").select("hour, tokens, tool, model").eq("date", date);
      if (hourErr) throw new Error(hourErr.message);
      return mergeHourSpellings(data ?? []);
    },
    [demoMode],
  );

  // Hourly counters across the last 30 days for the Coach's night-shift rule (owner-only, never cached).
  const loadCoachHours = useCallback(async () => {
    if (demoMode) {
      return rowsInRange(rowsRef.current, "30d", todayZurich).flatMap((r) =>
        buildDemoHours(`${r.date}${r.model}`, r.input_tokens + r.output_tokens).map((tokens, hour) => ({ hour, tokens })),
      );
    }
    if (!supabase) return [];
    const start = toSeries([], 30, todayZurich)[0].date;
    const { data, error: hourErr } = await fetchHourlyRows(supabase, start);
    if (hourErr) throw new Error(hourErr.message);
    return (data ?? []).map((r) => ({ hour: Number(r.hour), tokens: Number(r.tokens) }));
  }, [demoMode, todayZurich]);

  // Most used tools and models among the people this user may see (the database applies the visibility).
  const loadCommunity = useCallback(
    async (days: number | null): Promise<CommunityUsage> => {
      if (demoMode) return DEMO_COMMUNITY;
      if (!supabase) return { tools: [], models: [] };
      const { data, error: communityErr } = await supabase.rpc("get_community_usage", { p_days: days });
      if (communityErr) throw new Error(communityErr.message);
      return parseCommunity(data);
    },
    [demoMode],
  );

  // "Download my data": the file is built here from the caller's own rows (the database only returns those) and never leaves the browser.
  async function handleExport(kind: "json" | "csv") {
    setExporting(true);
    setExportFailed(false);
    try {
      let daily: DailyRow[] = rowsRef.current;
      let hourly: HourlyRow[] = [];
      if (!demoMode && supabase) {
        const [d, h] = await Promise.all([fetchUsageRows(supabase, null), fetchHourlyRows(supabase)]);
        if (d.error || h.error) throw new Error((d.error ?? h.error)?.message);
        daily = d.data ?? [];
        hourly = (h.data ?? []).map((r) => ({ ...r, hour: Number(r.hour), tokens: Number(r.tokens) }));
      }
      const day = todayZurichDate();
      if (kind === "json") {
        downloadText(
          `lord-of-the-tokens-${day}.json`,
          "application/json",
          exportJson({ username: profile?.username ?? null, visibility: profile?.visibility ?? null }, daily, hourly),
        );
      } else {
        downloadText(`lord-of-the-tokens-${day}.csv`, "text/csv", dailyCsv(daily));
      }
    } catch {
      setExportFailed(true);
    } finally {
      setExporting(false);
    }
  }

  async function handleDeleteAccount() {
    if (!supabase || demoMode) return;
    setError(null);
    setDeletingAccount(true);
    const { error: delErr } = await supabase.rpc("delete_my_account");
    if (delErr) {
      setDeletingAccount(false);
      setError(t.deleteFailed);
      return;
    }
    clearGitHubConnectionsCache();
    clearLimits();
    setLimits(null);
    await clearOffline();
    // The server session is already gone with the user; only clear this browser.
    await supabase.auth.signOut({ scope: "local" });
    setDeletingAccount(false);
    setAccountDeleted(true);
    setSettingsOpen(false);
    setSyncToken(null);
    navigate("overview");
  }

  async function handleLogout() {
    if (!supabase) return;
    setError(null);
    const { error: signOutErr } = await supabase.auth.signOut();
    if (signOutErr) setError(signOutErr.message);
    else {
      clearLimits();
      setLimits(null);
      await clearOffline();
    }
  }

  async function handleChangeVisibility(nextVis: Visibility) {
    if (demoMode) {
      patchProfile({ visibility: nextVis });
      return;
    }
    if (!supabase || !session?.user) return;
    setSavingVisibility(true);
    setError(null);
    const { error: updErr } = await supabase
      .from("profiles")
      .update({ visibility: nextVis })
      .eq("id", session.user.id);
    if (updErr) {
      setSavingVisibility(false);
      setError(updErr.message);
      return;
    }
    // The contacts link only exists while "connections" is chosen; drop it otherwise.
    if (nextVis !== "connections") {
      const { error: clearErr } = await supabase.rpc("set_my_connections", { p_github_ids: [] });
      if (clearErr) setError(clearErr.message);
      setConnections({ state: "idle", count: null });
    }
    setSavingVisibility(false);
    patchProfile({ visibility: nextVis });
    setLeaderboardTick((n) => n + 1);
  }

  async function handleChangeSubscriptions(nextSubs: SubscriptionId[]) {
    const clean = normalizeSubscriptions(nextSubs);
    if (demoMode) {
      patchProfile({ subscriptions: clean });
      return;
    }
    if (!supabase || !session?.user) return;
    setSavingSubscriptions(true);
    setError(null);
    const { error: updErr } = await supabase
      .from("profiles")
      .update({ subscriptions: clean })
      .eq("id", session.user.id);
    setSavingSubscriptions(false);
    if (updErr) {
      setError(updErr.message);
      return;
    }
    patchProfile({ subscriptions: clean });
    setLeaderboardTick((n) => n + 1);
  }

  // "Connections only" is enforced by the database from a list of GitHub ids that only this
  // browser can read from GitHub, so refresh it whenever the page opens with that setting.
  const connectionsUser = profile?.username ?? null;
  const connectionsActive = profile?.visibility === "connections";
  useEffect(() => {
    const client = supabase;
    if (demoMode || !client || !session?.user || !connectionsActive || !connectionsUser) return;
    let live = true;
    setConnections((c) => ({ ...c, state: "syncing" }));
    getGitHubConnections(connectionsUser)
      .then((list) => client.rpc("set_my_connections", { p_github_ids: list.map((c) => c.id) }))
      .then(({ data, error: rpcErr }) => {
        if (!live) return;
        if (rpcErr) throw new Error(rpcErr.message);
        setConnections({ state: "idle", count: Number(data) });
        setLeaderboardTick((n) => n + 1);
      })
      .catch((err) => {
        if (live) setConnections((c) => ({ ...c, state: err instanceof GitHubRateLimitError ? "rate" : "error" }));
      });
    return () => {
      live = false;
    };
  }, [demoMode, session?.user, connectionsActive, connectionsUser]);

  // Daily rows of one person for the profile modal; the database decides who may see whom.
  const loadProfileUsage = useCallback(
    async (userId: string): Promise<DailyRow[]> => {
      if (demoMode) return userId === "demo-me" ? rowsRef.current : buildDemoUsage(userId);
      if (!supabase) return [];
      const { data, error: usageErr } = await supabase.rpc("get_user_usage", { p_user_id: userId, p_days: 30 });
      if (usageErr) throw new Error(usageErr.message);
      return mergeModelSpellings((data ?? []) as DailyRow[]);
    },
    [demoMode],
  );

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

  async function handleCopyCommand() {
    if (!loginCommand) return;
    try {
      await navigator.clipboard.writeText(loginCommand);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  const displayName =
    profile?.username ||
    (session?.user.user_metadata?.user_name as string | undefined) ||
    "GitHub";
  const avatarUrl =
    profile?.avatar_url ||
    (session?.user.user_metadata?.avatar_url as string | undefined) ||
    "";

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
                onLogin={handleGitHubLogin}
                local={<LocalView lang={lang} theme={theme} onLogin={handleGitHubLogin} />}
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
                <div className="segmented" role="group" aria-label={t.rangeAria} data-tour="range">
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
            <EcoModal lang={lang} open={ecoOpen} rows={rangeRows} rangeName={rangeNames[range]} onClose={() => setEcoOpen(false)} />
            <CostModal lang={lang} open={costOpen} rows={shownRows} rangeName={rangeNames[range]} onClose={() => setCostOpen(false)} />
            <CoachModal lang={lang} open={coachOpen} rows={coachRows} today={todayZurich} onSelectDay={setSelectedDay} loadHours={loadCoachHours} onClose={() => setCoachOpen(false)} />
            <DayDetail lang={lang} date={selectedDay} rows={rows} loadHours={loadHours} onClose={() => setSelectedDay(null)} />
            <ProfileModal lang={lang} theme={theme} entry={selectedProfile} titles={selectedProfile ? titlesOf(lords, selectedProfile.user_id).map((l) => l.title) : []} loadUsage={loadProfileUsage} onClose={() => setSelectedProfile(null)} />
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
              connections={connections}
              titles={myTitles}
              exporting={exporting}
              exportFailed={exportFailed}
              onExport={handleExport}
              deleting={deletingAccount}
              onDelete={handleDeleteAccount}
            />
          </Suspense>
        )}

        <PwaBar lang={lang} />
        <AppFooter lang={lang} />
      </div>
    </>
  );
}
