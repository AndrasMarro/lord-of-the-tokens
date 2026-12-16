import { useCallback, useEffect, useRef, useState, type MutableRefObject } from "react";
import { parseCommunity, type CommunityUsage } from "./community";
import type { Route } from "./components/AppChrome";
import type { LeaderboardEntry, TimeframeDays } from "./components/LeaderboardPage";
import { DEMO_COMMUNITY, buildDemoLeaderboard, buildDemoLords, buildDemoUsage } from "./demoData";
import { translations, type Lang } from "./i18n";
import { parseLords, type Lord, type LordTitle } from "./lords";
import { mergeModelSpellings, type DailyRow } from "./series";
import { supabase } from "./supabase";
import { isNetworkError } from "./usageApi";

type Options = {
  demoMode: boolean;
  userId: string | undefined;
  effectiveUserId: string;
  route: Route;
  leaderboardDays: TimeframeDays;
  leaderboardTick: number;
  rowsRef: MutableRefObject<DailyRow[]>;
  langRef: MutableRefObject<Lang>;
  onError: (msg: string | null) => void;
  onTick: () => void;
};

/** Manages leaderboard rows, Lord titles (with optimistic equipping), community stats, and profile usage lookups. */
export function useLeaderboardData({
  demoMode,
  userId,
  effectiveUserId,
  route,
  leaderboardDays,
  leaderboardTick,
  rowsRef,
  langRef,
  onError,
  onTick,
}: Options) {
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>(() =>
    demoMode ? buildDemoLeaderboard(30) : [],
  );
  const [leaderboardTool, setLeaderboardTool] = useState<string | null>(null);
  const [lords, setLords] = useState<Lord[]>([]);
  const [savingTitle, setSavingTitle] = useState(false);
  const [demoTitle, setDemoTitle] = useState<LordTitle | null>("week");

  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;

  useEffect(() => {
    if (demoMode) {
      setLeaderboard(buildDemoLeaderboard(leaderboardDays));
      return;
    }
    if (!supabase || !userId || route !== "leaderboard") return;
    let mounted = true;
    supabase
      .rpc("get_leaderboard", { p_days: leaderboardDays, p_tool: leaderboardTool })
      .then(({ data, error: lbErr }) => {
        if (!mounted) return;
        if (lbErr) {
          onErrorRef.current(isNetworkError(lbErr) ? translations[langRef.current].leaderboardOffline : lbErr.message);
        } else if (Array.isArray(data)) {
          setLeaderboard(data as LeaderboardEntry[]);
        }
      });
    return () => {
      mounted = false;
    };
  }, [demoMode, userId, route, leaderboardDays, leaderboardTool, leaderboardTick, langRef]);

  // Titles are cosmetic, so a failed request just leaves them out instead of showing an error.
  useEffect(() => {
    if (demoMode) {
      setLords(buildDemoLords(demoTitle));
      return;
    }
    if (!supabase || !userId) return;
    let mounted = true;
    supabase.rpc("get_lords").then(({ data }) => {
      if (mounted) setLords(parseLords(data));
    });
    return () => {
      mounted = false;
    };
  }, [demoMode, userId, route, leaderboardTick, demoTitle]);

  async function handleEquipTitle(next: LordTitle | null) {
    // Optimistic: the ring moves at once, the server answer only corrects it if saving failed.
    setLords((prev) => prev.map((l) => (l.user_id === effectiveUserId ? { ...l, equipped: l.title === next } : l)));
    if (demoMode) {
      setDemoTitle(next);
      return;
    }
    if (!supabase || !userId) return;
    setSavingTitle(true);
    onError(null);
    const { error: updErr } = await supabase
      .from("profiles")
      .update({ equipped_title: next })
      .eq("id", userId);
    setSavingTitle(false);
    if (updErr) onError(updErr.message);
    onTick();
  }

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

  const loadProfileUsage = useCallback(
    async (targetUserId: string): Promise<DailyRow[]> => {
      if (demoMode) return targetUserId === "demo-me" ? rowsRef.current : buildDemoUsage(targetUserId);
      if (!supabase) return [];
      const { data, error: usageErr } = await supabase.rpc("get_user_usage", { p_user_id: targetUserId, p_days: 30 });
      if (usageErr) throw new Error(usageErr.message);
      return mergeModelSpellings((data ?? []) as DailyRow[]);
    },
    [demoMode, rowsRef],
  );

  const clearLeaderboard = useCallback(() => setLeaderboard([]), []);

  return {
    leaderboard,
    leaderboardTool,
    setLeaderboardTool,
    lords,
    savingTitle,
    handleEquipTitle,
    loadCommunity,
    loadProfileUsage,
    clearLeaderboard,
  };
}
