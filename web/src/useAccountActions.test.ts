// @vitest-environment happy-dom
import { useRef, useState } from "react";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { Session } from "@supabase/supabase-js";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { DailyRow } from "./series";
import type { Profile } from "./useOwnUsage";

const mocks = vi.hoisted(() => {
  const supabase = {
    auth: { signOut: vi.fn() },
    from: vi.fn(),
    rpc: vi.fn(),
  };
  return {
    supabase,
    saveOwn: vi.fn(),
    clearOffline: vi.fn(),
    loadQueue: vi.fn(),
    saveQueue: vi.fn(),
    clearLocalAppData: vi.fn(),
    getGitHubConnections: vi.fn(),
    fetchUsageRows: vi.fn(),
    fetchHourlyRows: vi.fn(),
  };
});

vi.mock("./supabase", () => ({ supabase: mocks.supabase }));
vi.mock("./usageApi", () => ({
  fetchUsageRows: (...args: unknown[]) => mocks.fetchUsageRows(...args),
  fetchHourlyRows: (...args: unknown[]) => mocks.fetchHourlyRows(...args),
}));
vi.mock("./offlineCache", () => ({
  saveOwn: (...args: unknown[]) => mocks.saveOwn(...args),
  clearOffline: (...args: unknown[]) => mocks.clearOffline(...args),
  loadQueue: (...args: unknown[]) => mocks.loadQueue(...args),
  saveQueue: (...args: unknown[]) => mocks.saveQueue(...args),
}));
vi.mock("./localCleanup", () => ({ clearLocalAppData: (...args: unknown[]) => mocks.clearLocalAppData(...args) }));
vi.mock("./githubGraph", () => ({
  getGitHubConnections: (...args: unknown[]) => mocks.getGitHubConnections(...args),
  GitHubRateLimitError: class GitHubRateLimitError extends Error {},
}));

import { useAccountActions } from "./useAccountActions";

const sessionUser = { user: { id: "user-1" } } as Session;
const initialProfile: Profile = { username: "alice", avatar_url: null, visibility: "public", subscriptions: [] };
const sampleRow: DailyRow = {
  date: "2026-12-16",
  tool: "claude-code",
  model: "claude-opus-5-5",
  input_tokens: 100,
  output_tokens: 200,
  cache_tokens: 50,
};

function renderAccountHook(onAccountDeleted = vi.fn<() => void>()) {
  const callbacks = {
    onError: vi.fn<(msg: string | null) => void>(),
    onLeaderboardTick: vi.fn<() => void>(),
    onClearLimits: vi.fn<() => void>(),
    onAccountDeleted,
  };
  const hook = renderHook(() => {
    const [profile, setProfile] = useState<Profile | null>(initialProfile);
    const [rows, setRows] = useState<DailyRow[]>([sampleRow]);
    const rowsRef = useRef(rows);
    rowsRef.current = rows;
    const actions = useAccountActions({
      demoMode: false,
      session: sessionUser,
      profile,
      setProfile,
      rowsRef,
      setRows,
      onError: callbacks.onError,
      onLeaderboardTick: callbacks.onLeaderboardTick,
      onClearLimits: callbacks.onClearLimits,
      onAccountDeleted: callbacks.onAccountDeleted,
      deleteFailedText: "Delete failed",
    });
    return { profile, rows, ...actions };
  });
  return { ...hook, callbacks };
}

describe("useAccountActions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.supabase.auth.signOut.mockResolvedValue({ error: null });
    mocks.supabase.rpc.mockResolvedValue({ data: 0, error: null });
    mocks.supabase.from.mockImplementation(() => ({
      update: () => ({ eq: async () => ({ error: null }) }),
    }));
    mocks.saveOwn.mockResolvedValue(undefined);
    mocks.clearOffline.mockResolvedValue(undefined);
    mocks.clearLocalAppData.mockResolvedValue(undefined);
    mocks.loadQueue.mockResolvedValue([]);
    mocks.saveQueue.mockResolvedValue(undefined);
    mocks.getGitHubConnections.mockResolvedValue([]);
  });

  it("deletes account via RPC and clears all local caches in order on success; preserves state on RPC failure", async () => {
    const order: string[] = [];
    const onAccountDeleted = vi.fn<() => void>(() => { order.push("onAccountDeleted"); });
    const { result, callbacks } = renderAccountHook(onAccountDeleted);

    // Failure path first: must NOT wipe local caches or call onAccountDeleted
    mocks.supabase.rpc.mockResolvedValueOnce({ error: { message: "boom" } });
    await act(async () => {
      await result.current.handleDeleteAccount();
    });
    expect(callbacks.onError).toHaveBeenCalledWith("Delete failed");
    expect(mocks.clearOffline).not.toHaveBeenCalled();
    expect(mocks.clearLocalAppData).not.toHaveBeenCalled();
    expect(onAccountDeleted).not.toHaveBeenCalled();

    // Success path: exact deletion order
    mocks.supabase.rpc.mockImplementationOnce(async () => { order.push("delete_my_account"); return { error: null }; });
    mocks.clearLocalAppData.mockImplementationOnce(async () => { order.push("clearLocalAppData"); });
    mocks.clearOffline.mockImplementationOnce(async () => { order.push("clearOffline"); });
    mocks.supabase.auth.signOut.mockImplementationOnce(async () => { order.push("signOut"); return { error: null }; });

    await act(async () => {
      await result.current.handleDeleteAccount();
    });
    expect(mocks.supabase.rpc).toHaveBeenCalledWith("delete_my_account");
    expect(callbacks.onClearLimits).toHaveBeenCalledTimes(1);
    expect(mocks.supabase.auth.signOut).toHaveBeenCalledWith({ scope: "local" });
    expect(order).toEqual(["delete_my_account", "clearLocalAppData", "clearOffline", "signOut", "onAccountDeleted"]);
  });

  it("clears server-side connections when switching visibility away from connections", async () => {
    const { result, callbacks } = renderAccountHook();

    await act(async () => {
      await result.current.handleChangeVisibility("private");
    });

    expect(mocks.supabase.rpc).toHaveBeenCalledWith("set_my_connections", { p_github_ids: [] });
    expect(result.current.profile?.visibility).toBe("private");
    expect(callbacks.onLeaderboardTick).toHaveBeenCalled();
  });

  it("deletes a single tool's data, prunes offline queue, blocks tool, and allows re-enabling it", async () => {
    mocks.loadQueue.mockResolvedValueOnce([
      sampleRow,
      { ...sampleRow, tool: "codex", model: "gpt-5-codex" },
    ]);
    mocks.supabase.rpc.mockResolvedValueOnce({ data: 3, error: null });

    const { result } = renderAccountHook();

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
