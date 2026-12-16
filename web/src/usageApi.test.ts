import { describe, expect, it } from "vitest";
import { fetchHourlyRows, fetchUsageRows, isNetworkError } from "./usageApi";

describe("isNetworkError", () => {
  it("detects TypeError, offline state, and network failure messages", () => {
    expect(isNetworkError(new TypeError("Failed to fetch"))).toBe(true);
    expect(isNetworkError(new Error("Load failed"))).toBe(true);
    expect(isNetworkError({ message: "NetworkError when attempting to fetch resource" })).toBe(true);
    expect(isNetworkError(new Error("permission denied for table daily_usage"), false)).toBe(true);
    expect(isNetworkError(new Error("permission denied for table daily_usage"), true)).toBe(false);
  });
});

describe("paginated usage fetching", () => {
  function mockClient(pages: Array<{ data: unknown; error: { message: string } | null }>) {
    let call = 0;
    const ranges: Array<[number, number]> = [];
    const chain = {
      select: () => chain,
      gte: () => chain,
      order: () => chain,
      range: (from: number, to: number) => {
        ranges.push([from, to]);
        return Promise.resolve(pages[call++] ?? { data: [], error: null });
      },
    };
    return {
      client: { from: () => chain } as unknown as Parameters<typeof fetchUsageRows>[0],
      ranges,
    };
  }

  it("reads multiple 1,000-row pages until a partial page ends pagination", async () => {
    const page1 = Array.from({ length: 1000 }, (_, i) => ({ date: "2026-12-01", tool: "codex", model: `m${i}`, input_tokens: 1, output_tokens: 1, cache_tokens: 0 }));
    const page2 = [{ date: "2026-12-02", tool: "codex", model: "m-last", input_tokens: 5, output_tokens: 5, cache_tokens: 0 }];
    const { client, ranges } = mockClient([
      { data: page1, error: null },
      { data: page2, error: null },
    ]);

    const res = await fetchUsageRows(client, null);
    expect(res.error).toBeNull();
    expect(res.data).toHaveLength(1001);
    expect(ranges).toEqual([
      [0, 999],
      [1000, 1999],
    ]);
  });

  it("stops immediately and returns error if any page fails", async () => {
    const { client } = mockClient([{ data: null, error: { message: "boom" } }]);
    const res = await fetchHourlyRows(client, "2026-12-01");
    expect(res.data).toBeNull();
    expect(res.error).toEqual({ message: "boom" });
  });
});
