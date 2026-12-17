import type { UsageTool } from "./tools.js";

export type UsageRow = {
  date: string;
  tool: UsageTool;
  model: string;
  input_tokens: number;
  output_tokens: number;
  cache_tokens: number;
  /** Optional: input + output tokens per Europe/Zurich hour ("0".."23"). Cache is never counted. */
  hours?: Record<string, number>;
};

export type ClaudeEntry = {
  key: string;
  date: string;
  hour: number | null;
  model: string;
  input: number;
  output: number;
  cacheCreate: number;
  cacheRead: number;
};

export type ParsedItem = {
  key?: string;
  date: string;
  hour: number | null;
  model: string;
  input: number;
  output: number;
  cache: number;
  hours?: Record<string, number>;
};

export type CodexState = {
  model: string;
  prevTotal: { input: number; output: number; cached: number };
};

export const ANTIGRAVITY_RESEND_MIN: number;
export const CLAUDE_FIELDS: readonly ["input", "output", "cacheCreate", "cacheRead"];
export const USAGE_FIELDS: readonly ["input", "output", "cache"];

export function nonNegInt(value: unknown): number;
export function toZurichDate(ts: unknown): string | null;
export function toZurichHour(ts: unknown): number | null;
export function todayZurichDate(now?: Date): string;
export function utcDayMs(iso: string): number;
export function addUtcDays(iso: string, n: number): string;
export function streakFromDates(activeDates: ReadonlySet<string>, date: string): { current: number; atRisk: boolean };
export function dateFromPath(filePath: string): string | null;
export function dirName(fileKey: string): string;
export function isUsageLog(filePath: string): boolean;
export function resendAsCache<T extends { input: number; cache: number }>(item: T): T;
export function upsertMax<T extends Record<string, unknown>>(map: Map<string, T>, key: string, item: T, fields: readonly (keyof T)[]): void;
export function parseClaudeEntry(entry: unknown, fileKey: string, lineIndex: number): ClaudeEntry | null;
export function parseAntigravityEntry(entry: unknown, dirKey: string, fileKey: string, lineIndex: number): (ParsedItem & { key: string }) | null;
export function parseGrokEntries(entry: unknown, fileKey: string, lineIndex: number): Array<ParsedItem & { key: string }>;
export function createCodexState(): CodexState;
export function parseCodexEntry(entry: unknown, state: CodexState, fallbackDate: string | null): ParsedItem | null;
export function sortUsageRows<T extends { date: string; tool: string; model: string }>(rows: T[]): T[];
export function addHours(hours: Record<string, number>, item: { hour?: number | null; hours?: Record<string, number>; input: number; output: number }): void;
export function sumByDayAndModel(items: ParsedItem[]): Array<{ date: string; model: string; input: number; output: number; cache: number; hours: Record<string, number> }>;
export function aggregateByDayAndModel(items: ParsedItem[], tool: UsageTool): UsageRow[];
