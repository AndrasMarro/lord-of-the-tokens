import { useState } from "react";
import { buildLoginCommand, type OS } from "./os";
import { supabase, supabaseAnonKey, supabaseUrl } from "./supabase";

type Options = {
  demoMode: boolean;
  os: OS;
  onError: (msg: string | null) => void;
};

/** Manages one-time CLI sync token creation, platform setup command, and clipboard copy state. */
export function useSyncToken({ demoMode, os, onError }: Options) {
  const [syncToken, setSyncToken] = useState<string | null>(null);
  const [creatingToken, setCreatingToken] = useState(false);
  const [copied, setCopied] = useState(false);

  async function handleCreateToken() {
    if (demoMode) {
      setSyncToken("demo_64_char_sync_token_preview");
      return;
    }
    if (!supabase) return;
    setCreatingToken(true);
    setCopied(false);
    onError(null);

    const { data, error: rpcErr } = await supabase.rpc("create_sync_token");
    setCreatingToken(false);

    if (rpcErr) {
      onError(rpcErr.message);
      return;
    }
    if (typeof data === "string") setSyncToken(data);
  }

  const setupScriptUrl = new URL("setup.js", window.location.origin + import.meta.env.BASE_URL).toString();
  const loginCommand = syncToken
    ? buildLoginCommand(os, setupScriptUrl, supabaseUrl || "https://example.supabase.co", supabaseAnonKey || "anon-key", syncToken)
    : "";

  async function handleCopyCommand() {
    if (!loginCommand) return;
    try {
      await navigator.clipboard.writeText(loginCommand);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return {
    syncToken,
    clearSyncToken: () => setSyncToken(null),
    creatingToken,
    copied,
    loginCommand,
    onCreateToken: handleCreateToken,
    onCopyCommand: handleCopyCommand,
  };
}
