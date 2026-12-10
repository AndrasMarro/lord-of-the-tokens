export type UsageRow = {
  date: string;
  tool: "claude-code";
  model: string;
  input_tokens: number;
  output_tokens: number;
  cache_tokens: number;
};

type Counts = { date: string; model: string; input: number; output: number; cacheCreate: number; cacheRead: number };

const nonNeg = (v: unknown): number =>
  typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.trunc(v) : 0;

/** Same rules as cli/src/parse.js: dedupe streaming snapshots (max per field), UTC days, skip synthetic. */
export class UsageAggregator {
  private seen = new Map<string, Counts>();

  addLine(raw: string, fileKey: string, lineIndex: number): void {
    const line = raw.trim();
    if (!line) return;
    let e: any;
    try {
      e = JSON.parse(line);
    } catch {
      return; // half-written or broken line
    }
    if (!e || e.type !== "assistant") return;
    if (typeof e.timestamp !== "string" || e.timestamp.length < 10) return;
    const model = e.message?.model;
    if (typeof model !== "string" || !model || model === "<synthetic>") return;
    const usage = e.message?.usage;
    if (!usage || typeof usage !== "object") return;
    const date = e.timestamp.slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return;

    const msgId = e.message?.id;
    const reqId = e.requestId;
    const key =
      msgId || reqId
        ? `${msgId ?? ""}:${reqId ?? ""}`
        : e.uuid
          ? `uuid:${e.uuid}`
          : `line:${fileKey}:${lineIndex}`;

    const next = {
      input: nonNeg(usage.input_tokens),
      output: nonNeg(usage.output_tokens),
      cacheCreate: nonNeg(usage.cache_creation_input_tokens),
      cacheRead: nonNeg(usage.cache_read_input_tokens),
    };
    const prev = this.seen.get(key);
    if (!prev) {
      this.seen.set(key, { date, model, ...next });
    } else {
      prev.input = Math.max(prev.input, next.input);
      prev.output = Math.max(prev.output, next.output);
      prev.cacheCreate = Math.max(prev.cacheCreate, next.cacheCreate);
      prev.cacheRead = Math.max(prev.cacheRead, next.cacheRead);
    }
  }

  rows(): UsageRow[] {
    const buckets = new Map<string, UsageRow>();
    for (const c of this.seen.values()) {
      const k = `${c.date}\0${c.model}`;
      const cache = c.cacheCreate + c.cacheRead;
      const b = buckets.get(k);
      if (!b) {
        buckets.set(k, {
          date: c.date,
          tool: "claude-code",
          model: c.model,
          input_tokens: c.input,
          output_tokens: c.output,
          cache_tokens: cache,
        });
      } else {
        b.input_tokens += c.input;
        b.output_tokens += c.output;
        b.cache_tokens += cache;
      }
    }
    return [...buckets.values()].sort((a, b) =>
      a.date !== b.date ? (a.date < b.date ? -1 : 1) : a.model < b.model ? -1 : a.model > b.model ? 1 : 0,
    );
  }
}

/** Reads the chosen folder's .jsonl files in the browser. Nothing leaves the machine here. */
export async function parseFiles(
  files: File[],
  onProgress?: (done: number, total: number) => void,
): Promise<UsageRow[]> {
  const jsonl = files.filter((f) => f.name.endsWith(".jsonl"));
  const agg = new UsageAggregator();
  for (let i = 0; i < jsonl.length; i++) {
    const text = await jsonl[i].text();
    const key = (jsonl[i] as File & { webkitRelativePath?: string }).webkitRelativePath || jsonl[i].name;
    const lines = text.split("\n");
    for (let n = 0; n < lines.length; n++) agg.addLine(lines[n], key, n);
    onProgress?.(i + 1, jsonl.length);
  }
  return agg.rows();
}
