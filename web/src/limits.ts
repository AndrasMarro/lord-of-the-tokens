import {
  codexPlanType,
  codexWindows,
  formatSpan,
  sessionLimitDelta,
  type LimitWindow,
  type SessionLimitDelta,
  type SessionLimitWindow,
} from "../../shared/limits.js";

/**
 * Limit reading of Codex (5 h, week or 30 days), read from the session files the browser already parses. Personal, short-lived
 * state: kept only in this browser (lott_limits), never uploaded. Claude Code's limits are not in its logs, only in its status
 * line, so the browser cannot read them (see `lott limits` in the CLI). Shares parsing/delta logic with cli/src/limits.js.
 */
export type { LimitWindow, SessionLimitDelta, SessionLimitWindow };
export { codexPlanType, codexWindows, formatSpan, sessionLimitDelta };

export type LimitReading = {
  windows: LimitWindow[];
  updatedAt: number;
  planType?: string;
  sessions?: SessionLimitDelta[];
};

const KEY = "lott_limits";
const num = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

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
