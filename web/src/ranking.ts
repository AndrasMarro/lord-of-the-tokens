import type { LeaderboardEntry } from "./components/LeaderboardPage";

/** Score of a row: input + output (the DB total), optionally plus cache. */
export function scoreOf(entry: LeaderboardEntry, includeCache: boolean): number {
  return (Number(entry.total_tokens) || 0) + (includeCache ? Number(entry.cache_tokens) || 0 : 0);
}

/**
 * The DB already ranks by input + output, so that order is kept as is. Only the "include cache"
 * view re-sorts (score descending, then name, like the DB does).
 */
export function rankEntries(entries: LeaderboardEntry[], includeCache: boolean): LeaderboardEntry[] {
  if (!includeCache) return entries;
  return [...entries].sort(
    (a, b) =>
      scoreOf(b, true) - scoreOf(a, true) || (a.username ?? "").localeCompare(b.username ?? "")
  );
}
