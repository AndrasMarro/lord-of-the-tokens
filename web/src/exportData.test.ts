import { describe, expect, it } from "vitest";
import { dailyCsv, exportJson } from "./exportData";

const row = { date: "2026-12-10", tool: "claude-code", model: "claude-opus-5-5", input_tokens: 1, output_tokens: 2, cache_tokens: 3 };

describe("export", () => {
  it("writes a header and one line per row", () => {
    expect(dailyCsv([row])).toBe("date,tool,model,input_tokens,output_tokens,cache_tokens\n2026-12-10,claude-code,claude-opus-5-5,1,2,3\n");
    expect(dailyCsv([])).toBe("date,tool,model,input_tokens,output_tokens,cache_tokens\n");
  });

  it("quotes commas and quotes, and defuses spreadsheet formulas", () => {
    const csv = dailyCsv([{ ...row, model: 'a,"b"' }, { ...row, model: "=HYPERLINK(1)" }]);
    expect(csv).toContain('"a,""b"""');
    expect(csv).toContain("'=HYPERLINK(1)");
  });

  it("puts profile, daily and hourly counters into one JSON", () => {
    const json = JSON.parse(exportJson({ username: "alex", visibility: "public" }, [row], [{ date: "2026-12-10", hour: 9, tool: "codex", model: "m", tokens: 5 }], new Date("2026-12-10T10:00:00Z")));
    expect(json.exportedAt).toBe("2026-12-10T10:00:00.000Z");
    expect(json.profile).toEqual({ username: "alex", visibility: "public" });
    expect(json.daily).toHaveLength(1);
    expect(json.hourly[0].hour).toBe(9);
  });
});
