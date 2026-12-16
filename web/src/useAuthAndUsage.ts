import { useCallback, useEffect, useRef, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import type { ConnectionsStatus } from "./components/AccountSettings";
import type { Visibility } from "./components/LeaderboardPage";
import { buildDemoHours, mergeHourSpellings, type HourRow } from "./dayDetail";
import { buildDemoRows } from "./demoData";
import { dailyCsv, downloadText, exportJson, type HourlyRow } from "./exportData";
import { clearGitHubConnectionsCache, getGitHubConnections, GitHubRateLimitError } from "./githubGraph";
import { clearLimits } from "./limits";
import { clearOffline, loadOwn, saveOwn } from "./offlineCache";
import { todayZurichDate } from "./parseLogs";
import { mergeModelSpellings, rowsInRange, toSeries, type DailyRow } from "./series";
import { normalizeSubscriptions, type SubscriptionId } from "./subscriptions";
import { isSupabaseConfigured, supabase } from "./supabase";
import { fetchHourlyRows, fetchUsageRows } from "./usageApi";

export type Profile = {
  username: string | null;
  avatar_url: string | null;
  visibility?: Visibility;
  subscriptions?: string[];
};

const FALLBACK_POLL_MS = 60_000;
const VISIBILITY_THROTTLE_MS = 15_000;

type Options = {
  demoMode: boolean;
  loadAll: boolean;
  todayZurich: string;
  reloadKey: number;
  onError: (msg: string | null) => void;
  onLeaderboardTick: () => void;
  onClearLimits: () => void;
  onSignedOut: () => void;
  onAccountDeleted: () => void;
  deleteFailedText: string;
};

/**
 * Manages Supabase auth, user profile & visibility/subscriptions, user-scoped Realtime + fallback polling,
 * offline IndexedDB cache, hourly loaders, and local data export.
 */
export function useAuthAndUsage({
  demoMode,
  loadAll,
  todayZurich,
  reloadKey,
  onError,
  onLeaderboardTick,
  onClearLimits,
  onSignedOut,
  onAccountDeleted,
  deleteFailedText,
}: Options) {
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(demoMode || !isSupabaseConfigured);
  const [profile, setProfile] = useState<Profile | null>(() =>
    demoMode ? { username: "alex", avatar_url: null, visibility: "public" } : null,
  );
  const [rows, setRows] = useState<DailyRow[]>(() => (demoMode ? buildDemoRows() : []));
  const rowsRef = useRef(rows);
  rowsRef.current = rows;

  const [loadingData, setLoadingData] = useState(false);
  const [lastSynced, setLastSynced] = useState<Date | null>(() => (demoMode ? new Date() : null));
  const [realtimeLive, setRealtimeLive] = useState(demoMode);
  const realtimeLiveRef = useRef(realtimeLive);
  realtimeLiveRef.current = realtimeLive;

  const [staleAt, setStaleAt] = useState<number | null>(null);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [savingVisibility, setSavingVisibility] = useState(false);
  const [savingSubscriptions, setSavingSubscriptions] = useState(false);
  const [connections, setConnections] = useState<ConnectionsStatus>({ state: "idle", count: null });
  const [exporting, setExporting] = useState(false);
  const [exportFailed, setExportFailed] = useState(false);

  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;
  const onTickRef = useRef(onLeaderboardTick);
  onTickRef.current = onLeaderboardTick;
  const onSignedOutRef = useRef(onSignedOut);
  onSignedOutRef.current = onSignedOut;

  function patchProfile(patch: Partial<Profile>) {
    setProfile((prev) => ({
      username: prev?.username ?? null,
      avatar_url: prev?.avatar_url ?? null,
      visibility: prev?.visibility ?? "public",
      subscriptions: prev?.subscriptions,
      ...patch,
    }));
  }

  // Auth lifecycle
  useEffect(() => {
    if (demoMode || !supabase) return;
    let mounted = true;
    supabase.auth.getSession().then(({ data, error: sessionErr }) => {
      if (!mounted) return;
      if (sessionErr) onErrorRef.current(sessionErr.message);
      setSession(data.session ?? null);
      setAuthReady(true);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession);
      if (!nextSession) {
        setProfile(null);
        setRows([]);
        onSignedOutRef.current();
      }
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, [demoMode]);

  // Usage loading + user-scoped Realtime + smart fallback poll when Realtime is offline
  useEffect(() => {
    if (demoMode || !supabase || !session?.user) return;
    const client = supabase;
    const userId = session.user.id;
    let mounted = true;
    let hadCache = false;
    let lastProfile: unknown = null;
    let lastFetchAt = 0;

    async function fetchUsage(initial = false) {
      lastFetchAt = Date.now();
      if (initial) {
        setLoadingData(true);
        onErrorRef.current(null);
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
        onErrorRef.current(profileRes.error.message);
      } else if (profileRes.data) {
        setProfile(profileRes.data as Profile);
        lastProfile = profileRes.data;
      }

      if (usageRes.error) {
        if (initial && !hadCache) onErrorRef.current(usageRes.error.message);
      } else {
        const fresh = mergeModelSpellings((usageRes.data as DailyRow[] | null) ?? []);
        setRows(fresh);
        setLastSynced(new Date());
        setStaleAt(null);
        void saveOwn(userId, fresh, lastProfile);
      }

      if (initial) setLoadingData(false);
      else onTickRef.current();
    }

    void fetchUsage(true);

    const channel = client
      .channel(`daily_usage_live_${userId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "daily_usage", filter: `user_id=eq.${userId}` },
        () => {
          void fetchUsage(false);
        },
      )
      .subscribe((status) => {
        if (!mounted) return;
        setRealtimeLive(status === "SUBSCRIBED");
      });

    // Only poll as a fallback when Realtime is disconnected; Realtime pushes our own writes directly.
    const intervalId = window.setInterval(() => {
      if (document.visibilityState === "visible" && !realtimeLiveRef.current) {
        void fetchUsage(false);
      }
    }, FALLBACK_POLL_MS);

    function handleVisibilityChange() {
      if (document.visibilityState === "visible" && Date.now() - lastFetchAt >= VISIBILITY_THROTTLE_MS) {
        void fetchUsage(false);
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

  // "Connections only" GitHub contact sync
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
        onTickRef.current();
      })
      .catch((err) => {
        if (live) setConnections((c) => ({ ...c, state: err instanceof GitHubRateLimitError ? "rate" : "error" }));
      });
    return () => {
      live = false;
    };
  }, [demoMode, session?.user, connectionsActive, connectionsUser]);

  async function handleGitHubLogin() {
    if (!supabase) return;
    onError(null);
    const { error: loginErr } = await supabase.auth.signInWithOAuth({
      provider: "github",
      options: { redirectTo: window.location.origin + import.meta.env.BASE_URL },
    });
    if (loginErr) onError(loginErr.message);
  }

  async function handleLogout() {
    if (!supabase) return;
    onError(null);
    const { error: signOutErr } = await supabase.auth.signOut();
    if (signOutErr) onError(signOutErr.message);
    else {
      clearLimits();
      onClearLimits();
      await clearOffline();
    }
  }

  async function handleDeleteAccount() {
    if (!supabase || demoMode) return;
    onError(null);
    setDeletingAccount(true);
    const { error: delErr } = await supabase.rpc("delete_my_account");
    if (delErr) {
      setDeletingAccount(false);
      onError(deleteFailedText);
      return;
    }
    clearGitHubConnectionsCache();
    clearLimits();
    onClearLimits();
    await clearOffline();
    await supabase.auth.signOut({ scope: "local" });
    setDeletingAccount(false);
    onAccountDeleted();
  }

  async function handleChangeVisibility(nextVis: Visibility) {
    if (demoMode) {
      patchProfile({ visibility: nextVis });
      return;
    }
    if (!supabase || !session?.user) return;
    setSavingVisibility(true);
    onError(null);
    const { error: updErr } = await supabase
      .from("profiles")
      .update({ visibility: nextVis })
      .eq("id", session.user.id);
    if (updErr) {
      setSavingVisibility(false);
      onError(updErr.message);
      return;
    }
    if (nextVis !== "connections") {
      const { error: clearErr } = await supabase.rpc("set_my_connections", { p_github_ids: [] });
      if (clearErr) onError(clearErr.message);
      setConnections({ state: "idle", count: null });
    }
    setSavingVisibility(false);
    patchProfile({ visibility: nextVis });
    onLeaderboardTick();
  }

  async function handleChangeSubscriptions(nextSubs: SubscriptionId[]) {
    const clean = normalizeSubscriptions(nextSubs);
    if (demoMode) {
      patchProfile({ subscriptions: clean });
      return;
    }
    if (!supabase || !session?.user) return;
    setSavingSubscriptions(true);
    onError(null);
    const { error: updErr } = await supabase
      .from("profiles")
      .update({ subscriptions: clean })
      .eq("id", session.user.id);
    setSavingSubscriptions(false);
    if (updErr) {
      onError(updErr.message);
      return;
    }
    patchProfile({ subscriptions: clean });
    onLeaderboardTick();
  }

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

  return {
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
    exporting,
    exportFailed,
    handleGitHubLogin,
    handleLogout,
    handleDeleteAccount,
    handleChangeVisibility,
    handleChangeSubscriptions,
    loadHours,
    loadCoachHours,
    handleExport,
  };
}
