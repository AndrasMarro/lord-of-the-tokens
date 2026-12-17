/**
 * Single source of truth for Codex rate-limit parsing, per-session window delta accumulation,
 * and duration formatting shared between CLI and Web.
 */

const num = (v) => typeof v === "number" && Number.isFinite(v);
export const round1 = (v) => Math.round(v * 10) / 10;

export const windowLabel = (min, dayWord = "Tage", weekWord = "Woche") =>
  min === 300 ? "5 h" : min === 10080 ? weekWord : min === 43200 ? `30 ${dayWord}` : `${min} min`;

/** Optional plan string on a Codex `rate_limits` object (e.g. "free", "plus", "pro", "team"). */
export function codexPlanType(rl) {
  const raw = rl?.plan_type;
  return typeof raw === "string" && raw.trim() ? raw.trim().toLowerCase() : null;
}

/** Capitalizes a Codex `plan_type` slug (e.g. "plus" → "Plus"), or "" when absent. */
export const formatPlan = (p) => (p ? p.charAt(0).toUpperCase() + p.slice(1) : "");

/**
 * Windows out of a Codex token_count `rate_limits` object (resets_at in Unix seconds, or
 * resets_in_seconds from the event timestamp). Returns both numeric `minutes` (for i18n in web)
 * and `label` (for CLI output).
 */
export function codexWindows(rl, eventMs, opts = {}) {
  const dayWord = opts.dayWord ?? "Tage";
  const weekWord = opts.weekWord ?? "Woche";
  return ["primary", "secondary"].flatMap((id) => {
    const w = rl?.[id];
    if (!w || !num(w.used_percent)) return [];
    const resetsAt = num(w.resets_at)
      ? w.resets_at
      : num(w.resets_in_seconds) && eventMs
        ? Math.round(eventMs / 1000 + w.resets_in_seconds)
        : null;
    if (resetsAt === null) return [];
    const minutes = num(w.window_minutes) ? w.window_minutes : null;
    return [
      {
        id,
        minutes,
        label: windowLabel(w.window_minutes, dayWord, weekWord),
        usedPct: w.used_percent,
        resetsAt,
      },
    ];
  });
}

/**
 * Advances one window's running session accumulator. Handles mid-session quota resets
 * (when resetsAt shifts by >120s, the new window starts from 0%).
 */
export function accumulateWindowStep(prev, w, round = false) {
  if (!prev) {
    return {
      id: w.id,
      minutes: w.minutes ?? null,
      label: w.label,
      lastPct: w.usedPct,
      lastResetsAt: w.resetsAt,
      usedPct: 0,
      samples: 1,
    };
  }
  const sameWindow = Math.abs(w.resetsAt - prev.lastResetsAt) <= 120;
  const step = sameWindow ? Math.max(0, w.usedPct - prev.lastPct) : Math.max(0, w.usedPct);
  const nextUsed = prev.usedPct + step;
  return {
    id: w.id ?? prev.id,
    minutes: w.minutes ?? prev.minutes ?? null,
    label: w.label ?? prev.label,
    lastPct: w.usedPct,
    lastResetsAt: w.resetsAt,
    usedPct: round ? round1(nextUsed) : nextUsed,
    samples: prev.samples + 1,
  };
}

/**
 * Accumulates how many percentage points of each window were consumed across ordered readings of one coding session.
 * Only reports windows with >=2 readings so a single snapshot never pretends prior usage came from this session.
 */
export function sessionLimitDelta(events) {
  if (!events.length) return null;
  const ordered = [...events].sort((a, b) => a.at - b.at);
  const byId = new Map();
  for (const ev of ordered) {
    for (const w of ev.windows) {
      byId.set(w.id, accumulateWindowStep(byId.get(w.id), w));
    }
  }
  const windows = [...byId.values()]
    .filter((w) => w.samples >= 2)
    .map((w) => ({
      id: w.id,
      ...(w.label !== undefined ? { label: w.label } : {}),
      minutes: w.minutes ?? null,
      usedPct: round1(w.usedPct),
      endPct: round1(w.lastPct),
    }));
  if (!windows.length) return null;
  return { startedAt: ordered[0].at, endedAt: ordered[ordered.length - 1].at, windows };
}

/** "2 h 13 min", "3 d 2 h" (or "3 T 2 h" with dayUnit = "T"). */
export function formatSpan(seconds, dayUnit = "d") {
  const m = Math.max(1, Math.round(seconds / 60));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return m % 60 ? `${h} h ${m % 60} min` : `${h} h`;
  return h % 24 ? `${Math.floor(h / 24)} ${dayUnit} ${h % 24} h` : `${Math.floor(h / 24)} ${dayUnit}`;
}
