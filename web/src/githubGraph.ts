const API = "https://api.github.com";

export class GitHubRateLimitError extends Error {}

type Kind = "followers" | "following";

/** `id` is the numeric GitHub id (stable); `login` is lowercase and can change on GitHub. */
export type GitHubContact = { id: string; login: string };

async function fetchContacts(
  login: string,
  kind: Kind,
  fetchImpl: typeof fetch,
  maxPages: number,
): Promise<GitHubContact[]> {
  const out: GitHubContact[] = [];
  for (let page = 1; page <= maxPages; page++) {
    const res = await fetchImpl(
      `${API}/users/${encodeURIComponent(login)}/${kind}?per_page=100&page=${page}`,
      { headers: { Accept: "application/vnd.github+json" } },
    );
    if (res.status === 403 || res.status === 429) throw new GitHubRateLimitError("rate limit");
    if (!res.ok) throw new Error(`GitHub ${res.status}`);
    const data = (await res.json()) as Array<{ login?: string; id?: number }>;
    for (const u of data) if (u.login && typeof u.id === "number") out.push({ id: String(u.id), login: u.login.toLowerCase() });
    if (data.length < 100) break;
  }
  return out;
}

/**
 * Public GitHub followers + following of `login` (deduplicated by id). Needs no token:
 * the lists are public. Unauthenticated limit is 60 requests/hour per IP.
 * ponytail: capped at 500 per list, raise maxPages if someone needs more.
 */
export async function fetchGitHubConnections(
  login: string,
  fetchImpl: typeof fetch = fetch,
  maxPages = 5,
): Promise<GitHubContact[]> {
  const [followers, following] = await Promise.all([
    fetchContacts(login, "followers", fetchImpl, maxPages),
    fetchContacts(login, "following", fetchImpl, maxPages),
  ]);
  return [...new Map([...followers, ...following].map((c) => [c.id, c])).values()];
}

const TTL_MS = 30 * 60 * 1000;
const inflight = new Map<string, Promise<GitHubContact[]>>();

/** Same as fetchGitHubConnections, cached for 30 minutes with in-flight deduplication so concurrent callers share one request. */
export async function getGitHubConnections(
  login: string,
  storage: Pick<Storage, "getItem" | "setItem"> = localStorage,
  fetchImpl: typeof fetch = fetch,
  now: number = Date.now(),
): Promise<GitHubContact[]> {
  const key = `lott_gh_connections_${login.toLowerCase()}`;
  try {
    const cached = JSON.parse(storage.getItem(key) ?? "null") as { t: number; contacts?: GitHubContact[] } | null;
    // Entries written before ids were kept have no `contacts` and are simply refetched.
    if (cached && Array.isArray(cached.contacts) && now - cached.t < TTL_MS) return cached.contacts;
  } catch {
    /* ignore a corrupt cache entry */
  }
  const existing = fetchImpl === fetch ? inflight.get(key) : undefined;
  if (existing) return existing;

  const task = fetchGitHubConnections(login, fetchImpl).then((contacts) => {
    try {
      storage.setItem(key, JSON.stringify({ t: now, contacts }));
    } catch {
      /* storage full or blocked: skip caching */
    }
    return contacts;
  });

  if (fetchImpl === fetch) {
    inflight.set(key, task);
    task.finally(() => inflight.delete(key));
  }
  return task;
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
