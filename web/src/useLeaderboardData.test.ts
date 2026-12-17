// @vitest-environment happy-dom
import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { translations } from "./i18n";

const mocks = vi.hoisted(() => ({
  supabase: {
    rpc: vi.fn(),
    from: vi.fn(),
  },
}));

vi.mock("./supabase", () => ({ supabase: mocks.supabase }));

import { useLeaderboardData } from "./useLeaderboardData";

describe("useLeaderboardData", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.supabase.rpc.mockImplementation((fn: string) => {
      if (fn === "get_leaderboard") {
        return Promise.resolve({
          data: [{ user_id: "u1", username: "alice", avatar_url: null, total_tokens: 1000, input_tokens: 400, output_tokens: 600, cache_tokens: 0, tools: ["claude-code"] }],
          error: null,
        });
      }
      if (fn === "get_lords") {
        return Promise.resolve({
          data: [
            { title: "tokens", user_id: "u1", username: "alice", total_tokens: 1000, equipped: true },
            { title: "day", user_id: "u1", username: "alice", total_tokens: 500, equipped: false },
          ],
          error: null,
        });
      }
      return Promise.resolve({ data: [], error: null });
    });
    mocks.supabase.from.mockImplementation(() => ({
      update: () => ({
        eq: async () => ({ error: null }),
      }),
    }));
  });

  it("equips a Lord title optimistically, persists to profiles, and reports errors if saving fails", async () => {
    const onError = vi.fn();
    const onTick = vi.fn();
    const rowsRef = { current: [] };
    const langRef = { current: "en" as const };
    const { result } = renderHook(() =>
      useLeaderboardData({
        demoMode: false,
        userId: "u1",
        effectiveUserId: "u1",
        route: "leaderboard",
        leaderboardDays: 30,
        leaderboardTick: 0,
        rowsRef,
        langRef,
        onError,
        onTick,
      }),
    );

    await waitFor(() => expect(result.current.lords).toHaveLength(2));
    expect(result.current.lords.find((l) => l.title === "tokens")?.equipped).toBe(true);

    // Simulate slow save so we can assert optimistic update happens immediately
    let finishSave!: (res: { error: { message: string } | null }) => void;
    mocks.supabase.from.mockImplementationOnce(() => ({
      update: () => ({
        eq: () => new Promise((resolve) => { finishSave = resolve; }),
      }),
    }));

    let equipPromise!: Promise<void>;
    act(() => {
      equipPromise = result.current.handleEquipTitle("day");
    });

    expect(result.current.lords.find((l) => l.title === "day")?.equipped).toBe(true);
    expect(result.current.lords.find((l) => l.title === "tokens")?.equipped).toBe(false);

    await act(async () => {
      finishSave({ error: { message: "permission denied" } });
      await equipPromise;
    });

    expect(onError).toHaveBeenCalledWith("permission denied");
    expect(onTick).toHaveBeenCalledTimes(1);
  });

  it("maps network errors on leaderboard RPC to localized offline message", async () => {
    mocks.supabase.rpc.mockImplementation((fn: string) => {
      if (fn === "get_leaderboard") return Promise.resolve({ data: null, error: { message: "TypeError: Failed to fetch" } });
      return Promise.resolve({ data: [], error: null });
    });

    const onError = vi.fn();
    const rowsRef = { current: [] };
    const langRef = { current: "de" as const };
    renderHook(() =>
      useLeaderboardData({
        demoMode: false,
        userId: "u1",
        effectiveUserId: "u1",
        route: "leaderboard",
        leaderboardDays: 30,
        leaderboardTick: 0,
        rowsRef,
        langRef,
        onError,
        onTick: vi.fn(),
      }),
    );

    await waitFor(() => expect(onError).toHaveBeenCalledWith(translations.de.leaderboardOffline));
  });

  it("serves demo data without calling Supabase in demo mode", async () => {
    const rowsRef = { current: [] };
    const langRef = { current: "en" as const };
    const { result } = renderHook(() =>
      useLeaderboardData({
        demoMode: true,
        userId: undefined,
        effectiveUserId: "demo-me",
        route: "leaderboard",
        leaderboardDays: 30,
        leaderboardTick: 0,
        rowsRef,
        langRef,
        onError: vi.fn(),
        onTick: vi.fn(),
      }),
    );

    await waitFor(() => expect(result.current.leaderboard.length).toBeGreaterThan(0));
    expect(result.current.lords.length).toBeGreaterThan(0);
    expect(mocks.supabase.rpc).not.toHaveBeenCalled();

    const community = await result.current.loadCommunity(30);
    expect(community.tools.length).toBeGreaterThan(0);
  });

  it("clears leaderboard on sign-out (userId -> undefined) while keeping demo mode leaderboard intact", async () => {
    const rowsRef = { current: [] };
    const langRef = { current: "en" as const };
    const onError = vi.fn();
    const onTick = vi.fn();

    // Live mode: loads leaderboard when signed in, clears it when userId becomes undefined
    const live = renderHook(
      ({ userId }: { userId: string | undefined }) =>
        useLeaderboardData({
          demoMode: false,
          userId,
          effectiveUserId: userId ?? "",
          route: "leaderboard",
          leaderboardDays: 30,
          leaderboardTick: 0,
          rowsRef,
          langRef,
          onError,
          onTick,
        }),
      { initialProps: { userId: "u1" as string | undefined } },
    );

    await waitFor(() => expect(live.result.current.leaderboard).toHaveLength(1));
    live.rerender({ userId: undefined });
    await waitFor(() => expect(live.result.current.leaderboard).toEqual([]));

    // Demo mode: userId is undefined while effectiveUserId is "demo-me", yet leaderboard stays populated
    const demo = renderHook(
      ({ days }: { days: 7 | 30 }) =>
        useLeaderboardData({
          demoMode: true,
          userId: undefined,
          effectiveUserId: "demo-me",
          route: "overview",
          leaderboardDays: days,
          leaderboardTick: 0,
          rowsRef,
          langRef,
          onError,
          onTick,
        }),
      { initialProps: { days: 30 as 7 | 30 } },
    );
    await waitFor(() => expect(demo.result.current.leaderboard.length).toBeGreaterThan(0));
    demo.rerender({ days: 7 });
    await waitFor(() => expect(demo.result.current.leaderboard.length).toBeGreaterThan(0));
  });
});
