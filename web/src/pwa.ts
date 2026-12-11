import { useCallback, useEffect, useState } from "react";

const DISMISS_KEY = "lott_install_dismissed";
let askedForUpdate = false;

// Chrome and Edge offer the install button as an event; Safari and Firefox have none, the person installs from the browser menu.
type InstallPrompt = Event & { prompt: () => Promise<unknown> };

/** Registers the service worker (production only) and reports what the person should know: update waiting, offline, installable. */
export function usePwa() {
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);
  const [offline, setOffline] = useState(() => typeof navigator !== "undefined" && navigator.onLine === false);
  const [installEvent, setInstallEvent] = useState<InstallPrompt | null>(null);
  const [dismissed, setDismissed] = useState(() => {
    try {
      return localStorage.getItem(DISMISS_KEY) === "1";
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const on = () => setOffline(false);
    const off = () => setOffline(true);
    const prompt = (e: Event) => {
      e.preventDefault();
      setInstallEvent(e as InstallPrompt);
    };
    const installed = () => setInstallEvent(null);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    window.addEventListener("beforeinstallprompt", prompt);
    window.addEventListener("appinstalled", installed);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
      window.removeEventListener("beforeinstallprompt", prompt);
      window.removeEventListener("appinstalled", installed);
    };
  }, []);

  useEffect(() => {
    if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;
    // Reload only for a switch the person asked for with the button, never for the very first activation.
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (!askedForUpdate) return;
      askedForUpdate = false;
      location.reload();
    });
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).then((reg) => {
      if (reg.waiting && navigator.serviceWorker.controller) setWaiting(reg.waiting);
      reg.addEventListener("updatefound", () => {
        const next = reg.installing;
        next?.addEventListener("statechange", () => {
          if (next.state === "installed" && navigator.serviceWorker.controller) setWaiting(next);
        });
      });
      // A tab that stays open for days still finds out about new versions.
      setInterval(() => reg.update().catch(() => undefined), 60 * 60 * 1000);
    }, () => undefined);
  }, []);

  const update = useCallback(() => {
    askedForUpdate = true;
    waiting?.postMessage({ type: "SKIP_WAITING" });
  }, [waiting]);
  const install = useCallback(async () => {
    await installEvent?.prompt();
    setInstallEvent(null);
  }, [installEvent]);
  const dismissInstall = useCallback(() => {
    setDismissed(true);
    try {
      localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      /* private mode: the pill comes back next visit */
    }
  }, []);

  return {
    offline,
    canUpdate: waiting !== null,
    update,
    canInstall: installEvent !== null && !dismissed,
    install,
    dismissInstall,
  };
}
