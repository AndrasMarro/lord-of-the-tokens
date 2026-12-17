import { useEffect, useState } from "react";
import { todayZurichDate } from "../../shared/parseCore.js";

/** Returns the current Europe/Zurich calendar date (YYYY-MM-DD) and updates automatically after midnight. */
export function useZurichToday(): string {
  const [today, setToday] = useState(() => todayZurichDate());

  useEffect(() => {
    const check = () => {
      const next = todayZurichDate();
      setToday((prev) => (prev === next ? prev : next));
    };
    // Check once a minute and whenever the tab becomes visible so midnight rollovers never go stale.
    const id = window.setInterval(check, 60_000);
    const onVis = () => {
      if (document.visibilityState === "visible") check();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  return today;
}
