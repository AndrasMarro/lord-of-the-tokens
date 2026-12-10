import { useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import type { Session } from "@supabase/supabase-js";
import { toSeries, type DailyRow } from "./series";
import {
  isSupabaseConfigured,
  supabase,
  supabaseAnonKey,
  supabaseUrl,
} from "./supabase";
import { parseFiles } from "./parseLogs";
import {
  detectInitialLang,
  numberLocale,
  persistLang,
  translations,
  type Lang,
} from "./i18n";
import { formatExactTokens, UsageBarChart } from "./components/UsageChart";
import { SyncPanel } from "./components/SyncPanel";
import {
  LeaderboardPage,
  type LeaderboardEntry,
  type TimeframeDays,
} from "./components/LeaderboardPage";
import "./App.css";

type Profile = {
  username: string | null;
  avatar_url: string | null;
  visibility?: "private" | "group" | "public";
};

type Route = "overview" | "leaderboard";

function readHashRoute(): Route {
  return window.location.hash.startsWith("#/leaderboard")
    ? "leaderboard"
    : "overview";
}

export default function App() {
  const [lang, setLang] = useState<Lang>(() => detectInitialLang());
  const langRef = useRef<Lang>(lang);
  langRef.current = lang;

  const [route, setRoute] = useState<Route>(() => readHashRoute());
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(!isSupabaseConfigured);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [rows, setRows] = useState<DailyRow[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [syncToken, setSyncToken] = useState<string | null>(null);
  const [creatingToken, setCreatingToken] = useState(false);
  const [copied, setCopied] = useState(false);
  const [lastSynced, setLastSynced] = useState<Date | null>(null);
  const [realtimeLive, setRealtimeLive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [leaderboardDays, setLeaderboardDays] = useState<TimeframeDays>(30);
  const leaderboardDaysRef = useRef<TimeframeDays>(30);
  leaderboardDaysRef.current = leaderboardDays;
  const [savingVisibility, setSavingVisibility] = useState(false);

  const t = translations[lang];

  useEffect(() => {
    persistLang(lang);
  }, [lang]);

  useEffect(() => {
    function handleHashChange() {
      setRoute(readHashRoute());
    }
    window.addEventListener("hashchange", handleHashChange);
    return () => window.removeEventListener("hashchange", handleHashChange);
  }, []);

  function navigate(next: Route) {
    const targetHash = next === "leaderboard" ? "#/leaderboard" : "#/";
    if (window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    }
    setRoute(next);
  }

  useEffect(() => {
    if (!supabase) return;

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
  }, []);

  useEffect(() => {
    if (!supabase || !session?.user) return;
    const client = supabase;
    const userId = session.user.id;
    let mounted = true;

    async function fetchUsage(initial = false) {
      if (initial) {
        setLoadingData(true);
        setError(null);
      }

      const [profileRes, usageRes, lbRes] = await Promise.all([
        initial
          ? client
              .from("profiles")
              .select("username, avatar_url, visibility")
              .eq("id", userId)
              .maybeSingle()
          : Promise.resolve({ data: null, error: null }),
        client
          .from("daily_usage")
          .select("date, model, input_tokens, output_tokens, cache_tokens")
          .order("date", { ascending: true }),
        client.rpc("get_leaderboard", { p_days: leaderboardDaysRef.current }),
      ]);

      if (!mounted) return;

      if (profileRes.error) {
        setError(profileRes.error.message);
      } else if (profileRes.data) {
        setProfile(profileRes.data as Profile);
      }

      if (usageRes.error) {
        if (initial) setError(usageRes.error.message);
      } else {
        setRows((usageRes.data as DailyRow[] | null) ?? []);
        setLastSynced(new Date());
      }

      if (!lbRes.error && Array.isArray(lbRes.data)) {
        setLeaderboard(lbRes.data as LeaderboardEntry[]);
      }

      if (initial && mounted) setLoadingData(false);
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
  }, [session?.user?.id, reloadKey]);

  useEffect(() => {
    if (!supabase || !session?.user) return;
    let mounted = true;
    supabase
      .rpc("get_leaderboard", { p_days: leaderboardDays })
      .then(({ data, error: lbErr }) => {
        if (!mounted || lbErr || !Array.isArray(data)) return;
        setLeaderboard(data as LeaderboardEntry[]);
      });
    return () => {
      mounted = false;
    };
  }, [session?.user?.id, leaderboardDays]);

  const todayUtc = new Date().toISOString().slice(0, 10);
  const series = useMemo(
    () => toSeries(rows, 30, todayUtc),
    [rows, todayUtc]
  );

  const totalTokens = useMemo(
    () => series.reduce((sum, p) => sum + p.tokens, 0),
    [series]
  );
  const todayTokens = series[series.length - 1]?.tokens ?? 0;
  const activeDays = useMemo(
    () => series.filter((p) => p.tokens > 0).length,
    [series]
  );

  async function handleGitHubLogin() {
    if (!supabase) return;
    setError(null);
    const { error: loginErr } = await supabase.auth.signInWithOAuth({
      provider: "github",
      options: { redirectTo: window.location.origin + import.meta.env.BASE_URL },
    });
    if (loginErr) setError(loginErr.message);
  }

  async function handleFolderPicked(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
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
      const usage = await parseFiles(files, (done, total) =>
        setImportStatus(translations[langRef.current].readingFileProgress(done, total))
      );
      if (usage.length === 0) {
        setImportStatus(translations[langRef.current].noUsageFoundInLogs);
        return;
      }
      for (let i = 0; i < usage.length; i += 1000) {
        setImportStatus(
          translations[langRef.current].uploadingProgress(
            Math.min(i + 1000, usage.length),
            usage.length
          )
        );
        const { error: rpcErr } = await supabase.rpc("upload_my_usage", {
          p_rows: usage.slice(i, i + 1000),
        });
        if (rpcErr) throw new Error(rpcErr.message);
      }
      setImportStatus(translations[langRef.current].uploadDone(usage.length));
      setReloadKey((k) => k + 1);
    } catch (err) {
      setImportStatus(null);
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setImporting(false);
    }
  }

  async function handleLogout() {
    if (!supabase) return;
    setError(null);
    await supabase.auth.signOut();
  }

  async function handleToggleVisibility() {
    if (!supabase || !session?.user) return;
    const nextVis = profile?.visibility === "private" ? "public" : "private";
    setSavingVisibility(true);
    setError(null);
    const { error: updErr } = await supabase
      .from("profiles")
      .update({ visibility: nextVis })
      .eq("id", session.user.id);
    setSavingVisibility(false);
    if (updErr) {
      setError(updErr.message);
      return;
    }
    setProfile((prev) => ({
      username: prev?.username ?? null,
      avatar_url: prev?.avatar_url ?? null,
      visibility: nextVis,
    }));
    setReloadKey((k) => k + 1);
  }

  async function handleCreateToken() {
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
    ? `curl -fsSL ${setupScriptUrl} | node - --url ${supabaseUrl} --key ${supabaseAnonKey} --token ${syncToken}`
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

  const displayName =
    profile?.username ||
    (session?.user.user_metadata?.user_name as string | undefined) ||
    "GitHub";
  const avatarUrl =
    profile?.avatar_url ||
    (session?.user.user_metadata?.avatar_url as string | undefined) ||
    "";

  return (
    <div className="shell">
      <header className="topbar">
        <a
          href="#/"
          className="brand"
          onClick={(e) => {
            e.preventDefault();
            navigate("overview");
          }}
        >
          <span className="brand-mark" aria-hidden="true">
            ◈
          </span>
          <span className="brand-name">Lord of the Tokens</span>
        </a>

        {session && (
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

          {session && (
            <div className="user-pill">
              {avatarUrl && (
                <img className="avatar" src={avatarUrl} alt={displayName} />
              )}
              <span className="username">{displayName}</span>
              <button className="btn-logout" onClick={handleLogout}>
                {t.signOut}
              </button>
            </div>
          )}
        </div>
      </header>

      <main className="main">
        {!isSupabaseConfigured && (
          <section className="card">
            <h2>{t.missingConfigTitle}</h2>
            <p className="muted">
              {t.missingConfigPrefix} <code>web/.env.local</code>{" "}
              {t.missingConfigAnd} <code>VITE_SUPABASE_URL</code> &amp;{" "}
              <code>VITE_SUPABASE_ANON_KEY</code> {t.missingConfigSuffix}
            </p>
          </section>
        )}

        {error && (
          <div className="alert alert-error" role="alert">
            {error}
          </div>
        )}

        {isSupabaseConfigured && !authReady && (
          <section className="card">
            <p className="muted">{t.loadingSession}</p>
          </section>
        )}

        {isSupabaseConfigured && authReady && !session && (
          <section className="card hero">
            <div className="hero-pills">
              <span className="hero-pill">Claude Code</span>
              <span className="hero-pill">Antigravity</span>
              <span className="hero-pill">Codex</span>
            </div>
            <h1>{t.heroTitle}</h1>
            <p className="muted hero-copy">{t.heroCopy}</p>
            <button className="btn btn-primary btn-lg" onClick={handleGitHubLogin}>
              {t.signInWithGitHub}
            </button>
          </section>
        )}

        {isSupabaseConfigured &&
          authReady &&
          session &&
          route === "overview" && (
            <>
              <section className="kpi-grid">
                <div className="card kpi-card">
                  <span className="kpi-label">{t.kpi30Days}</span>
                  <span className="kpi-value">
                    {formatExactTokens(totalTokens, lang)}
                  </span>
                </div>
                <div className="card kpi-card">
                  <span className="kpi-label">{t.kpiTodayUtc}</span>
                  <span className="kpi-value">
                    {formatExactTokens(todayTokens, lang)}
                  </span>
                </div>
                <div className="card kpi-card">
                  <span className="kpi-label">{t.kpiActiveDays}</span>
                  <span className="kpi-value">{activeDays} / 30</span>
                </div>
              </section>

              <section className="card chart-card">
                <div className="chart-topbar">
                  <div className="live-status">
                    <span
                      className={`live-dot ${realtimeLive ? "live-dot-on" : ""}`}
                      aria-hidden="true"
                    />
                    <span>{realtimeLive ? t.liveLabel : t.autoRefreshLabel}</span>
                    {lastSynced && (
                      <span className="live-time">
                        · {lastSynced.toLocaleTimeString(numberLocale(lang))}
                      </span>
                    )}
                  </div>
                </div>

                {loadingData ? (
                  <p className="muted">{t.loadingUsage}</p>
                ) : rows.length === 0 ? (
                  <div className="empty-state">
                    <p>
                      {t.emptyUsageBefore}{" "}
                      <strong>{t.emptyUsageStrong}</strong>{" "}
                      {t.emptyUsageAfter}
                    </p>
                  </div>
                ) : (
                  <UsageBarChart series={series} lang={lang} />
                )}
              </section>

              <SyncPanel
                lang={lang}
                syncToken={syncToken}
                creatingToken={creatingToken}
                loginCommand={loginCommand}
                copied={copied}
                importing={importing}
                importStatus={importStatus}
                onCreateToken={handleCreateToken}
                onCopyCommand={handleCopyCommand}
                onFolderPicked={handleFolderPicked}
              />
            </>
          )}

        {isSupabaseConfigured &&
          authReady &&
          session &&
          route === "leaderboard" && (
            <LeaderboardPage
              lang={lang}
              entries={leaderboard}
              currentUserId={session.user.id}
              days={leaderboardDays}
              onChangeDays={setLeaderboardDays}
              visibility={profile?.visibility}
              savingVisibility={savingVisibility}
              onToggleVisibility={handleToggleVisibility}
              realtimeLive={realtimeLive}
              lastSynced={lastSynced}
            />
          )}
      </main>

      <footer className="footer">
        <span>{t.footerPrivacyNote}</span>
        <nav className="footer-links" aria-label={t.privacyNavAriaLabel}>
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
  );
}
