import { describe, expect, it } from "vitest";
import { MID_MODEL, MIN_DAYS, NIGHT_MIN_TOKENS, TIPS, coachOf, movedRows, nextStepOf, nightShiftOf, outlierOf, shareAround, subscriptionMultiple, topShareOf } from "./coach";
import { costOf, priceOf } from "../../shared/cost.js";
import { translations } from "./i18n";
import type { DailyRow } from "./series";

const row = (model: string, date: string, input: number, output: number, cache = 0): DailyRow => ({
  date, tool: "claude-code", model, input_tokens: input, output_tokens: output, cache_tokens: cache,
});
const day = (n: number) => `2026-12-${String(n).padStart(2, "0")}`;
/** Five days of heavy top-price use plus a little mid-price use. */
const heavy = [1, 2, 3, 4, 5].flatMap((d) => [
  row("claude-opus-5-5", day(d), 2e5, 6e5, 4e7),
  row("claude-sonnet-5-5", day(d), 1e4, 2e4, 1e6),
]);

describe("coach", () => {
  it("the what-if target has a price rule", () => {
    expect(priceOf(MID_MODEL)).not.toBeNull();
  });

  it("gives no hints on too little data", () => {
    expect(coachOf([row("claude-opus-5-5", day(1), 10, 10)]).enough).toBe(false);
    const c = coachOf([row("claude-opus-5-5", day(1), 1e6, 1e6), row("claude-opus-5-5", day(2), 1e6, 1e6)]);
    expect(c.days).toBeLessThan(MIN_DAYS);
    expect(c.mix).toBeNull();
    expect(c.whatIf).toBeNull();
  });

  it("finds the top-price share and the biggest top model", () => {
    const top = topShareOf(heavy);
    expect(top?.model).toBe("claude-opus-5-5");
    expect(top!.share).toBeGreaterThan(0.9);
    expect(topShareOf([row("claude-sonnet-5-5", day(1), 1e6, 1e6)])?.share).toBe(0);
    expect(topShareOf([row("gpt-unknown", day(1), 1e6, 1e6)])).toBeNull();
  });

  it("the what-if keeps the token total and only moves a share to the mid-price model", () => {
    const sum = (rs: DailyRow[]) => rs.reduce((s, r) => s + r.input_tokens + r.output_tokens + r.cache_tokens, 0);
    const moved = movedRows(heavy);
    expect(sum(moved)).toBeCloseTo(sum(heavy), 0);
    expect(costOf(moved).usd).toBeLessThan(costOf(heavy).usd);
  });

  it("does not move other vendors or mid-price models", () => {
    const other = [row("grok-4.6", day(1), 1e6, 1e6), row("claude-sonnet-5-5", day(1), 1e6, 1e6)];
    expect(movedRows(other)).toEqual(other);
  });

  it("reports savings for heavy top-price use and none when there is no top-price use", () => {
    const c = coachOf(heavy);
    expect(c.enough).toBe(true);
    expect(c.whatIf!.usd).toBeGreaterThan(0);
    expect(c.whatIf!.wh).toBeGreaterThanOrEqual(0);
    const calm = [1, 2, 3, 4].map((d) => row("claude-sonnet-5-5", day(d), 5e6, 5e6, 1e8));
    const c2 = coachOf(calm);
    expect(c2.enough).toBe(true);
    expect(c2.whatIf).toBeNull();
    expect(c2.mix?.topShare).toBe(0);
  });

  it("subscription multiple needs a price", () => {
    expect(subscriptionMultiple(500, 100)).toBe(5);
    expect(subscriptionMultiple(500, 0)).toBeNull();
    expect(subscriptionMultiple(500, -5)).toBeNull();
  });

  it("before and after a date needs enough days on both sides", () => {
    const before = [1, 2, 3].map((d) => row("claude-opus-5-5", day(d), 1e6, 1e6));
    const after = [10, 11, 12].map((d) => row("claude-sonnet-5-5", day(d), 1e6, 1e6));
    const r = shareAround([...before, ...after], day(8));
    expect(r!.before).toBe(1);
    expect(r!.after).toBe(0);
    expect(shareAround(before, day(8))).toBeNull();
    expect(shareAround([...before, after[0]], day(8))).toBeNull();
  });
});

describe("outlier day", () => {
  const days = (counts: number[]) => counts.map((n, i) => row("claude-opus-5-5", day(i + 1), n / 2, n / 2));
  it("finds the day far above the median and reports the factor", () => {
    const o = outlierOf(days([100_000, 120_000, 90_000, 110_000, 100_000, 900_000]));
    expect(o?.date).toBe(day(6));
    expect(o!.factor).toBeGreaterThan(8);
  });
  it("is null with too few days, evenly spread days, or tiny numbers", () => {
    expect(outlierOf(days([100_000, 900_000, 100_000]))).toBeNull();
    expect(outlierOf(days([100_000, 120_000, 90_000, 110_000, 150_000]))).toBeNull();
    expect(outlierOf(days([100, 120, 90, 110, 100, 900]))).toBeNull();
  });
});

describe("next step", () => {
  it("reads the number of tools: one suggests skills, several suggest splitting up, none gives nothing", () => {
    const r = (tool: string): DailyRow => ({ ...row("claude-opus-5-5", day(1), 10, 10), tool });
    expect(nextStepOf([r("claude-code")])).toEqual({ tools: 1, next: "skills" });
    expect(nextStepOf([r("claude-code"), r("codex")])).toEqual({ tools: 2, next: "agents" });
    expect(nextStepOf([{ ...r("codex"), input_tokens: 0, output_tokens: 0, cache_tokens: 9 }])).toBeNull();
  });
});

describe("night shift", () => {
  it("reports share when at least 20% of hourly tokens fall between 22:00 and 06:00", () => {
    const res = nightShiftOf([
      { hour: 10, tokens: 70_000 },
      { hour: 22, tokens: 20_000 },
      { hour: 5, tokens: 10_000 },
    ]);
    expect(res).toEqual({ share: 0.3, nightTokens: 30_000, totalTokens: 100_000 });
  });

  it("treats hours 21 and 6 as daytime and hours 22 and 5 as night", () => {
    const dayOnly = nightShiftOf([
      { hour: 6, tokens: 50_000 },
      { hour: 21, tokens: 50_000 },
    ]);
    expect(dayOnly).toBeNull();

    const boundaryNight = nightShiftOf([
      { hour: 6, tokens: 80_000 },
      { hour: 22, tokens: 10_000 },
      { hour: 5, tokens: 10_000 },
    ]);
    expect(boundaryNight).toEqual({ share: 0.2, nightTokens: 20_000, totalTokens: 100_000 });
  });

  it("is null below the share or token threshold and ignores invalid slots", () => {
    expect(nightShiftOf([{ hour: 12, tokens: 85_000 }, { hour: 23, tokens: 15_000 }])).toBeNull();
    expect(nightShiftOf([{ hour: 23, tokens: NIGHT_MIN_TOKENS - 1 }])).toBeNull();
    expect(
      nightShiftOf([
        { hour: -1, tokens: 500_000 },
        { hour: 24, tokens: 500_000 },
        { hour: 1.5, tokens: 500_000 },
        { hour: 0, tokens: Number.NaN },
        { hour: 2, tokens: 0 },
        { hour: 14, tokens: 100_000 },
      ]),
    ).toBeNull();
  });
});

describe("coach tips", () => {
  it("every tip has a source link, check date, and non-empty DE/EN text and steps", () => {
    for (const tip of TIPS) {
      expect(tip.link).toMatch(/^https:\/\//);
      expect(tip.checked).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      for (const lang of ["de", "en"] as const) {
        const entry = translations[lang].coach.tips[tip.id];
        expect(entry).toBeDefined();
        expect(entry.title.length).toBeGreaterThan(0);
        expect(entry.text.length).toBeGreaterThan(0);
        expect(entry.steps.length).toBeGreaterThan(0);
      }
    }
  });
});
