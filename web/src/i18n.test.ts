import { describe, expect, it } from "vitest";
import { formatAgo, formatLongDate, formatShortDate, numberLocale, translations } from "./i18n";

describe("i18n translations", () => {
  it("keeps identical keys in German and English with non-empty values", () => {
    const deKeys = Object.keys(translations.de).sort();
    const enKeys = Object.keys(translations.en).sort();
    expect(enKeys).toEqual(deKeys);

    for (const key of deKeys) {
      const deVal = translations.de[key as keyof typeof translations.de];
      const enVal = translations.en[key as keyof typeof translations.en];
      expect(typeof enVal).toBe(typeof deVal);
      if (typeof deVal === "string" && typeof enVal === "string") {
        expect(deVal.length).toBeGreaterThan(0);
        expect(enVal.length).toBeGreaterThan(0);
      }
    }

    expect(translations.en.chartPointLabel("10 Dec 2026", "1,234")).toBe(
      "10 Dec 2026 · 1,234 tokens"
    );
    expect(translations.de.chartPointLabel("10. Dez 2026", "1.234")).toBe(
      "10. Dez 2026 · 1.234 Tokens"
    );
  });

  it("formats calendar dates in European day-first notation without timezone drift", () => {
    expect(formatShortDate("2026-11-15", "en")).toBe("15 Nov");
    expect(formatShortDate("2026-11-15", "de")).toBe("15. Nov");
    expect(formatLongDate("2026-11-15", "en")).toBe("15 Nov 2026");
    expect(formatLongDate("2026-11-15", "de")).toBe("15. Nov 2026");

    expect(formatShortDate("2026-03-04", "de")).toBe("4. Mär");
    expect(formatShortDate("2026-05-09", "de")).toBe("9. Mai");
    expect(formatShortDate("2026-10-01", "de")).toBe("1. Okt");
    expect(formatLongDate("2026-12-31", "de")).toBe("31. Dez 2026");
    expect(formatShortDate("invalid", "en")).toBe("invalid");
  });

  it("maps number locales properly", () => {
    expect(numberLocale("de")).toBe("de-DE");
    expect(numberLocale("en")).toBe("en-US");
  });
});

describe("formatAgo", () => {
  const now = new Date("2026-12-10T12:00:00Z");
  it("says minutes, hours and days in both languages", () => {
    expect(formatAgo(new Date("2026-12-10T11:55:00Z"), "en", now)).toBe("5 minutes ago");
    expect(formatAgo(new Date("2026-12-10T09:00:00Z"), "en", now)).toBe("3 hours ago");
    expect(formatAgo(new Date("2026-12-07T12:00:00Z"), "en", now)).toBe("3 days ago");
    expect(formatAgo(new Date("2026-12-10T11:55:00Z"), "de", now)).toBe("vor 5 Minuten");
  });
});
