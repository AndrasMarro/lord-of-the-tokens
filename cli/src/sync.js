import { CLI_VERSION } from "./version.js";

export const CHUNK_SIZE = 1000;

/**
 * Uploads daily usage rows to the Supabase upload_usage RPC.
 * @param {object} opts
 * @param {Array<object>} opts.rows
 * @param {{url: string, anonKey: string, token: string}} opts.cfg
 * @param {boolean} [opts.dryRun]
 * @param {typeof fetch} [opts.fetchImpl]
 * @param {(msg: string) => void} [opts.log]
 * @returns {Promise<{sent: number}>}
 */
export async function syncUsage({
  rows,
  cfg,
  dryRun = false,
  fetchImpl = fetch,
  log = console.log,
}) {
  if (dryRun) {
    log(JSON.stringify(rows, null, 2));
    return { sent: 0 };
  }

  const baseUrl = cfg.url.replace(/\/+$/, "");
  const endpoint = `${baseUrl}/rest/v1/rpc/upload_usage`;

  let sent = 0;
  // Same chunk size as the web uploader; the server rejects more than 5000 rows per call.
  for (let i = 0; i < rows.length; i += CHUNK_SIZE) {
    const chunk = rows.slice(i, i + CHUNK_SIZE);
    const res = await fetchImpl(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: cfg.anonKey,
        Authorization: `Bearer ${cfg.anonKey}`,
        "X-Lott-Cli-Version": CLI_VERSION,
      },
      body: JSON.stringify({
        p_token: cfg.token,
        p_rows: chunk,
      }),
    });

    if (!res.ok) {
      const bodyText = await res.text();
      throw new Error(
        `Upload fehlgeschlagen (HTTP ${res.status}): ${bodyText || "Unbekannter Fehler"}`
      );
    }

    let chunkSent = chunk.length;
    try {
      const parsed = await res.json();
      if (typeof parsed === "number" && Number.isFinite(parsed)) {
        chunkSent = parsed;
      }
    } catch {
      // Keep chunk.length if response body is empty
    }
    sent += chunkSent;
  }

  return { sent };
}
