/**
 * Limit reading of Codex (5 h, week or 30 days), read from the session files the browser already parses. Personal, short-lived
 * state: kept only in this browser (lott_limits), never uploaded. Claude Code's limits are not in its logs, only in its status
 * line, so the browser cannot read them (see `lott limits` in the CLI). Same field handling as cli/src/limits.js.
 */
export type LimitWindow = { id: string; minutes: number | null; usedPct: number; resetsAt: number };
export type SessionLimitWindow = { id: string; minutes: number | null; usedPct: number; endPct: number };
export type SessionLimitDelta = { startedAt: number; endedAt: number; windows: SessionLimitWindow[] };
export type LimitReading = {
  windows: LimitWindow[];
  updatedAt: number;
  planType?: string;
  sessions?: SessionLimitDelta[];
};

const KEY = "lott_limits";
const num = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const round1 = (v: number) => Math.round(v * 10) / 10;

/** Optional plan string on a Codex `rate_limits` object (e.g. "free", "plus", "pro", "team"). */
export function codexPlanType(rl: unknown): string | null {
  const raw = (rl as Record<string, unknown> | null)?.plan_type;
  return typeof raw === "string" && raw.trim() ? raw.trim().toLowerCase() : null;
}

/**
 * Accumulates how many percentage points of each window were consumed across ordered readings of one coding session.
 * Handles mid-session quota resets (resetsAt jumps by >120s). Requires >=2 readings per window.
 */
export function sessionLimitDelta(events: readonly { at: number; windows: LimitWindow[] }[]): SessionLimitDelta | null {
  if (!events.length) return null;
  const ordered = [...events].sort((a, b) => a.at - b.at);
  const byId = new Map<string, { id: string; minutes: number | null; lastPct: number; lastResetsAt: number; usedPct: number; samples: number }>();
  for (const ev of ordered) {
    for (const w of ev.windows) {
      const prev = byId.get(w.id);
      if (!prev) {
        byId.set(w.id, { id: w.id, minutes: w.minutes, lastPct: w.usedPct, lastResetsAt: w.resetsAt, usedPct: 0, samples: 1 });
        continue;
      }
      const sameWindow = Math.abs(w.resetsAt - prev.lastResetsAt) <= 120;
      prev.usedPct += sameWindow ? Math.max(0, w.usedPct - prev.lastPct) : Math.max(0, w.usedPct);
      prev.lastPct = w.usedPct;
      prev.lastResetsAt = w.resetsAt;
      prev.samples += 1;
    }
  }
  const windows: SessionLimitWindow[] = [...byId.values()]
    .filter((w) => w.samples >= 2)
    .map((w) => ({ id: w.id, minutes: w.minutes, usedPct: round1(w.usedPct), endPct: round1(w.lastPct) }));
  if (!windows.length) return null;
  return { startedAt: ordered[0].at, endedAt: ordered[ordered.length - 1].at, windows };
}

/** Windows out of a Codex token_count `rate_limits` object (resets_at in Unix seconds, or resets_in_seconds from the event time). */
export function codexWindows(rl: unknown, eventMs: number): LimitWindow[] {
  const obj = (rl ?? {}) as Record<string, Record<string, unknown> | null>;
  return ["primary", "secondary"].flatMap((id) => {
    const w = obj[id];
    if (!w || !num(w.used_percent)) return [];
    const resetsAt = num(w.resets_at) ? w.resets_at : num(w.resets_in_seconds) && eventMs ? Math.round(eventMs / 1000 + w.resets_in_seconds) : null;
    return resetsAt === null ? [] : [{ id, minutes: num(w.window_minutes) ? w.window_minutes : null, usedPct: w.used_percent, resetsAt }];
  });
}

export function readLimits(storage: Pick<Storage, "getItem"> = localStorage): LimitReading | null {
  try {
    const v = JSON.parse(storage.getItem(KEY) ?? "null");
    return v && Array.isArray(v.windows) && num(v.updatedAt) ? (v as LimitReading) : null;
  } catch {
    return null;
  }
}

export function writeLimits(reading: LimitReading, storage: Pick<Storage, "setItem"> = localStorage): void {
  try {
    storage.setItem(KEY, JSON.stringify(reading));
  } catch {
    /* private mode: the reading just does not stick */
  }
}

export function clearLimits(storage: Pick<Storage, "removeItem"> = localStorage): void {
  storage.removeItem(KEY);
}

/** "2 h 13 min", "3 d 2 h": same wording rules as the CLI. */
export function formatSpan(seconds: number, dayUnit = "d"): string {
  const m = Math.max(1, Math.round(seconds / 60));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return m % 60 ? `${h} h ${m % 60} min` : `${h} h`;
  return h % 24 ? `${Math.floor(h / 24)} ${dayUnit} ${h % 24} h` : `${Math.floor(h / 24)} ${dayUnit}`;
}
