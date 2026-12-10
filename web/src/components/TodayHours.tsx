import { useEffect, useMemo, useState } from "react";
import { toHourly, type HourRow } from "../dayDetail";
import { translations, type Lang } from "../i18n";
import { HourChart, type HoursState } from "./DayDetail";

type Props = {
  lang: Lang;
  date: string;
  /** Loads the hourly counters of one day. Must be a stable function (useCallback). */
  loadHours: (date: string) => Promise<HourRow[]>;
  /** The tool filter of the overview, null = all tools. */
  tool: string | null;
  /** Changes after an upload, so the hours are read again. */
  refreshKey: number;
};

/** The "Today" range of the overview: when today's usage happened, hour by hour. Only the owner can read these counters. */
export function TodayHours({ lang, date, loadHours, tool, refreshKey }: Props) {
  const [state, setState] = useState<HoursState>({ status: "loading" });

  useEffect(() => {
    let cancelled = false;
    loadHours(date).then(
      (rows) => !cancelled && setState({ status: "ok", rows }),
      () => !cancelled && setState({ status: "error" }),
    );
    return () => {
      cancelled = true;
    };
  }, [date, loadHours, refreshKey]);

  const values = useMemo(() => (state.status === "ok" ? toHourly(state.rows, (r) => tool === null || r.tool === tool) : []), [state, tool]);
  return (
    <div className="today-hours">
      <h3 className="day-h">{translations[lang].todayHoursTitle}</h3>
      <HourChart lang={lang} state={state} values={values} />
    </div>
  );
}
