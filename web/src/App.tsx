import { useEffect, useMemo, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { toSeries, type DailyRow, type SeriesPoint } from "./series";
import {
  isSupabaseConfigured,
  supabase,
  supabaseAnonKey,
  supabaseUrl,
} from "./supabase";
import { parseFiles } from "./parseLogs";
import "./App.css";

type Profile = {
  username: string | null;
  avatar_url: string | null;
};

function formatCompactTokens(value: number): string {
  if (value >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  }
  if (value >= 1_000) {
    return `${(value / 1_000).toFixed(1).replace(/\.0$/, "")}k`;
  }
  return String(value);
}

function formatExactTokens(value: number): string {
  return value.toLocaleString("de-DE");
}

function UsageBarChart({ series }: { series: SeriesPoint[] }) {
  const [hovered, setHovered] = useState<SeriesPoint | null>(null);

  const width = 760;
  const height = 260;
  const pad = { top: 18, right: 16, bottom: 34, left: 52 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const maxTokens = Math.max(1, ...series.map((p) => p.tokens));
  const stepX = plotW / Math.max(1, series.length);
  const barW = Math.max(6, stepX - 6);
  const yTicks = [0, 0.25, 0.5, 0.75, 1];

  const firstDate = series[0]?.date ?? "";
  const midDate = series[Math.floor(series.length / 2)]?.date ?? "";
  const lastDate = series[series.length - 1]?.date ?? "";

  return (
    <div className="chart-wrap">
      <div className="chart-header">
        <span className="chart-title">Letzte 30 Tage (UTC)</span>
        <span className="chart-hover">
          {hovered
            ? `${hovered.date}: ${formatExactTokens(hovered.tokens)} Tokens`
            : "Balken für Details berühren"}
        </span>
      </div>
      <svg
        className="chart-svg"
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label="Tägliche Token-Nutzung der letzten 30 Tage"
      >
        {yTicks.map((ratio) => {
          const y = pad.top + plotH * (1 - ratio);
          const labelVal = Math.round(maxTokens * ratio);
          return (
            <g key={ratio}>
              <line
                x1={pad.left}
                x2={width - pad.right}
                y1={y}
                y2={y}
                className="chart-grid"
              />
              <text
                x={pad.left - 8}
                y={y + 4}
                textAnchor="end"
                className="chart-axis-label"
              >
                {formatCompactTokens(labelVal)}
              </text>
            </g>
          );
        })}

        {series.map((point, index) => {
          const barH =
            point.tokens > 0
              ? Math.max(3, (point.tokens / maxTokens) * plotH)
              : 0;
          const x = pad.left + index * stepX + (stepX - barW) / 2;
          const y = pad.top + plotH - barH;
          const isActive = hovered?.date === point.date;

          return (
            <g
              key={point.date}
              onMouseEnter={() => setHovered(point)}
              onMouseLeave={() => setHovered(null)}
            >
              <rect
                x={pad.left + index * stepX}
                y={pad.top}
                width={stepX}
                height={plotH}
                fill="transparent"
              />
              <rect
                x={x}
                y={point.tokens > 0 ? y : pad.top + plotH - 1}
                width={barW}
                height={point.tokens > 0 ? barH : 1}
                rx={3}
                className={
                  point.tokens === 0
                    ? "chart-bar chart-bar-empty"
                    : isActive
                      ? "chart-bar chart-bar-active"
                      : "chart-bar"
                }
              >
                <title>{`${point.date}: ${formatExactTokens(point.tokens)} Tokens`}</title>
              </rect>
            </g>
          );
        })}

        <text
          x={pad.left}
          y={height - 8}
          textAnchor="start"
          className="chart-axis-label"
        >
          {firstDate.slice(5)}
        </text>
        <text
          x={pad.left + plotW / 2}
          y={height - 8}
          textAnchor="middle"
          className="chart-axis-label"
        >
          {midDate.slice(5)}
        </text>
        <text
          x={width - pad.right}
          y={height - 8}
          textAnchor="end"
          className="chart-axis-label"
        >
          {lastDate.slice(5)}
        </text>
      </svg>
    </div>
  );
}

export default function App() {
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

      const [profileRes, usageRes] = await Promise.all([
        initial
          ? client
              .from("profiles")
              .select("username, avatar_url")
              .eq("id", userId)
              .maybeSingle()
          : Promise.resolve({ data: null, error: null }),
        client
          .from("daily_usage")
          .select("date, model, input_tokens, output_tokens, cache_tokens")
          .order("date", { ascending: true }),
      ]);

      if (!mounted) return;

      if (profileRes.error) {
        setError(profileRes.error.message);
      } else if (profileRes.data) {
        setProfile(profileRes.data);
      }

      if (usageRes.error) {
        if (initial) setError(usageRes.error.message);
      } else {
        setRows((usageRes.data as DailyRow[] | null) ?? []);
        setLastSynced(new Date());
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
          filter: `user_id=eq.${userId}`,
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

  const todayUtc = new Date().toISOString().slice(0, 10);
  const series = useMemo(
    () => toSeries(rows, 30, todayUtc),
    [rows, todayUtc]
  );

  const totalTokens = useMemo(
    () => series.reduce((sum, p) => sum + p.tokens, 0),
    [series]
  );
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

  async function handleFolderPicked(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (!supabase || files.length === 0) return;
    setError(null);
    setImporting(true);
    try {
      const logCount = files.filter((f) => f.name.endsWith(".jsonl")).length;
      if (logCount === 0) {
        setImportStatus(null);
        setError(
          "In diesem Ordner liegen keine Log-Dateien (.jsonl). Wähle den Ordner „projects“ in „.claude“."
        );
        return;
      }
      setImportStatus(`Lese ${logCount} Dateien …`);
      const usage = await parseFiles(files, (done, total) =>
        setImportStatus(`Lese Datei ${done} von ${total} …`)
      );
      if (usage.length === 0) {
        setImportStatus("Keine Nutzungsdaten in den Logs gefunden.");
        return;
      }
      for (let i = 0; i < usage.length; i += 1000) {
        setImportStatus(`Lade hoch … ${Math.min(i + 1000, usage.length)} / ${usage.length}`);
        const { error: rpcErr } = await supabase.rpc("upload_my_usage", {
          p_rows: usage.slice(i, i + 1000),
        });
        if (rpcErr) throw new Error(rpcErr.message);
      }
      setImportStatus(`Fertig: ${usage.length} Tageswerte hochgeladen.`);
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
    "GitHub-Nutzer";
  const avatarUrl =
    profile?.avatar_url ||
    (session?.user.user_metadata?.avatar_url as string | undefined) ||
    "";

  return (
    <div className="page">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            ◈
          </span>
          <div>
            <h1>Lord of the Tokens</h1>
            <p className="subtitle">Deine Claude-Code-Nutzung pro UTC-Tag</p>
          </div>
        </div>

        {session && (
          <div className="user-pill">
            {avatarUrl && (
              <img className="avatar" src={avatarUrl} alt={displayName} />
            )}
            <span className="username">{displayName}</span>
            <button className="btn btn-ghost" onClick={handleLogout}>
              Abmelden
            </button>
          </div>
        )}
      </header>

      <main className="main">
        {!isSupabaseConfigured && (
          <section className="card">
            <h2>Supabase-Konfiguration fehlt</h2>
            <p>
              Lege <code>web/.env.local</code> mit{" "}
              <code>VITE_SUPABASE_URL</code> und{" "}
              <code>VITE_SUPABASE_ANON_KEY</code> an.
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
            <p className="muted">Sitzung wird geladen…</p>
          </section>
        )}

        {isSupabaseConfigured && authReady && !session && (
          <section className="card hero">
            <h2>Eigene Token-Nutzung sichtbar machen</h2>
            <p className="muted">
              Melde dich mit GitHub an, wähle deinen Claude-Ordner aus und
              sieh deine täglichen Token-Zahlen. Es werden keine Prompts oder
              Projektpfade hochgeladen, nur Tageszahlen.
            </p>
            <button className="btn btn-primary" onClick={handleGitHubLogin}>
              Mit GitHub anmelden
            </button>
          </section>
        )}

        {isSupabaseConfigured && authReady && session && (
          <>
            <section className="card">
              <div className="card-row">
                <div>
                  <h2>Nutzung hochladen</h2>
                  <p className="muted">
                    Wähle den Ordner <code>.claude/projects</code> in deinem
                    Home-Verzeichnis. Die Dateien werden nur in deinem Browser
                    gelesen. Hochgeladen werden ausschließlich Tageszahlen pro
                    Modell, keine Prompts, Antworten oder Pfade.
                  </p>
                  <p className="muted">
                    Tipp: Der Ordner ist versteckt. Linux: <kbd>Strg</kbd>+
                    <kbd>H</kbd> im Dialog, Mac: <kbd>Cmd</kbd>+<kbd>Shift</kbd>+
                    <kbd>.</kbd>, Windows: <code>%USERPROFILE%\.claude\projects</code>{" "}
                    in die Adresszeile einfügen.
                  </p>
                </div>
                <label
                  className={`btn btn-primary${importing ? " is-disabled" : ""}`}
                  style={{ cursor: importing ? "wait" : "pointer" }}
                >
                  {importing ? "Bitte warten …" : "Ordner auswählen"}
                  <input
                    type="file"
                    multiple
                    disabled={importing}
                    onChange={handleFolderPicked}
                    style={{ display: "none" }}
                    {...({ webkitdirectory: "", directory: "" } as Record<string, string>)}
                  />
                </label>
              </div>
              {importStatus && (
                <p className="muted" role="status">
                  {importStatus}
                </p>
              )}
            </section>

            <details open className="card token-card">
              <summary>Auto-Sync per Terminal (empfohlen für Live-Updates)</summary>
              <div className="card-row">
                <div>
                  <h2>Auto-Sync einrichten</h2>
                  <p className="muted">
                    Ein Befehl im Terminal – keine Installation, kein Repo-Klon.
                    Synchronisiert Claude Code automatisch nach jeder Antwort.
                  </p>
                </div>
                <button
                  className="btn btn-primary"
                  onClick={handleCreateToken}
                  disabled={creatingToken}
                >
                  {creatingToken ? "Erzeuge…" : "Sync-Token erzeugen"}
                </button>
              </div>

              {syncToken && (
                <div className="token-reveal" role="status">
                  <p className="token-warning">
                    Dieses Token wird nur <strong>einmalig</strong> angezeigt.
                    Füge diesen einen Befehl ins Terminal ein (richtet Auto-Sync
                    ein und lädt direkt hoch):
                  </p>
                  <pre className="code-block">{loginCommand}</pre>
                  <button
                    className="btn btn-secondary"
                    onClick={handleCopyCommand}
                  >
                    {copied ? "Kopiert ✓" : "Befehl kopieren"}
                  </button>
                </div>
              )}
            </details>

            <section className="card">
              <div className="stats-header">
                <div className="stats-grid">
                  <div className="stat">
                    <span className="stat-label">30 Tage gesamt</span>
                    <span className="stat-value">
                      {formatExactTokens(totalTokens)}
                    </span>
                  </div>
                  <div className="stat">
                    <span className="stat-label">Aktive Tage</span>
                    <span className="stat-value">{activeDays} / 30</span>
                  </div>
                </div>
                <div className="live-status">
                  <span
                    className={`live-dot ${realtimeLive ? "live-dot-on" : ""}`}
                    aria-hidden="true"
                  />
                  <span>{realtimeLive ? "Live" : "Auto-Refresh"}</span>
                  {lastSynced && (
                    <span className="live-time">
                      · {lastSynced.toLocaleTimeString("de-DE")}
                    </span>
                  )}
                </div>
              </div>

              {loadingData ? (
                <p className="muted">Lade Nutzungsdaten…</p>
              ) : rows.length === 0 ? (
                <div className="empty-state">
                  <p>
                    Noch keine Daten. Wähle oben deinen Ordner{" "}
                    <code>.claude/projects</code> aus oder richte Auto-Sync ein
                    – das Diagramm aktualisiert sich automatisch.
                  </p>
                </div>
              ) : (
                <UsageBarChart series={series} />
              )}
            </section>
          </>
        )}
      </main>

      <footer className="footer">
        <span>Nur aggregierte Tageszahlen, keine Prompts oder Pfade.</span>
        <nav className="footer-links" aria-label="Datenschutz">
          <a
            href="https://eur-lex.europa.eu/eli/reg/2016/679/oj"
            target="_blank"
            rel="noreferrer"
          >
            DSGVO (EU)
          </a>
          <a
            href="https://www.fedlex.admin.ch/eli/cc/2022/491/de"
            target="_blank"
            rel="noreferrer"
          >
            DSG (CH)
          </a>
        </nav>
      </footer>
    </div>
  );
}
