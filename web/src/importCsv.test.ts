import { describe, expect, it } from "vitest";
import { parseUsageCsv } from "./importCsv";

describe("parseUsageCsv", () => {
  it("sums rows per day and model, defaults to perplexity, accepts API column names and quotes", () => {
    const csv = [
      "Date,Model,Prompt Tokens,Completion Tokens",
      '2026-12-01,"sonar-pro",100,20',
      "2026-12-01,sonar-pro,50,5",
      "2026-12-02,sonar,10,1",
    ].join("\n");
    expect(parseUsageCsv(csv)).toEqual({
      rows: [
        { date: "2026-12-01", tool: "perplexity", model: "sonar-pro", input_tokens: 150, output_tokens: 25, cache_tokens: 0 },
        { date: "2026-12-02", tool: "perplexity", model: "sonar", input_tokens: 10, output_tokens: 1, cache_tokens: 0 },
      ],
      skipped: 0,
    });
  });

  it("supports semicolons, a tool column, cache, a BOM and ISO timestamps (Swiss date)", () => {
    const csv = "﻿date;tool;model;input_tokens;output_tokens;cache_tokens\r\n2026-12-01T23:30:00Z;grok;grok-4;1;2;3\r\n";
    expect(parseUsageCsv(csv).rows).toEqual([
      { date: "2026-12-02", tool: "grok", model: "grok-4", input_tokens: 1, output_tokens: 2, cache_tokens: 3 },
    ]);
  });

  it("skips bad rows and unknown tools instead of guessing, and needs the four main columns", () => {
    const csv = ["date,model,input_tokens,output_tokens,tool", "x,m,1,2,", "2026-12-01,,1,2,", "2026-12-01,m,-1,2,", "2026-12-01,m,1,2,chatgpt", "2026-12-01,m,1,2,"].join("\n");
    const r = parseUsageCsv(csv);
    expect(r.rows).toHaveLength(1);
    expect(r.skipped).toBe(4);
    expect(parseUsageCsv("date,model\n2026-12-01,m")).toEqual({ rows: [], skipped: 1 });
    expect(parseUsageCsv("")).toEqual({ rows: [], skipped: 0 });
  });
});
