import { useEffect, useRef, useState, type Dispatch, type MutableRefObject, type SetStateAction } from "react";
import type { Session } from "@supabase/supabase-js";
import type { ConnectionsStatus } from "./components/AccountSettings";
import type { Visibility } from "./components/LeaderboardPage";
import { dailyCsv, downloadText, exportJson, type ExportProfile, type HourlyRow } from "./exportData";
import { getGitHubConnections, GitHubRateLimitError } from "./githubGraph";
import { clearLocalAppData } from "./localCleanup";
import { clearOffline, loadQueue, saveOwn, saveQueue } from "./offlineCache";
import { todayZurichDate } from "../../shared/parseCore.js";
import type { DailyRow } from "./series";
import { normalizeSubscriptions, type SubscriptionId } from "./subscriptions";
import { supabase } from "./supabase";
import { fetchHourlyRows, fetchUsageRows } from "./usageApi";
import type { Profile } from "./useOwnUsage";

/** Result of the last per-AI action in the account settings, for the caller to word. */
export type ToolResult = { kind: "deleted" | "allowed"; tool: string; rows: number };

type Options = {
  demoMode: boolean;
  session: Session | null;
  profile: Profile | null;
  setProfile: Dispatch<SetStateAction<Profile | null>>;
  rowsRef: MutableRefObject<DailyRow[]>;
  setRows: Dispatch<SetStateAction<DailyRow[]>>;
  onError: (msg: string | null) => void;
  onLeaderboardTick: () => void;
  onClearLimits: () => void;
  onAccountDeleted: () => void;
  deleteFailedText: string;
};

/** Manages account settings mutations: visibility + GitHub contacts sync, subscriptions, per-AI data control, export, and account deletion. */
export function useAccountActions({
  demoMode,
  session,
  profile,
  setProfile,
  rowsRef,
  setRows,
  onError,
  onLeaderboardTick,
  onClearLimits,
  onAccountDeleted,
  deleteFailedText,
}: Options) {
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [savingVisibility, setSavingVisibility] = useState(false);
  const [savingSubscriptions, setSavingSubscriptions] = useState(false);
  const [connections, setConnections] = useState<ConnectionsStatus>({ state: "idle", count: null });
  const [busyTool, setBusyTool] = useState<string | null>(null);
  const [toolResult, setToolResult] = useState<ToolResult | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportFailed, setExportFailed] = useState(false);

  const onTickRef = useRef(onLeaderboardTick);
  onTickRef.current = onLeaderboardTick;

  function patchProfile(patch: Partial<Profile>) {
    setProfile((prev) => ({
      username: prev?.username ?? null,
      avatar_url: prev?.avatar_url ?? null,
      visibility: prev?.visibility ?? "public",
      subscriptions: prev?.subscriptions,
      blocked_tools: prev?.blocked_tools,
      ...patch,
    }));
  }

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
    await clearLocalAppData();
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

  async function handleDeleteTool(tool: string) {
    setBusyTool(tool);
    setToolResult(null);
    onError(null);
    let removed = 0;
    if (!demoMode) {
      if (!supabase || !session?.user) return setBusyTool(null);
      const { data, error: delErr } = await supabase.rpc("delete_my_tool_data", { p_tool: tool });
      if (delErr) {
        setBusyTool(null);
        onError(delErr.message);
        return;
      }
      removed = typeof data === "number" ? data : 0;
      // Rows of this AI that still wait in the offline queue must not go out later.
      const userId = session.user.id;
      void loadQueue(userId).then((q) => saveQueue(userId, q.filter((r) => r.tool !== tool)));
    }
    const left = rowsRef.current.filter((r) => r.tool !== tool);
    setRows(left);
    const blocked = [...new Set([...(profile?.blocked_tools ?? []), tool])];
    if (session?.user && !demoMode) void saveOwn(session.user.id, left, { ...profile, blocked_tools: blocked });
    patchProfile({ blocked_tools: blocked });
    setToolResult({ kind: "deleted", tool, rows: removed });
    setBusyTool(null);
    onLeaderboardTick();
  }

  async function handleAllowTool(tool: string) {
    setBusyTool(tool);
    setToolResult(null);
    if (!demoMode) {
      if (!supabase) return setBusyTool(null);
      const { error: allowErr } = await supabase.rpc("allow_my_tool", { p_tool: tool });
      if (allowErr) {
        setBusyTool(null);
        onError(allowErr.message);
        return;
      }
    }
    patchProfile({ blocked_tools: (profile?.blocked_tools ?? []).filter((x) => x !== tool) });
    setToolResult({ kind: "allowed", tool, rows: 0 });
    setBusyTool(null);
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

  async function handleExport(kind: "json" | "csv") {
    setExporting(true);
    setExportFailed(false);
    try {
      let daily: DailyRow[] = rowsRef.current;
      let hourly: HourlyRow[] = [];
      let own: ExportProfile = { username: profile?.username ?? null, github_id: null, avatar_url: profile?.avatar_url ?? null, visibility: profile?.visibility ?? null, equipped_title: null };
      if (!demoMode && supabase) {
        // Fresh read, so a title equipped a moment ago is included.
        const [d, h, me] = await Promise.all([
          fetchUsageRows(supabase, null),
          fetchHourlyRows(supabase),
          supabase.from("profiles").select("username, github_id, avatar_url, visibility, equipped_title").eq("id", session?.user.id ?? "").maybeSingle(),
        ]);
        if (d.error || h.error || me.error) throw new Error((d.error ?? h.error ?? me.error)?.message);
        if (me.data) own = me.data as ExportProfile;
        daily = d.data ?? [];
        hourly = (h.data ?? []).map((r) => ({ ...r, hour: Number(r.hour), tokens: Number(r.tokens) }));
      }
      const day = todayZurichDate();
      if (kind === "json") {
        downloadText(
          `lord-of-the-tokens-${day}.json`,
          "application/json",
          exportJson(own, daily, hourly),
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
    deletingAccount,
    savingVisibility,
    savingSubscriptions,
    connections,
    busyTool,
    toolResult,
    exporting,
    exportFailed,
    handleDeleteAccount,
    handleChangeVisibility,
    handleDeleteTool,
    handleAllowTool,
    handleChangeSubscriptions,
    handleExport,
  };
}
