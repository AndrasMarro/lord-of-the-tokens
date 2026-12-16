// @vitest-environment happy-dom
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DailyRow } from "./series";

const mocks = vi.hoisted(() => {
  let subscribeCb: ((status: string) => void) | null = null;
  let realtimeChangeCb: (() => void) | null = null;
  let authChangeCb: ((event: string, session: unknown) => void) | null = null;

  const channel = {
    on: vi.fn((_type: string, _filter: unknown, cb: () => void) => {
      realtimeChangeCb = cb;
      return channel;
    }),
    subscribe: vi.fn((cb: (status: string) => void) => {
      subscribeCb = cb;
      return channel;
    }),
  };

  const supabase = {
    auth: {
      getSession: vi.fn(),
      onAuthStateChange: vi.fn((cb: (event: string, session: unknown) => void) => {
        authChangeCb = cb;
        return { data: { subscription: { unsubscribe: vi.fn() } } };
      }),
      signInWithOAuth: vi.fn(),
      signOut: vi.fn(),
    },
    from: vi.fn(),
    rpc: vi.fn(),
    channel: vi.fn(() => channel),
    removeChannel: vi.fn(),
  };

  return {
    supabase,
    channel,
    getSubscribeCb: () => subscribeCb,
    getRealtimeChangeCb: () => realtimeChangeCb,
    getAuthChangeCb: () => authChangeCb,
    resetCbs: () => {
      subscribeCb = null;
      realtimeChangeCb = null;
      authChangeCb = null;
    },
    fetchUsageRows: vi.fn(),
    fetchHourlyRows: vi.fn(),
    loadOwn: vi.fn(),
    saveOwn: vi.fn(),
    clearOffline: vi.fn(),
    loadQueue: vi.fn(),
    saveQueue: vi.fn(),
    clearLimits: vi.fn(),
    clearLocalAppData: vi.fn(),
    getGitHubConnections: vi.fn(),
  };
});

vi.mock("./supabase", () => ({ isSupabaseConfigured: true, supabase: mocks.supabase }));
vi.mock("./usageApi", () => ({
  fetchUsageRows: (...args: unknown[]) => mocks.fetchUsageRows(...args),
  fetchHourlyRows: (...args: unknown[]) => mocks.fetchHourlyRows(...args),
}));
vi.mock("./offlineCache", () => ({
  loadOwn: (...args: unknown[]) => mocks.loadOwn(...args),
  saveOwn: (...args: unknown[]) => mocks.saveOwn(...args),
  clearOffline: (...args: unknown[]) => mocks.clearOffline(...args),
  loadQueue: (...args: unknown[]) => mocks.loadQueue(...args),
  saveQueue: (...args: unknown[]) => mocks.saveQueue(...args),
}));
vi.mock("./localCleanup", () => ({ clearLocalAppData: (...args: unknown[]) => mocks.clearLocalAppData(...args) }));
vi.mock("./limits", () => ({ clearLimits: (...args: unknown[]) => mocks.clearLimits(...args) }));
vi.mock("./githubGraph", () => ({
  getGitHubConnections: (...args: unknown[]) => mocks.getGitHubConnections(...args),
  GitHubRateLimitError: class GitHubRateLimitError extends Error {},
}));

import { useAuthAndUsage } from "./useAuthAndUsage";

const sessionUser = { user: { id: "user-1" } };
const sampleRow: DailyRow = {
  date: "2026-12-16",
  tool: "claude-code",
  model: "claude-opus-5.5",
  input_tokens: 100,
  output_tokens: 200,
  cache_tokens: 50,
};

function makeOptions(overrides = {}) {
  return {
    demoMode: false,
    loadAll: false,
    todayZurich: "2026-12-16",
    reloadKey: 0,
    signupVisibility: "public" as const,
    onError: vi.fn(),
    onLeaderboardTick: vi.fn(),
    onClearLimits: vi.fn(),
    onSignedOut: vi.fn(),
    onAccountDeleted: vi.fn(),
    deleteFailedText: "Delete failed",
    ...overrides,
  };
}

describe("useAuthAndUsage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.resetCbs();
    mocks.supabase.auth.getSession.mockResolvedValue({ data: { session: sessionUser }, error: null });
    mocks.supabase.auth.signOut.mockResolvedValue({ error: null });
    mocks.supabase.rpc.mockResolvedValue({ data: 0, error: null });
    mocks.supabase.from.mockImplementation(() => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({
            data: { username: "alice", avatar_url: null, visibility: "public", subscriptions: [] },
            error: null,
          }),
        }),
      }),
      update: () => ({
        eq: async () => ({ error: null }),
      }),
    }));
    mocks.loadOwn.mockResolvedValue(null);
    mocks.saveOwn.mockResolvedValue(undefined);
    mocks.clearOffline.mockResolvedValue(undefined);
    mocks.clearLocalAppData.mockResolvedValue(undefined);
    mocks.loadQueue.mockResolvedValue([]);
    mocks.saveQueue.mockResolvedValue(undefined);
    mocks.fetchUsageRows.mockResolvedValue({ data: [sampleRow], error: null });
    mocks.fetchHourlyRows.mockResolvedValue({ data: [], error: null });
    mocks.getGitHubConnections.mockResolvedValue([]);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("hydrates from offline cache first, merges model spellings on fresh load, and saves back to IndexedDB", async () => {
    const cachedRow: DailyRow = { ...sampleRow, input_tokens: 10, model: "claude-opus-5.5" };
    mocks.loadOwn.mockResolvedValueOnce({
      rows: [cachedRow],
      profile: { username: "cached-alice", avatar_url: null, visibility: "public" },
      savedAt: 1700000000000,
    });

    const opts = makeOptions();
    const { result } = renderHook(() => useAuthAndUsage(opts));

    await waitFor(() => expect(result.current.rows).toHaveLength(1));
    await waitFor(() => expect(result.current.rows[0].input_tokens).toBe(100));
    expect(result.current.rows[0].model).toBe("claude-opus-5-5");
    expect(result.current.staleAt).toBeNull();
    expect(mocks.saveOwn).toHaveBeenCalledWith(
      "user-1",
      [expect.objectContaining({ model: "claude-opus-5-5", input_tokens: 100 })],
      expect.objectContaining({ username: "alice" }),
    );
  });

  it("clears local limits and offline cache on logout", async () => {
    const opts = makeOptions();
    const { result } = renderHook(() => useAuthAndUsage(opts));
    await waitFor(() => expect(result.current.authReady).toBe(true));

    await act(async () => {
      await result.current.handleLogout();
    });

    expect(mocks.supabase.auth.signOut).toHaveBeenCalledTimes(1);
    expect(mocks.clearLimits).toHaveBeenCalledTimes(1);
    expect(opts.onClearLimits).toHaveBeenCalledTimes(1);
    expect(mocks.clearOffline).toHaveBeenCalledTimes(1);
  });

  it("deletes account via RPC and clears all local caches on success; preserves state on RPC failure", async () => {
    const opts = makeOptions();
    const { result } = renderHook(() => useAuthAndUsage(opts));
    await waitFor(() => expect(result.current.authReady).toBe(true));

    // Failure path first: must NOT wipe local caches or call onAccountDeleted
    mocks.supabase.rpc.mockResolvedValueOnce({ error: { message: "boom" } });
    await act(async () => {
      await result.current.handleDeleteAccount();
    });
    expect(opts.onError).toHaveBeenCalledWith("Delete failed");
    expect(mocks.clearOffline).not.toHaveBeenCalled();
    expect(mocks.clearLocalAppData).not.toHaveBeenCalled();
    expect(opts.onAccountDeleted).not.toHaveBeenCalled();

    // Success path: clears all lott_* browser data and folder handles, limits, offline cache, signs out locally
    mocks.supabase.rpc.mockResolvedValueOnce({ error: null });
    await act(async () => {
      await result.current.handleDeleteAccount();
    });
    expect(mocks.supabase.rpc).toHaveBeenCalledWith("delete_my_account");
    expect(mocks.clearLocalAppData).toHaveBeenCalledTimes(1);
    expect(mocks.clearLimits).toHaveBeenCalledTimes(1);
    expect(opts.onClearLimits).toHaveBeenCalledTimes(1);
    expect(mocks.clearOffline).toHaveBeenCalledTimes(1);
    expect(mocks.supabase.auth.signOut).toHaveBeenCalledWith({ scope: "local" });
    expect(opts.onAccountDeleted).toHaveBeenCalledTimes(1);
  });

  it("clears server-side connections when switching visibility away from connections", async () => {
    const opts = makeOptions();
    const { result } = renderHook(() => useAuthAndUsage(opts));
    await waitFor(() => expect(result.current.profile?.username).toBe("alice"));

    await act(async () => {
      await result.current.handleChangeVisibility("private");
    });

    expect(mocks.supabase.rpc).toHaveBeenCalledWith("set_my_connections", { p_github_ids: [] });
    expect(result.current.profile?.visibility).toBe("private");
    expect(opts.onLeaderboardTick).toHaveBeenCalled();
  });

  it("tracks Realtime subscription state and triggers refresh on postgres_changes", async () => {
    const opts = makeOptions();
    const { result } = renderHook(() => useAuthAndUsage(opts));
    await waitFor(() => expect(mocks.supabase.channel).toHaveBeenCalledWith("daily_usage_live_user-1"));

    const callsBefore = mocks.fetchUsageRows.mock.calls.length;
    act(() => {
      mocks.getSubscribeCb()?.("SUBSCRIBED");
    });
    expect(result.current.realtimeLive).toBe(true);

    await act(async () => {
      mocks.getRealtimeChangeCb()?.();
    });
    await waitFor(() => expect(mocks.fetchUsageRows.mock.calls.length).toBeGreaterThan(callsBefore));
  });

  it("deletes a single tool's data, prunes offline queue, blocks tool, and allows re-enabling it", async () => {
    mocks.loadQueue.mockResolvedValueOnce([
      sampleRow,
      { ...sampleRow, tool: "codex", model: "gpt-5-codex" },
    ]);
    mocks.supabase.rpc.mockResolvedValueOnce({ data: 3, error: null });

    const opts = makeOptions();
    const { result } = renderHook(() => useAuthAndUsage(opts));
    await waitFor(() => expect(result.current.rows).toHaveLength(1));

    await act(async () => {
      await result.current.handleDeleteTool("claude-code");
    });
    expect(mocks.supabase.rpc).toHaveBeenCalledWith("delete_my_tool_data", { p_tool: "claude-code" });
    expect(result.current.rows).toHaveLength(0);
    expect(result.current.profile?.blocked_tools).toContain("claude-code");
    await waitFor(() =>
      expect(mocks.saveQueue).toHaveBeenCalledWith("user-1", [expect.objectContaining({ tool: "codex" })]),
    );

    mocks.supabase.rpc.mockResolvedValueOnce({ data: null, error: null });
    await act(async () => {
      await result.current.handleAllowTool("claude-code");
    });
    expect(mocks.supabase.rpc).toHaveBeenCalledWith("allow_my_tool", { p_tool: "claude-code" });
    expect(result.current.profile?.blocked_tools).not.toContain("claude-code");
  });
});
