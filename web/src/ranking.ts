import type { LeaderboardEntry } from "./components/LeaderboardPage";
import type { GitHubContact } from "./githubGraph";

/** Score of a row: input + output (the DB total), optionally plus cache. */
export function scoreOf(entry: LeaderboardEntry, includeCache: boolean): number {
  return (Number(entry.total_tokens) || 0) + (includeCache ? Number(entry.cache_tokens) || 0 : 0);
}

/**
 * Filters leaderboard entries to the current user plus their GitHub contacts.
 * Matches by immutable numeric `github_id` whenever present (so renamed or recycled logins
 * stay accurate), falling back to lowercase login only for rows without a `github_id`.
 */
export function filterByContacts(
  entries: LeaderboardEntry[],
  currentUserId: string,
  contacts: ReadonlyArray<GitHubContact>,
): LeaderboardEntry[] {
  const ids = new Set(contacts.map((c) => c.id));
  const logins = new Set(contacts.map((c) => c.login.toLowerCase()));
  return entries.filter((e) => {
    if (e.user_id === currentUserId) return true;
    if (e.github_id) return ids.has(e.github_id);
    return logins.has((e.username ?? "").toLowerCase());
  });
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
