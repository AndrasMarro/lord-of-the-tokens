import { useCallback, useEffect, useRef, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import type { Visibility } from "./components/LeaderboardPage";
import { buildDemoHours, mergeHourSpellings, type HourRow } from "./dayDetail";
import { buildDemoRows } from "./demoData";
import { loadOwn, saveOwn } from "./offlineCache";
import { clearPendingVisibility, isNewAccount, readPendingVisibility } from "./signupVisibility";
import { addUtcDays, todayZurichDate } from "../../shared/parseCore.js";
import { mergeModelSpellings, rowsInRange, type DailyRow } from "./series";
import { supabase } from "./supabase";
import { fetchHourlyRows, fetchUsageRows } from "./usageApi";

export type Profile = {
  username: string | null;
  avatar_url: string | null;
  visibility?: Visibility;
  subscriptions?: string[];
  /** AIs whose uploads the owner stopped (see delete_my_tool_data). */
  blocked_tools?: string[];
};

const FALLBACK_POLL_MS = 60_000;
const VISIBILITY_THROTTLE_MS = 15_000;

type Options = {
  demoMode: boolean;
  session: Session | null;
  loadAll: boolean;
  todayZurich: string;
  reloadKey: number;
  onError: (msg: string | null) => void;
  onLeaderboardTick: () => void;
};

/**
 * Manages the signed-in user's profile and daily/hourly usage: offline IndexedDB cache hydration,
 * pending signup visibility application, user-scoped Realtime + fallback poll + visibility refresh.
 */
export function useOwnUsage({
  demoMode,
  session,
  loadAll,
  todayZurich,
  reloadKey,
  onError,
  onLeaderboardTick,
}: Options) {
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

  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;
  const onTickRef = useRef(onLeaderboardTick);
  onTickRef.current = onLeaderboardTick;

  // Clear signed-in state when the session ends (mirrors the previous !nextSession branch).
  useEffect(() => {
    if (demoMode || session) return;
    setProfile(null);
    setRows((prev) => (prev.length ? [] : prev));
  }, [demoMode, session]);

  // Usage loading + user-scoped Realtime + smart fallback poll when Realtime is offline
  useEffect(() => {
    if (demoMode || !supabase || !session?.user) return;
    const client = supabase;
    const userId = session.user.id;
    const createdAt = session.user.created_at;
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
        fetchUsageRows(client, loadAll ? null : addUtcDays(todayZurichDate(), -29)),
      ]);

      if (!mounted) return;

      if (profileRes.error) {
        onErrorRef.current(profileRes.error.message);
      } else if (profileRes.data) {
        const loaded = profileRes.data as Profile;
        setProfile(loaded);
        lastProfile = profileRes.data;
        // The choice made before signing in counts for a brand-new account only; an existing setting never changes.
        const pending = initial ? readPendingVisibility() : null;
        if (pending) {
          if (isNewAccount(createdAt) && pending !== loaded.visibility) {
            const { error: visErr } = await client.from("profiles").update({ visibility: pending }).eq("id", userId);
            if (visErr) onErrorRef.current(visErr.message); // the choice stays stored and is tried again at the next load
            else {
              clearPendingVisibility();
              setProfile({ ...loaded, visibility: pending });
              lastProfile = { ...loaded, visibility: pending };
            }
          } else clearPendingVisibility();
        }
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
    const start = addUtcDays(todayZurich, -29);
    const { data, error: hourErr } = await fetchHourlyRows(supabase, start);
    if (hourErr) throw new Error(hourErr.message);
    return (data ?? []).map((r) => ({ hour: Number(r.hour), tokens: Number(r.tokens) }));
  }, [demoMode, todayZurich]);

  return {
    profile,
    setProfile,
    rows,
    setRows,
    rowsRef,
    loadingData,
    lastSynced,
    realtimeLive,
    staleAt,
    loadHours,
    loadCoachHours,
  };
}
