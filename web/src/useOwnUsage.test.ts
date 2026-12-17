// @vitest-environment happy-dom
import { act, renderHook, waitFor } from "@testing-library/react";
import type { Session } from "@supabase/supabase-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DailyRow } from "./series";

const mocks = vi.hoisted(() => {
  let subscribeCb: ((status: string) => void) | null = null;
  let realtimeChangeCb: (() => void) | null = null;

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
    from: vi.fn(),
    channel: vi.fn(() => channel),
    removeChannel: vi.fn(),
  };

  return {
    supabase,
    channel,
    getSubscribeCb: () => subscribeCb,
    getRealtimeChangeCb: () => realtimeChangeCb,
    resetCbs: () => {
      subscribeCb = null;
      realtimeChangeCb = null;
    },
    fetchUsageRows: vi.fn(),
    fetchHourlyRows: vi.fn(),
    loadOwn: vi.fn(),
    saveOwn: vi.fn(),
  };
});

vi.mock("./supabase", () => ({ supabase: mocks.supabase }));
vi.mock("./usageApi", () => ({
  fetchUsageRows: (...args: unknown[]) => mocks.fetchUsageRows(...args),
  fetchHourlyRows: (...args: unknown[]) => mocks.fetchHourlyRows(...args),
}));
vi.mock("./offlineCache", () => ({
  loadOwn: (...args: unknown[]) => mocks.loadOwn(...args),
  saveOwn: (...args: unknown[]) => mocks.saveOwn(...args),
}));

import { useOwnUsage } from "./useOwnUsage";

const sessionUser = { user: { id: "user-1" } } as Session;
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
    session: sessionUser,
    loadAll: false,
    todayZurich: "2026-12-16",
    reloadKey: 0,
    onError: vi.fn(),
    onLeaderboardTick: vi.fn(),
    ...overrides,
  };
}

describe("useOwnUsage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.resetCbs();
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
    mocks.fetchUsageRows.mockResolvedValue({ data: [sampleRow], error: null });
    mocks.fetchHourlyRows.mockResolvedValue({ data: [], error: null });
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
    const { result } = renderHook(() => useOwnUsage(opts));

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

  it("tracks Realtime subscription state and triggers refresh on postgres_changes", async () => {
    const opts = makeOptions();
    const { result } = renderHook(() => useOwnUsage(opts));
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
});
