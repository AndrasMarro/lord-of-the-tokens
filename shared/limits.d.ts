export type LimitWindow = {
  id: string;
  minutes: number | null;
  label?: string;
  usedPct: number;
  resetsAt: number;
};

export type SessionLimitWindow = {
  id: string;
  minutes: number | null;
  label?: string;
  usedPct: number;
  endPct: number;
};

export type SessionLimitDelta = {
  startedAt: number;
  endedAt: number;
  windows: SessionLimitWindow[];
};

export type WindowAccumulator = {
  id: string;
  minutes: number | null;
  label?: string;
  lastPct: number;
  lastResetsAt: number;
  usedPct: number;
  samples: number;
};

export function round1(v: number): number;
export function windowLabel(min: number | null | undefined, dayWord?: string, weekWord?: string): string;
export function codexPlanType(rl: unknown): string | null;
export function formatPlan(plan: string | null | undefined): string;
export function codexWindows(rl: unknown, eventMs: number, opts?: { dayWord?: string; weekWord?: string }): LimitWindow[];
export function accumulateWindowStep(prev: WindowAccumulator | undefined, w: LimitWindow, round?: boolean): WindowAccumulator;
export function sessionLimitDelta(events: readonly { at: number; windows: LimitWindow[] }[]): SessionLimitDelta | null;
export function formatSpan(seconds: number, dayUnit?: string): string;
