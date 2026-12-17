import { describe, expect, it } from "vitest";
import { isUsageLog, toZurichDate, toZurichHour } from "../../shared/parseCore.js";
import { parseFiles, UsageAggregator } from "./parseLogs";

const rec = (o: object) => JSON.stringify(o);
const asst = (id: string, req: string, ts: string, usage: object, model = "claude-opus-5-5") =>
  rec({ type: "assistant", timestamp: ts, requestId: req, message: { id, model, usage } });

function run(lines: string[], fileKey = "f") {
  const a = new UsageAggregator();
  lines.forEach((l, i) => a.addLine(l, fileKey, i));
  return a.rows();
}

describe("UsageAggregator", () => {
  const lines = [
    asst("m1", "r1", "2026-12-02T08:00:00Z", { input_tokens: 10, output_tokens: 5, cache_creation_input_tokens: 100, cache_read_input_tokens: 50 }),
    asst("m1", "r1", "2026-12-02T08:00:01Z", { input_tokens: 10, output_tokens: 20, cache_creation_input_tokens: 100, cache_read_input_tokens: 50 }),
    asst("m2", "r2", "2026-12-03T01:00:00Z", { input_tokens: 1, output_tokens: 2 }),
    asst("m3", "r3", "2026-12-03T02:00:00Z", { input_tokens: 999, output_tokens: 999 }, "<synthetic>"),
    rec({ type: "user", timestamp: "2026-12-02T08:00:00Z" }),
    '{"type":"assist',
  ];

  it("dedupes streaming snapshots, keeping the max per field", () => {
    expect(run(lines)[0]).toEqual({
      date: "2026-12-02", tool: "claude-code", model: "claude-opus-5-5",
      input_tokens: 10, output_tokens: 20, cache_tokens: 150,
      hours: { "9": 30 },
    });
  });

  it("buckets by Europe/Zurich day", () => {
    const rows = run(lines);
    expect(rows).toHaveLength(2);
    expect(rows[1]).toMatchObject({ date: "2026-12-03", input_tokens: 1, output_tokens: 2, cache_tokens: 0, hours: { "2": 3 } });
  });

  it("rolls late-evening UTC timestamps to next Swiss day (CET and CEST)", () => {
    const rows = run([
      asst("m-cet", "r-cet", "2026-12-02T23:30:00Z", { input_tokens: 10, output_tokens: 5 }),
      asst("m-cest", "r-cest", "2026-07-02T22:30:00Z", { input_tokens: 20, output_tokens: 7 }),
    ]);
    expect(rows.map((r) => ({ date: r.date, input: r.input_tokens }))).toEqual([
      { date: "2026-07-03", input: 20 },
      { date: "2026-12-03", input: 10 },
    ]);
  });

  it("splits a day into Europe/Zurich hours (input + output, cache never counted)", () => {
    const rows = run([
      asst("h1", "r1", "2026-12-02T08:30:00Z", { input_tokens: 10, output_tokens: 5, cache_read_input_tokens: 999 }),
      asst("h2", "r2", "2026-12-02T08:45:00Z", { input_tokens: 1, output_tokens: 1 }),
      asst("h3", "r3", "2026-12-02T09:30:00Z", { input_tokens: 4, output_tokens: 4 }),
      asst("h4", "r4", "2026-12-02T10:00:00Z", { cache_read_input_tokens: 500 }),
    ]);
    expect(rows).toHaveLength(1);
    expect(rows[0].hours).toEqual({ "9": 17, "10": 8 });
  });

  it("uses hour 0, never 24, at Swiss midnight, in winter and summer time", () => {
    const rows = run([
      asst("w", "r1", "2026-12-02T23:00:00Z", { input_tokens: 3, output_tokens: 0 }),
      asst("s", "r2", "2026-07-02T22:00:00Z", { input_tokens: 5, output_tokens: 0 }),
    ]);
    expect(rows.map((r) => [r.date, r.hours])).toEqual([
      ["2026-07-03", { "0": 5 }],
      ["2026-12-03", { "0": 3 }],
    ]);
  });

  it("toZurichHour handles bad input", () => {
    expect(toZurichHour("2026-12-02T08:00:00Z")).toBe(9);
    expect(toZurichHour("2026-12-02")).toBeNull();
    expect(toZurichHour("garbage-timestamp")).toBeNull();
    expect(toZurichHour(undefined)).toBeNull();
  });

  it("skips synthetic, non-assistant and malformed lines", () => {
    expect(run(lines).reduce((s, r) => s + r.input_tokens, 0)).toBe(11);
  });

  it("returns [] for no input", () => {
    expect(run([])).toEqual([]);
  });

  it("parses Antigravity PLANNER_RESPONSE DONE entries", () => {
    const agLines = [
      rec({ step_index: 1, type: "PLANNER_RESPONSE", status: "RUNNING", created_at: "2026-12-10T10:00:00Z", model: "gemini-4-neon", input_tokens: 999 }),
      rec({ step_index: 1, type: "PLANNER_RESPONSE", status: "DONE", created_at: "2026-12-10T10:00:02Z", model: "gemini-4-neon", input_tokens: 12, output_tokens: 8, cache_read_tokens: 40 }),
    ];
    expect(run(agLines, "conv-1/.system_generated/logs/transcript.jsonl")).toEqual([
      {
        date: "2026-12-10",
        tool: "antigravity",
        model: "gemini-4-neon",
        input_tokens: 12,
        output_tokens: 8,
        cache_tokens: 40,
        hours: { "11": 20 },
      },
    ]);
  });

  it("parses Codex token_count deltas and splits cached_input_tokens", () => {
    const codexLines = [
      rec({ type: "turn_context", payload: { model: "gpt-5-codex" } }),
      rec({
        timestamp: "2026-12-10T11:00:00Z",
        type: "event_msg",
        payload: {
          type: "token_count",
          info: { total_token_usage: { input_tokens: 100, cached_input_tokens: 40, output_tokens: 10 } },
        },
      }),
      rec({
        timestamp: "2026-12-10T11:01:00Z",
        type: "event_msg",
        payload: {
          type: "token_count",
          info: { total_token_usage: { input_tokens: 150, cached_input_tokens: 60, output_tokens: 25 } },
        },
      }),
    ];
    expect(run(codexLines, "sessions/2026/12/10/rollout.jsonl")).toEqual([
      {
        date: "2026-12-10",
        tool: "codex",
        model: "gpt-5-codex",
        input_tokens: 90,
        output_tokens: 25,
        cache_tokens: 60,
        hours: { "12": 115 },
      },
    ]);
  });
});

describe("Grok Build", () => {
  // 2026-12-02T09:30:00Z = 10:30 in Zurich
  const ts = Date.UTC(2026, 11, 2, 9, 30) / 1000;
  const turn = (eventId: string, modelUsage: object) =>
    rec({
      timestamp: ts,
      method: "session/update",
      params: { update: { sessionUpdate: "turn_completed", usage: { inputTokens: 0, modelUsage } }, _meta: { eventId } },
    });

  it("counts one record per finished turn, splits models, treats cached input as cache (same as the CLI)", () => {
    const rows = run(
      [
        turn("e1", {
          "grok-4.6": { inputTokens: 1000, outputTokens: 50, cachedReadTokens: 800, cacheCreationTokens: 0 },
          "grok-4.6-build": { inputTokens: 300, outputTokens: 20, cachedReadTokens: 0 },
        }),
        turn("e1", { "grok-4.6": { inputTokens: 1000, outputTokens: 50, cachedReadTokens: 800 } }), // replayed
        rec({ timestamp: ts, params: { update: { sessionUpdate: "agent_message_chunk" } } }),
        "not json",
      ],
      "sessions/x/s1/updates.jsonl",
    );
    expect(rows).toEqual([
      { date: "2026-12-02", tool: "grok", model: "grok-4.6", input_tokens: 200, output_tokens: 50, cache_tokens: 800, hours: { 10: 250 } },
      { date: "2026-12-02", tool: "grok", model: "grok-4.6-build", input_tokens: 300, output_tokens: 20, cache_tokens: 0, hours: { 10: 320 } },
    ]);
  });
});

describe("parseFiles file selection", () => {
  // parseFiles only uses name, webkitRelativePath and text(), so a plain object stands in for File.
  const file = (relPath: string, text: string) =>
    ({ name: relPath.split("/").pop()!, webkitRelativePath: relPath, text: async () => text }) as unknown as File;
  const step = rec({ step_index: 1, type: "PLANNER_RESPONSE", status: "DONE", created_at: "2026-12-10T10:00:02Z", model: "gemini-4-neon", input_tokens: 12, output_tokens: 8, cache_read_tokens: 40 });

  it("counts an Antigravity conversation once, although it is stored in four identical files", async () => {
    const base = "brain/conv-1/.system_generated/logs";
    const rows = await parseFiles([
      file(`${base}/transcript.jsonl`, step),
      file(`${base}/transcript_full.jsonl`, step),
      file(`${base}/chunks/transcript/00000000.jsonl`, step),
      file(`${base}/chunks/transcript_full/00000000.jsonl`, step),
    ]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ tool: "antigravity", input_tokens: 12, output_tokens: 8, cache_tokens: 40 });
  });

  it("counts a large Antigravity request without cache read as cache, like the CLI parser", async () => {
    const base = "brain/conv-1/.system_generated/logs/transcript.jsonl";
    const s = (i: number, input: number, cache: number) =>
      rec({ step_index: i, type: "PLANNER_RESPONSE", status: "DONE", created_at: "2026-12-10T10:00:00Z", model: "gemini-4-neon", input_tokens: input, output_tokens: 10, cache_read_tokens: cache });
    const rows = await parseFiles([
      file(base, [s(1, 320000, 0), s(2, 3000, 318000), s(3, 5000, 0), s(4, 20000, 0), s(5, 19999, 0)].join("\n")),
    ]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ input_tokens: 3000 + 5000 + 19999, output_tokens: 50, cache_tokens: 318000 + 320000 + 20000 });
    expect(rows[0].hours).toEqual({ "11": 3000 + 5000 + 19999 + 50 });
  });

  it("isUsageLog accepts session logs, rejects copies and other files (also with backslashes)", () => {
    expect(isUsageLog("projects/a/s1.jsonl")).toBe(true);
    expect(isUsageLog("sessions/2026/12/10/rollout.jsonl")).toBe(true);
    expect(isUsageLog("brain\\c\\.system_generated\\logs\\transcript.jsonl")).toBe(true);
    expect(isUsageLog("brain/c/.system_generated/logs/transcript_full.jsonl")).toBe(false);
    expect(isUsageLog("brain/c/.system_generated/logs/chunks/transcript/00000000.jsonl")).toBe(false);
    expect(isUsageLog("brain\\c\\logs\\chunks\\transcript\\00000000.jsonl")).toBe(false);
    expect(isUsageLog("notes.txt")).toBe(false);
  });
});

describe("Zurich hour-bucket cache across a full year including both DST transitions", () => {
  const refDateFmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Zurich",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const refHourFmt = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Zurich",
    hour: "2-digit",
    hourCycle: "h23",
  });

  it("matches direct Intl.DateTimeFormat for every hour of 2026 and at both DST boundaries", () => {
    const startMs = Date.UTC(2026, 0, 1, 0, 0, 0);
    // Check all 8,760 hours of 2026 (including mid-hour offsets to exercise cache hits inside each hour)
    for (let h = 0; h < 8760; h++) {
      const ms0 = startMs + h * 3_600_000;
      const msMid = ms0 + 1_845_123;
      const iso0 = new Date(ms0).toISOString();
      const isoMid = new Date(msMid).toISOString();
      const expectedDate = refDateFmt.format(new Date(ms0));
      const expectedHour = Number(refHourFmt.format(new Date(ms0)));

      expect(toZurichDate(iso0)).toBe(expectedDate);
      expect(toZurichHour(iso0)).toBe(expectedHour);
      expect(toZurichDate(isoMid)).toBe(expectedDate);
      expect(toZurichHour(isoMid)).toBe(expectedHour);
    }

    // Spring forward: 2026-03-29 01:00 UTC -> 01:59 CET jumps to 03:00 CEST
    expect(toZurichDate("2026-03-29T00:59:59.999Z")).toBe("2026-03-29");
    expect(toZurichHour("2026-03-29T00:59:59.999Z")).toBe(1);
    expect(toZurichDate("2026-03-29T01:00:00.000Z")).toBe("2026-03-29");
    expect(toZurichHour("2026-03-29T01:00:00.000Z")).toBe(3);

    // Fall back: 2026-10-25 01:00 UTC -> 02:59 CEST repeats 02:00 CET
    expect(toZurichDate("2026-10-25T00:59:59.999Z")).toBe("2026-10-25");
    expect(toZurichHour("2026-10-25T00:59:59.999Z")).toBe(2);
    expect(toZurichDate("2026-10-25T01:00:00.000Z")).toBe("2026-10-25");
    expect(toZurichHour("2026-10-25T01:00:00.000Z")).toBe(2);
    expect(toZurichDate("2026-10-25T02:00:00.000Z")).toBe("2026-10-25");
    expect(toZurichHour("2026-10-25T02:00:00.000Z")).toBe(3);
  });
});
