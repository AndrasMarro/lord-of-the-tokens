const API = "https://api.github.com";

export class GitHubRateLimitError extends Error {}

type Kind = "followers" | "following";

async function fetchLogins(
  login: string,
  kind: Kind,
  fetchImpl: typeof fetch,
  maxPages: number,
): Promise<string[]> {
  const out: string[] = [];
  for (let page = 1; page <= maxPages; page++) {
    const res = await fetchImpl(
      `${API}/users/${encodeURIComponent(login)}/${kind}?per_page=100&page=${page}`,
      { headers: { Accept: "application/vnd.github+json" } },
    );
    if (res.status === 403 || res.status === 429) throw new GitHubRateLimitError("rate limit");
    if (!res.ok) throw new Error(`GitHub ${res.status}`);
    const data = (await res.json()) as Array<{ login?: string }>;
    for (const u of data) if (u.login) out.push(u.login.toLowerCase());
    if (data.length < 100) break;
  }
  return out;
}

/**
 * Public GitHub follower + following logins (lowercase) of `login`. Needs no token:
 * the lists are public. Unauthenticated limit is 60 requests/hour per IP.
 * ponytail: capped at 500 per list, raise maxPages if someone needs more.
 */
export async function fetchGitHubConnections(
  login: string,
  fetchImpl: typeof fetch = fetch,
  maxPages = 5,
): Promise<Set<string>> {
  const [followers, following] = await Promise.all([
    fetchLogins(login, "followers", fetchImpl, maxPages),
    fetchLogins(login, "following", fetchImpl, maxPages),
  ]);
  return new Set([...followers, ...following]);
}

const TTL_MS = 30 * 60 * 1000;

/** Same as fetchGitHubConnections, cached for 30 minutes so toggling the filter stays cheap. */
export async function getGitHubConnections(
  login: string,
  storage: Pick<Storage, "getItem" | "setItem"> = localStorage,
  fetchImpl: typeof fetch = fetch,
  now: number = Date.now(),
): Promise<Set<string>> {
  const key = `lott_gh_connections_${login.toLowerCase()}`;
  try {
    const cached = JSON.parse(storage.getItem(key) ?? "null") as { t: number; logins: string[] } | null;
    if (cached && now - cached.t < TTL_MS) return new Set(cached.logins);
  } catch {
    /* ignore a corrupt cache entry */
  }
  const logins = await fetchGitHubConnections(login, fetchImpl);
  try {
    storage.setItem(key, JSON.stringify({ t: now, logins: [...logins] }));
  } catch {
    /* storage full or blocked: skip caching */
  }
  return logins;
}

/** Removes every cached contacts list from this browser (used when an account is deleted). */
export function clearGitHubConnectionsCache(
  storage: Pick<Storage, "length" | "key" | "removeItem"> = localStorage,
): void {
  const keys: string[] = [];
  for (let i = 0; i < storage.length; i++) {
    const k = storage.key(i);
    if (k && k.startsWith("lott_gh_connections_")) keys.push(k);
  }
  keys.forEach((k) => storage.removeItem(k));
}
