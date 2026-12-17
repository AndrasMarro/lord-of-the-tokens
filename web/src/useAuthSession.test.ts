// @vitest-environment happy-dom
import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  let authChangeCb: ((event: string, session: unknown) => void) | null = null;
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
  };
  return {
    supabase,
    getAuthChangeCb: () => authChangeCb,
    resetCbs: () => { authChangeCb = null; },
    clearLimits: vi.fn(),
    clearOffline: vi.fn(),
  };
});

vi.mock("./supabase", () => ({ isSupabaseConfigured: true, supabase: mocks.supabase }));
vi.mock("./limits", () => ({ clearLimits: (...args: unknown[]) => mocks.clearLimits(...args) }));
vi.mock("./offlineCache", () => ({ clearOffline: (...args: unknown[]) => mocks.clearOffline(...args) }));

import { useAuthSession } from "./useAuthSession";

const sessionUser = { user: { id: "user-1" } };

describe("useAuthSession", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.resetCbs();
    mocks.supabase.auth.getSession.mockResolvedValue({ data: { session: sessionUser }, error: null });
    mocks.supabase.auth.signOut.mockResolvedValue({ error: null });
    mocks.clearOffline.mockResolvedValue(undefined);
  });

  it("clears local limits and offline cache on logout", async () => {
    const opts = {
      demoMode: false,
      signupVisibility: "public" as const,
      onError: vi.fn(),
      onClearLimits: vi.fn(),
      onSignedOut: vi.fn(),
    };
    const { result } = renderHook(() => useAuthSession(opts));
    await waitFor(() => expect(result.current.authReady).toBe(true));

    await act(async () => {
      await result.current.handleLogout();
    });

    expect(mocks.supabase.auth.signOut).toHaveBeenCalledTimes(1);
    expect(mocks.clearLimits).toHaveBeenCalledTimes(1);
    expect(opts.onClearLimits).toHaveBeenCalledTimes(1);
    expect(mocks.clearOffline).toHaveBeenCalledTimes(1);
  });

  it("notifies onSignedOut when auth state transitions to null", async () => {
    const opts = {
      demoMode: false,
      signupVisibility: "public" as const,
      onError: vi.fn(),
      onClearLimits: vi.fn(),
      onSignedOut: vi.fn(),
    };
    const { result } = renderHook(() => useAuthSession(opts));
    await waitFor(() => expect(result.current.session).toBe(sessionUser));

    act(() => {
      mocks.getAuthChangeCb()?.("SIGNED_OUT", null);
    });
    expect(result.current.session).toBeNull();
    expect(opts.onSignedOut).toHaveBeenCalledTimes(1);
  });
});
