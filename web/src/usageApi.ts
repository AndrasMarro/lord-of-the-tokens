import type { HourlyRow } from "./exportData";
import type { DailyRow } from "./series";
import type { supabase } from "./supabase";

type SupabaseClient = NonNullable<typeof supabase>;

const PAGE_SIZE = 1000;
const USAGE_COLUMNS = "date, tool, model, input_tokens, output_tokens, cache_tokens";
const HOURLY_COLUMNS = "date, hour, tool, model, tokens";
const NETWORK_ERR_RE = /failed to fetch|network|load failed/i;

/** True when the browser is offline or the error message indicates a transport/network failure. */
export function isNetworkError(err: unknown, online = typeof navigator === "undefined" ? true : navigator.onLine !== false): boolean {
  if (!online) return true;
  if (err instanceof TypeError) return true;
  const message =
    err instanceof Error
      ? err.message
      : typeof err === "object" && err && "message" in err
        ? String((err as { message: unknown }).message)
        : String(err);
  return NETWORK_ERR_RE.test(message);
}

/** Reads a PostgREST table in 1,000-row pages until exhausted (PostgREST caps each response at 1,000 rows). */
async function fetchPaginated<T>(
  fetchPage: (from: number, to: number) => PromiseLike<{ data: unknown; error: { message: string } | null }>,
): Promise<{ data: T[] | null; error: { message: string } | null }> {
  const out: T[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await fetchPage(from, from + PAGE_SIZE - 1);
    if (error) return { data: null, error };
    const rows = (data as T[] | null) ?? [];
    out.push(...rows);
    if (rows.length < PAGE_SIZE) return { data: out, error: null };
  }
}

/** The caller's daily rows since `since` (null = everything), read page by page. */
export function fetchUsageRows(client: SupabaseClient, since: string | null) {
  return fetchPaginated<DailyRow>((from, to) => {
    let query = client.from("daily_usage").select(USAGE_COLUMNS);
    if (since) query = query.gte("date", since);
    // A full ordering keeps the pages from overlapping or skipping rows.
    return query.order("date", { ascending: true }).order("tool").order("model").range(from, to);
  });
}

/** Every hourly counter of the caller, optionally from `since` onward, page by page. */
export function fetchHourlyRows(client: SupabaseClient, since?: string) {
  return fetchPaginated<HourlyRow>((from, to) => {
    let query = client.from("hourly_usage").select(HOURLY_COLUMNS);
    if (since) query = query.gte("date", since);
    return query.order("date").order("hour").order("tool").order("model").range(from, to);
  });
}
