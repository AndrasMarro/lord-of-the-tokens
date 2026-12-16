import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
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
import { parseUsageCsv } from "./importCsv";
import { parseFiles, todayZurichDate, type UsageRow } from "./parseLogs";
import { detectInitialLang, numberLocale, persistLang, translations, type Lang, formatAgo, formatLongDate } from "./i18n";
import { applyTheme, detectInitialTheme, type Theme } from "./theme";
import {
  prefersReducedMotion,
  startViewTransitionSafe,
  useAnimatedNumber,
} from "./motion";
import { formatExactTokens, UsageBarChart } from "./components/UsageChart";
import { SyncPanel } from "./components/SyncPanel";
import type { ConnectionsStatus } from "./components/AccountSettings";
import { LordMarks } from "./components/LordBadge";
import { parseLords, titlesOf, type Lord, type LordTitle } from "./lords";
import { Landing } from "./components/Landing";
import { buildLoginCommand, detectOS, type OS } from "./os";
import { ecoFigures, ecoOf } from "./eco";
import { StreakCard } from "./components/StreakCard";
import { LimitsCard } from "./components/LimitsCard";
import { LocalView } from "./components/LocalView";
import { clearOffline, clearQueue, loadOwn, loadQueue, mergeQueue, saveOwn, saveQueue } from "./offlineCache";
import { clearLimits, readLimits, writeLimits, type LimitReading } from "./limits";
import { PwaBar } from "./components/PwaBar";
import { YearCalendar } from "./components/YearCalendar";
import { dailyCsv, downloadText, exportJson, type HourlyRow } from "./exportData";
import { canRememberFolders, ensureRead, filesOf, forgetFolders, loadFolders, pickFolder, rememberFolder, type Dir } from "./folderMemory";
import { costOf, formatUsd } from "./cost";
import { coachOf } from "./coach";
import { normalizeSubscriptions, type SubscriptionId } from "./subscriptions";
import { TOUR_STEPS, type StepId } from "./tour";
import { imprintReady } from "./imprint";
import { ToolFilter } from "./components/ToolFilter";
import { clearGitHubConnectionsCache, getGitHubConnections, GitHubRateLimitError } from "./githubGraph";
import { UsageBreakdown } from "./components/UsageBreakdown";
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

type Route = "overview" | "leaderboard" | "privacy" | "imprint";

function readHashRoute(): Route {
  const hash = window.location.hash;
  if (hash.startsWith("#/privacy")) return "privacy";
  if (hash.startsWith("#/imprint") && imprintReady()) return "imprint";
  return hash.startsWith("#/leaderboard") ? "leaderboard" : "overview";
}

/** localStorage key of this browser's last successful upload time. */
const LAST_UPLOAD_KEY = "lott_last_upload";

function isDevDemoMode(): boolean {
  if (!import.meta.env.DEV || typeof window === "undefined") return false;
  return (
    window.location.search.includes("preview=demo") ||
    window.location.hash.includes("preview=demo")
  );
}

function buildDemoRows(): DailyRow[] {
  const now = new Date();
  const rows: DailyRow[] = [];
  const pattern = [
    180_000, 420_000, 310_000, 0, 590_000, 740_000, 620_000, 210_000, 0, 480_000,
    920_000, 1_150_000, 840_000, 530_000, 0, 390_000, 1_420_000, 1_080_000,
    760_000, 610_000, 0, 890_000, 1_240_000, 1_680_000, 1_310_000, 940_000,
    470_000, 1_510_000, 1_890_000, 1_120_000,
  ];
  for (let i = 0; i < 30; i++) {
    const val = pattern[i];
    if (val === 0) continue;
    const d = new Date(now.getTime() - (29 - i) * 86_400_000);
    const date = todayZurichDate(d);
    const splits: [string, string, number][] = [
      ["claude-code", "claude-opus-5-5", 0.5],
      ["claude-code", "claude-sonnet-5-5", 0.14],
      ["codex", "gpt-5-codex", i % 3 === 0 ? 0.2 : 0.1],
      ["antigravity", "gemini-3-pro", 0.1],
      ["grok", "grok-4.6", 0.07],
    ];
    for (const [tool, model, share] of splits) {
      const part = val * share;
      rows.push({
        date,
        tool,
        model,
        input_tokens: Math.round(part * 0.04),
        output_tokens: Math.round(part * 0.14),
        cache_tokens: Math.round(part * 0.82),
      });
    }
  }
  return rows;
}

// Dev demo only: a stable, slightly different history per demo person.
function buildDemoUsage(userId: string): DailyRow[] {
  let h = 0;
  for (const c of userId) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const scale = 0.4 + (h % 7) / 6;
  return buildDemoRows()
    .filter((_, i) => (i + h) % 5 !== 0)
    .map((r) => ({
      ...r,
      input_tokens: Math.round(r.input_tokens * scale),
      output_tokens: Math.round(r.output_tokens * scale),
      cache_tokens: Math.round(r.cache_tokens * scale),
    }));
}

/** Demo only: a Codex reading with a 5 h and a weekly window plus recent session deltas, so the Limits card can be seen. */
const DEMO_LIMITS: LimitReading = {
  updatedAt: Date.now() - 12 * 60_000,
  planType: "plus",
  windows: [
    { id: "primary", minutes: 300, usedPct: 42, resetsAt: Math.round(Date.now() / 1000) + 2 * 3600 + 13 * 60 },
    { id: "secondary", minutes: 10080, usedPct: 71, resetsAt: Math.round(Date.now() / 1000) + 3 * 86400 },
  ],
  sessions: [
    {
      startedAt: Date.now() - 95 * 60_000,
      endedAt: Date.now() - 12 * 60_000,
      windows: [
        { id: "primary", minutes: 300, usedPct: 14, endPct: 42 },
        { id: "secondary", minutes: 10080, usedPct: 4.5, endPct: 71 },
      ],
    },
    {
      startedAt: Date.now() - 26 * 3600_000,
      endedAt: Date.now() - 24 * 3600_000,
      windows: [
        { id: "primary", minutes: 300, usedPct: 22, endPct: 38 },
        { id: "secondary", minutes: 10080, usedPct: 6, endPct: 66.5 },
      ],
    },
  ],
};

const RANGE_DAYS: Record<Range, TimeframeDays> = { today: 1, "7d": 7, "30d": 30, all: null };

function buildDemoLeaderboard(days: TimeframeDays): LeaderboardEntry[] {
  const factor = days === 1 ? 0.14 : days === 7 ? 0.45 : days === 30 ? 1 : 2.3;
  const orderSwap = days === 1 || days === 7;
  const base: LeaderboardEntry[] = [
    {
      user_id: "demo-1",
      username: "ada",
      avatar_url: null,
      input_tokens: Math.round(1_240_000 * factor),
      output_tokens: Math.round(3_420_000 * factor),
      cache_tokens: Math.round(24_800_000 * factor),
      total_tokens: Math.round(29_460_000 * factor),
      tools: ["claude-code", "antigravity", "grok"],
      subscriptions: ["claude-max-20x", "gemini-ultra"],
    },
    {
      user_id: "demo-me",
      username: "alex",
      avatar_url: null,
      input_tokens: Math.round((orderSwap ? 1_900_000 : 980_000) * factor),
      output_tokens: Math.round((orderSwap ? 4_100_000 : 2_890_000) * factor),
      cache_tokens: Math.round((orderSwap ? 27_500_000 : 19_600_000) * factor),
      total_tokens: Math.round((orderSwap ? 33_500_000 : 23_470_000) * factor),
      tools: ["claude-code", "antigravity", "codex", "grok"],
      subscriptions: ["claude-max-5x", "chatgpt-plus"],
    },
    {
      user_id: "demo-3",
      username: "lena-dev",
      avatar_url: null,
      input_tokens: Math.round(740_000 * factor),
      output_tokens: Math.round(1_950_000 * factor),
      cache_tokens: Math.round(14_200_000 * factor),
      total_tokens: Math.round(16_890_000 * factor),
      tools: ["codex", "claude-code"],
      subscriptions: ["chatgpt-pro", "claude-pro"],
    },
    {
      user_id: "demo-4",
      username: "milan",
      avatar_url: null,
      input_tokens: Math.round(410_000 * factor),
      output_tokens: Math.round(1_120_000 * factor),
      cache_tokens: Math.round(8_900_000 * factor),
      total_tokens: Math.round(10_430_000 * factor),
      tools: ["claude-code"],
      subscriptions: ["api"],
    },
  ];
  return base.sort((a, b) => b.total_tokens - a.total_tokens);
}

/** Demo titles: whoever leads each range of the demo leaderboard; "alex" is the demo user. */
const USAGE_COLUMNS = "date, tool, model, input_tokens, output_tokens, cache_tokens";

/** The caller's daily rows since `since` (null = everything). PostgREST returns at most 1,000 rows per request, so long histories are read page by page. */
async function fetchUsageRows(client: NonNullable<typeof supabase>, since: string | null) {
  const out: DailyRow[] = [];
  for (let from = 0; ; from += 1000) {
    let query = client.from("daily_usage").select(USAGE_COLUMNS);
    if (since) query = query.gte("date", since);
    // A full ordering keeps the pages from overlapping or skipping rows.
    const { data, error } = await query.order("date", { ascending: true }).order("tool").order("model").range(from, from + 999);
    if (error) return { data: null, error };
    out.push(...((data as DailyRow[] | null) ?? []));
    if (!data || data.length < 1000) return { data: out, error: null };
  }
}

/** Every hourly counter of the caller, optionally from `since` onward, page by page (PostgREST returns at most 1,000 rows per request). */
async function fetchHourlyRows(client: NonNullable<typeof supabase>, since?: string) {
  const out: HourlyRow[] = [];
  for (let from = 0; ; from += 1000) {
    let query = client.from("hourly_usage").select("date, hour, tool, model, tokens");
    if (since) query = query.gte("date", since);
    const { data, error } = await query
      .order("date").order("hour").order("tool").order("model")
      .range(from, from + 999);
    if (error) return { data: null, error };
    out.push(...((data as HourlyRow[] | null) ?? []));
    if (!data || data.length < 1000) return { data: out, error: null };
  }
}

const DEMO_COMMUNITY: CommunityUsage = {
  tools: [
    { tool: "claude-code", model: null, tokens: 38_200_000, users: 5 },
    { tool: "codex", model: null, tokens: 9_100_000, users: 3 },
    { tool: "antigravity", model: null, tokens: 6_400_000, users: 2 },
    { tool: "grok", model: null, tokens: 3_000_000, users: 2 },
  ],
  models: [
    { tool: "claude-code", model: "claude-opus-5-5", tokens: 24_800_000, users: 4 },
    { tool: "claude-code", model: "claude-sonnet-5-5", tokens: 13_400_000, users: 5 },
    { tool: "codex", model: "gpt-5-codex", tokens: 9_100_000, users: 3 },
    { tool: "antigravity", model: "gemini-3-pro", tokens: 6_400_000, users: 2 },
    { tool: "grok", model: "grok-4.6", tokens: 3_000_000, users: 2 },
  ],
};

function buildDemoLords(myTitle: LordTitle | null): Lord[] {
  const ranges: Array<[LordTitle, TimeframeDays]> = [["day", 1], ["week", 7], ["month", 30], ["tokens", null]];
  return ranges.map(([title, days]) => {
    const top = buildDemoLeaderboard(days)[0];
    const mine = top.user_id === "demo-me";
    return {
      title,
      user_id: top.user_id,
      username: top.username,
      total_tokens: top.total_tokens,
      equipped: mine ? myTitle === title : title === "tokens",
    };
  });
}

/** Custom minimalist concentric ring / forged token emblem */
function RingEmblem() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
    >
      <circle
        cx="10"
        cy="10"
        r="7.25"
        stroke="currentColor"
        strokeWidth="1.35"
        strokeOpacity="0.35"
      />
      <path
        d="M10 2.75A7.25 7.25 0 0 1 17.25 10"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path
        d="M10 17.25A7.25 7.25 0 0 1 3.72 13.62"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeOpacity="0.72"
      />
      <circle
        cx="10"
        cy="10"
        r="3"
        stroke="currentColor"
        strokeWidth="1.35"
      />
    </svg>
  );
}

function SunIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <circle cx="10" cy="10" r="3.6" stroke="currentColor" strokeWidth="1.6" />
      <path
        d="M10 2.25V4M10 16V17.75M2.25 10H4M16 10H17.75M4.52 4.52L5.76 5.76M14.24 14.24L15.48 15.48M15.48 4.52L14.24 5.76M5.76 14.24L4.52 15.48"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M15.8 12.6A6.4 6.4 0 0 1 7.4 4.2a6.6 6.6 0 1 0 8.4 8.4Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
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
    demoMode
      ? { username: "alex", avatar_url: null, visibility: "public" }
      : null
  );
  const [rows, setRows] = useState<DailyRow[]>(() =>
    demoMode ? buildDemoRows() : []
  );
  const rowsRef = useRef(rows);
  rowsRef.current = rows;
  const [loadingData, setLoadingData] = useState(false);
  const [syncExpanded, setSyncExpanded] = useState(false);
  const [syncToken, setSyncToken] = useState<string | null>(null);
  const [creatingToken, setCreatingToken] = useState(false);
  const [copied, setCopied] = useState(false);
  const [lastSynced, setLastSynced] = useState<Date | null>(() =>
    demoMode ? new Date() : null
  );
  const [realtimeLive, setRealtimeLive] = useState(demoMode);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>(() =>
    demoMode ? buildDemoLeaderboard(30) : []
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
  const [queued, setQueued] = useState(0);
  const [limits, setLimits] = useState<LimitReading | null>(() => (demoMode ? DEMO_LIMITS : readLimits()));
  // Only this browser knows when it last uploaded; the database keeps no upload times.
  const [lastUpload, setLastUpload] = useState<Date | null>(() => {
    const iso = typeof localStorage === "undefined" ? null : localStorage.getItem(LAST_UPLOAD_KEY);
    const d = iso ? new Date(iso) : null;
    return d && !Number.isNaN(d.getTime()) ? d : null;
  });
  const [tourOpen, setTourOpen] = useState(false);
  const [syncTab, setSyncTab] = useState<"auto" | "manual">("auto");
  const brandClicks = useRef<number[]>([]);
  const [connections, setConnections] = useState<ConnectionsStatus>({ state: "idle", count: null });

  const gridGlowRef = useRef<HTMLDivElement | null>(null);

  const t = translations[lang];
  const isAuthenticated = demoMode || Boolean(session);
  const effectiveUserId = demoMode ? "demo-me" : (session?.user.id ?? "");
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
      if (!rafId) {
        rafId = window.requestAnimationFrame(applyPos);
      }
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
      startViewTransitionSafe(() => {
        setRoute(next);
      });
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
    startViewTransitionSafe(() => {
      setRoute(next);
    });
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

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, nextSession) => {
        if (!mounted) return;
        setSession(nextSession);
        if (!nextSession) {
          setProfile(null);
          setRows([]);
          setLeaderboard([]);
          setSyncToken(null);
        }
      }
    );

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
          ? client
              .from("profiles")
              .select("*")
              .eq("id", userId)
              .maybeSingle()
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
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "daily_usage",
        },
        () => {
          fetchUsage(false);
        }
      )
      .subscribe((status) => {
        if (!mounted) return;
        setRealtimeLive(status === "SUBSCRIBED");
      });

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        fetchUsage(false);
      }
    }, 15_000);

    function handleVisibilityChange() {
      if (document.visibilityState === "visible") {
        fetchUsage(false);
      }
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
        if (lbErr) setError(!navigator.onLine || /failed to fetch|network|load failed/i.test(lbErr.message) ? translations[langRef.current].leaderboardOffline : lbErr.message);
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
    [rows]
  );
  const activeTool = dashTool && toolsInRows.includes(dashTool) ? dashTool : null;
  // The flame counts any tool, so it ignores the tool filter of the chart.
  const streakSeries = useMemo(() => toSeries(rows, 30, todayZurich), [rows, todayZurich]);
  const rangeRows = useMemo(() => rowsInRange(rows, range, todayZurich), [rows, range, todayZurich]);
  const series = useMemo(
    () =>
      toSeries(
        activeTool ? rangeRows.filter((r) => r.tool === activeTool) : rangeRows,
        rangeDays(range, rows, todayZurich),
        todayZurich
      ),
    [rows, rangeRows, range, todayZurich, activeTool]
  );

  const granOptions: Granularity[] = range === "all" ? ["day", "week", "month"] : range === "30d" ? ["day", "week"] : [];
  const unit: Granularity = granOptions.includes(gran) ? gran : "day";
  const chartSeries = useMemo(() => bucketSeries(series, unit), [series, unit]);
  const granNames: Record<Granularity, string> = { day: t.granDay, week: t.granWeek, month: t.granMonth };

  const totalTokens = useMemo(
    () => series.reduce((sum, p) => sum + p.tokens, 0),
    [series]
  );
  const coachRows = useMemo(() => rowsInRange(rows, "30d", todayZurich), [rows, todayZurich]);
  const coachSummary = useMemo(() => coachOf(coachRows), [coachRows]);
  const shownRows = useMemo(
    () => (activeTool ? rangeRows.filter((r) => r.tool === activeTool) : rangeRows),
    [rangeRows, activeTool]
  );
  const cost = useMemo(() => costOf(shownRows), [shownRows]);
  const yearSeries = useMemo(() => toSeries(shownRows, 371, todayZurich), [shownRows, todayZurich]);
  const yearTools = useMemo(() => toBreakdown(rows.filter((r) => r.date > new Date(Date.parse(todayZurich) - 371 * 86_400_000).toISOString().slice(0, 10))).byTool, [rows, todayZurich]);
  const eco = useMemo(() => ecoOf(rangeRows), [rangeRows]);
  const newestDay = useMemo(() => rows.reduce<string | null>((m, r) => (m === null || r.date > m ? r.date : m), null), [rows]);
  const todayTokens = series[series.length - 1]?.tokens ?? 0;
  const activeDays = useMemo(
    () => series.filter((p) => p.tokens > 0).length,
    [series]
  );

  const animatedTotal = useAnimatedNumber(totalTokens, 540);
  const animatedToday = useAnimatedNumber(todayTokens, 440);
  const animatedActiveDays = useAnimatedNumber(activeDays, 360);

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

  /** Sends day rows in chunks of 1000 and refreshes the charts. Throws if the server cannot be reached. */
  async function sendRows(usage: UsageRow[]) {
    if (!supabase) return;
    for (let i = 0; i < usage.length; i += 1000) {
      setImportStatus(
        translations[langRef.current].uploadingProgress(Math.min(i + 1000, usage.length), usage.length)
      );
      const { error: rpcErr } = await supabase.rpc("upload_my_usage", { p_rows: usage.slice(i, i + 1000) });
      if (rpcErr) throw new Error(rpcErr.message);
    }
    const now = new Date();
    localStorage.setItem(LAST_UPLOAD_KEY, now.toISOString());
    setLastUpload(now);
    setReloadKey((k) => k + 1);
  }

  /** Uploads, or queues the rows when there is no connection (they go out when the browser is back online). */
  async function uploadRows(usage: UsageRow[]): Promise<"sent" | "queued"> {
    const uid = session?.user.id;
    try {
      if (!navigator.onLine) throw new TypeError("offline");
      await sendRows(usage);
      return "sent";
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      if (!uid || !(!navigator.onLine || err instanceof TypeError || /failed to fetch|network|load failed/i.test(message))) throw err;
      const queue = mergeQueue(await loadQueue(uid), usage);
      await saveQueue(uid, queue);
      setQueued(queue.length);
      setImportStatus(translations[langRef.current].queuedOffline(queue.length));
      return "queued";
    }
  }

  // Back online: send what waited in the queue. A failed try leaves it queued.
  useEffect(() => {
    if (demoMode || !supabase || !session?.user) return;
    const uid = session.user.id;
    let busy = false;
    const flush = async () => {
      if (busy || !navigator.onLine) return;
      busy = true;
      try {
        const queue = await loadQueue(uid);
        setQueued(queue.length);
        if (queue.length === 0) return;
        await sendRows(queue);
        await clearQueue();
        setQueued(0);
        setImportStatus(translations[langRef.current].queueSent(queue.length));
      } catch {
        // stays queued
      } finally {
        busy = false;
      }
    };
    void flush();
    window.addEventListener("online", flush);
    return () => window.removeEventListener("online", flush);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [demoMode, session?.user?.id]);

  async function handleCsvPicked(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!supabase || !file) return;
    const msgs = translations[langRef.current];
    setError(null);
    setImporting(true);
    try {
      const { rows, skipped } = parseUsageCsv(await file.text());
      if (rows.length === 0) {
        setImportStatus(null);
        setError(msgs.csvImportInvalid);
        return;
      }
      if ((await uploadRows(rows)) === "sent") setImportStatus(msgs.csvImportDone(rows.length, skipped));
    } catch (err) {
      setImportStatus(null);
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setImporting(false);
    }
  }

  function handleFolderPicked(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    return importFiles(files);
  }

  // Remembered folders (Chrome, Edge, Opera): pick once, refresh with one click later.
  const [savedDirs, setSavedDirs] = useState<Dir[]>([]);
  useEffect(() => {
    if (canRememberFolders) loadFolders().then(setSavedDirs).catch(() => {});
  }, []);

  async function handlePickRemembered() {
    try {
      const dir = await pickFolder();
      setSavedDirs(await rememberFolder(dir));
      await importFiles(await filesOf(dir));
    } catch (err) {
      if ((err as Error).name !== "AbortError") setError(err instanceof Error ? err.message : String(err));
    }
  }

  async function handleRefreshSaved() {
    setError(null);
    const files: File[] = [];
    const missing: string[] = [];
    // Ask for every folder first, while the click is still fresh.
    const ok: Dir[] = [];
    for (const dir of savedDirs) {
      try {
        (await ensureRead(dir)) ? ok.push(dir) : missing.push(dir.name);
      } catch {
        missing.push(dir.name);
      }
    }
    for (const dir of ok) {
      try {
        files.push(...(await filesOf(dir)));
      } catch {
        missing.push(dir.name);
      }
    }
    if (missing.length > 0) setError(translations[langRef.current].folderAccessMissing(missing.join(", ")));
    if (files.length > 0) await importFiles(files);
  }

  async function handleForgetFolders() {
    await forgetFolders();
    setSavedDirs([]);
  }

  async function importFiles(files: File[]) {
    if (!supabase || files.length === 0) return;
    const msgs = translations[langRef.current];
    setError(null);
    setImporting(true);
    try {
      const logCount = files.filter((f) => f.name.endsWith(".jsonl")).length;
      if (logCount === 0) {
        setImportStatus(null);
        setError(msgs.noJsonlFound);
        return;
      }
      setImportStatus(msgs.readingFilesCount(logCount));
      const usage = await parseFiles(
        files,
        (done, total) => setImportStatus(translations[langRef.current].readingFileProgress(done, total)),
        (reading) => {
          writeLimits(reading);
          setLimits(reading);
        }
      );
      if (usage.length === 0) {
        setImportStatus(translations[langRef.current].noUsageFoundInLogs);
        return;
      }
      if ((await uploadRows(usage)) === "sent") setImportStatus(translations[langRef.current].uploadDone(usage.length));
    } catch (err) {
      setImportStatus(null);
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setImporting(false);
    }
  }

  // Hourly counters of one day. They live in their own table, so they are loaded on demand.
  const loadHours = useCallback(
    async (date: string): Promise<HourRow[]> => {
      if (demoMode) {
        return rowsRef.current
          .filter((r) => r.date === date)
          .flatMap((r) =>
            buildDemoHours(`${date}${r.model}`, r.input_tokens + r.output_tokens).map((tokens, hour) => ({ hour, tokens, tool: r.tool, model: r.model })),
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
  const [exporting, setExporting] = useState(false);
  const [exportFailed, setExportFailed] = useState(false);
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
        downloadText(`lord-of-the-tokens-${day}.json`, "application/json", exportJson({ username: profile?.username ?? null, visibility: profile?.visibility ?? null }, daily, hourly));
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
      setProfile((prev) => ({
        username: prev?.username ?? null,
        avatar_url: prev?.avatar_url ?? null,
        visibility: nextVis,
        subscriptions: prev?.subscriptions,
      }));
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
    setProfile((prev) => ({
      username: prev?.username ?? null,
      avatar_url: prev?.avatar_url ?? null,
      visibility: nextVis,
      subscriptions: prev?.subscriptions,
    }));
    setLeaderboardTick((n) => n + 1);
  }

  async function handleChangeSubscriptions(nextSubs: SubscriptionId[]) {
    const clean = normalizeSubscriptions(nextSubs);
    if (demoMode) {
      setProfile((prev) => ({
        username: prev?.username ?? null,
        avatar_url: prev?.avatar_url ?? null,
        visibility: prev?.visibility ?? "public",
        subscriptions: clean,
      }));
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
    setProfile((prev) => ({
      username: prev?.username ?? null,
      avatar_url: prev?.avatar_url ?? null,
      visibility: prev?.visibility ?? "public",
      subscriptions: clean,
    }));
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
    if (typeof data === "string") {
      setSyncToken(data);
    }
  }

  const setupScriptUrl = new URL(
    "setup.js",
    window.location.origin + import.meta.env.BASE_URL
  ).toString();

  const loginCommand = syncToken
    ? buildLoginCommand(os, setupScriptUrl, supabaseUrl || "https://example.supabase.co", supabaseAnonKey || "anon-key", syncToken)
    : "";

  // First visit with an empty dashboard: open the guide once. Closing or skipping it remembers that.
  const TUTORIAL_KEY = "lott_tutorial_seen";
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

  const activePct = Math.round((activeDays / Math.max(1, series.length)) * 100);
  const rangeNames: Record<Range, string> = { today: t.timeframeToday, "7d": t.timeframe7d, "30d": t.timeframe30d, all: t.timeframeAll };
  function changeRange(next: Range) {
    setRange(next);
    localStorage.setItem("lott_range", next);
  }

  return (
    <>
      <div className="bg-grid" aria-hidden="true" />
      <div className="bg-grid-glow" ref={gridGlowRef} aria-hidden="true" />

      <div className="shell">
        <header className="topbar">
          <a
            href="#/"
            className="brand"
            onClick={(e) => {
              e.preventDefault();
              navigate("overview");
              // Shortcut next to the visible button: five quick clicks on the logo.
              const now = Date.now();
              brandClicks.current = [...brandClicks.current.filter((x) => now - x < 2500), now];
              if (brandClicks.current.length >= 5) {
                brandClicks.current = [];
                setEcoOpen(true);
              }
            }}
          >
            <span className="brand-mark">
              <RingEmblem />
            </span>
            <span className="brand-name">Lord of the Tokens</span>
          </a>

          {isAuthenticated && (
            <nav className="topnav" aria-label={t.navAriaLabel}>
              <a
                href="#/"
                className={`nav-link ${route === "overview" ? "nav-link-active" : ""}`}
                onClick={(e) => {
                  e.preventDefault();
                  navigate("overview");
                }}
              >
                {t.navOverview}
              </a>
              <a
                href="#/leaderboard"
                data-tour="nav-leaderboard"
                className={`nav-link ${route === "leaderboard" ? "nav-link-active" : ""}`}
                onClick={(e) => {
                  e.preventDefault();
                  navigate("leaderboard");
                }}
              >
                {t.navLeaderboard}
              </a>
            </nav>
          )}

          <div className="topbar-right">
            <button
              type="button"
              className="theme-toggle"
              aria-label={theme === "light" ? t.themeToDarkLabel : t.themeToLightLabel}
              title={theme === "light" ? t.themeToDarkLabel : t.themeToLightLabel}
              onClick={() => setTheme((prev) => (prev === "light" ? "dark" : "light"))}
            >
              {theme === "light" ? <MoonIcon /> : <SunIcon />}
            </button>

            <div className="segmented lang-toggle" role="group" aria-label={t.langAriaLabel}>
              <button
                className={`seg-btn ${lang === "de" ? "seg-btn-active" : ""}`}
                onClick={() => setLang("de")}
                aria-pressed={lang === "de"}
              >
                DE
              </button>
              <button
                className={`seg-btn ${lang === "en" ? "seg-btn-active" : ""}`}
                onClick={() => setLang("en")}
                aria-pressed={lang === "en"}
              >
                EN
              </button>
            </div>

            {isAuthenticated && (
              <button type="button" className="btn btn-secondary btn-xs" onClick={() => setTutorialOpen(true)}>
                {t.tutorial.open}
              </button>
            )}

            {isAuthenticated && (
              <div className="user-pill">
                <button
                  type="button"
                  className="user-pill-btn"
                  data-tour="account"
                  aria-label={t.settingsOpen}
                  title={t.settingsOpen}
                  onClick={() => setSettingsOpen(true)}
                >
                  {avatarUrl ? (
                    <img className="avatar" src={avatarUrl} alt="" />
                  ) : (
                    <span className="avatar avatar-fallback" aria-hidden="true">
                      {displayName[0].toUpperCase()}
                    </span>
                  )}
                  <span className="username">{displayName}</span>
                  <LordMarks lords={myTitles} lang={lang} />
                </button>
                <button className="btn-logout" onClick={handleLogout}>
                  {t.signOut}
                </button>
              </div>
            )}
          </div>
        </header>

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
            <Landing lang={lang} onLogin={handleGitHubLogin} local={<LocalView lang={lang} theme={theme} onLogin={handleGitHubLogin} />} />
          )}

          {(demoMode || isSupabaseConfigured) &&
            authReady &&
            isAuthenticated &&
            route === "overview" && (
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

                <section className="card telemetry-hero">
                  <div className="telemetry-primary">
                    <div className="telemetry-head">
                      <span className="telemetry-label">{t.kpiRange(rangeNames[range])}</span>
                      <div className="live-status">
                        <span
                          className={`live-dot ${realtimeLive ? "live-dot-on" : ""}`}
                          aria-hidden="true"
                        />
                        <span>{staleAt ? t.staleLabel(formatAgo(new Date(staleAt), lang)) : realtimeLive ? t.liveLabel : t.autoRefreshLabel}</span>
                        {lastSynced && !staleAt && (
                          <span className="live-time">
                            · {t.checkedLabel} {lastSynced.toLocaleTimeString(numberLocale(lang))}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="telemetry-figure-row">
                      <span className="telemetry-hero-value">
                        {formatExactTokens(animatedTotal, lang)}
                      </span>
                      <span className="telemetry-unit">{t.tokensUnit}</span>
                    </div>
                    {!demoMode && (
                      <p className="telemetry-fresh muted">
                        {lastUpload && `${t.freshLastUpload(formatAgo(lastUpload, lang))} `}
                        {newestDay && `${t.freshNewestDay(formatLongDate(newestDay, lang))} `}
                        {t.freshHint}
                      </p>
                    )}
                    {queued > 0 && <p className="telemetry-fresh">{t.queuedNote(queued)}</p>}
                  </div>

                  <div className="telemetry-side">
                    <div className="telemetry-cell">
                      <span className="telemetry-label">{t.kpiToday}</span>
                      <span
                        className={`telemetry-sub-value ${todayTokens > 0 ? "telemetry-sub-value-live" : ""}`}
                      >
                        {formatExactTokens(animatedToday, lang)}
                      </span>
                    </div>
                    <div className="telemetry-cell">
                      <div className="telemetry-cell-head">
                        <span className="telemetry-label">{t.kpiActiveDays}</span>
                        <span className="telemetry-active-val">
                          {animatedActiveDays}
                          <span className="telemetry-active-denom"> / {series.length}</span>
                        </span>
                      </div>
                      <div className="telemetry-progress" aria-hidden="true">
                        <div
                          className="telemetry-progress-fill"
                          style={{ width: `${activePct}%` }}
                        />
                      </div>
                    </div>
                    {cost.pricedTokens > 0 && (
                      <button type="button" className="telemetry-cell telemetry-cell-btn" title={t.cost.kpiHint} onClick={() => setCostOpen(true)}>
                        <span className="telemetry-label">{t.kpiValue}</span>
                        <span className="telemetry-sub-value telemetry-sub-gold">≈ {formatUsd(cost.usd, numberLocale(lang))}</span>
                      </button>
                    )}
                    {eco.lines.length > 0 && (
                      <button type="button" className="telemetry-cell telemetry-cell-btn" title={t.eco.kpiHint} onClick={() => setEcoOpen(true)}>
                        <span className="telemetry-label">{t.kpiFootprint}</span>
                        <span className="telemetry-sub-value telemetry-sub-gold telemetry-sub-small">
                          {ecoFigures(eco, lang).energy} · {ecoFigures(eco, lang).water} · {ecoFigures(eco, lang).co2}
                        </span>
                      </button>
                    )}
                  </div>
                </section>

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
                      <button
                        type="button"
                        className="btn btn-secondary btn-xs"
                        onClick={() => setSyncExpanded(true)}
                      >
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

                {!loadingData && rows.length > 0 && (
                  <UsageBreakdown rows={rangeRows} lang={lang} />
                )}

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
                  savedFolders={savedDirs.map((d) => d.name)}
                  onPickRemembered={handlePickRemembered}
                  onRefreshSaved={handleRefreshSaved}
                  onForgetFolders={handleForgetFolders}
                />
              </>
            )}

          {(demoMode || isSupabaseConfigured) &&
            authReady &&
            isAuthenticated &&
            route === "leaderboard" && (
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
        <footer className="footer">
          <span>{t.footerPrivacyNote}</span>
          <nav className="footer-links" aria-label={t.privacyNavAriaLabel}>
            <a href="#/privacy">{t.privacyLink}</a>
            {imprintReady() && <a href="#/imprint">{t.imprint.link}</a>}
            <a
              href="https://eur-lex.europa.eu/eli/reg/2016/679/oj"
              target="_blank"
              rel="noreferrer"
            >
              {t.gdprLabel}
            </a>
            <a
              href="https://www.fedlex.admin.ch/eli/cc/2022/491/de"
              target="_blank"
              rel="noreferrer"
            >
              {t.fadpLabel}
            </a>
          </nav>
        </footer>
      </div>
    </>
  );
}
