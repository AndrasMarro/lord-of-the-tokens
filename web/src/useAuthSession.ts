import { useEffect, useRef, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import type { Visibility } from "./components/LeaderboardPage";
import { clearLimits } from "./limits";
import { clearOffline } from "./offlineCache";
import { setPendingVisibility } from "./signupVisibility";
import { isSupabaseConfigured, supabase } from "./supabase";

type Options = {
  demoMode: boolean;
  signupVisibility: Visibility;
  onError: (msg: string | null) => void;
  onClearLimits: () => void;
  onSignedOut: () => void;
};

/** Manages Supabase auth session lifecycle, GitHub OAuth sign-in, and sign-out cleanup. */
export function useAuthSession({
  demoMode,
  signupVisibility,
  onError,
  onClearLimits,
  onSignedOut,
}: Options) {
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(demoMode || !isSupabaseConfigured);

  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;
  const onSignedOutRef = useRef(onSignedOut);
  onSignedOutRef.current = onSignedOut;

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
        onSignedOutRef.current();
      }
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, [demoMode]);

  async function handleGitHubLogin() {
    if (!supabase) return;
    onError(null);
    setPendingVisibility(signupVisibility);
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

  return {
    session,
    authReady,
    handleGitHubLogin,
    handleLogout,
  };
}
