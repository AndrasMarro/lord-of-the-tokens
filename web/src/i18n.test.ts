import { describe, expect, it } from "vitest";
import { numberLocale, translations } from "./i18n";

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

    expect(translations.en.chartPointLabel("2026-12-10", "1,234")).toBe(
      "2026-12-10 · 1,234 tokens"
    );
    expect(translations.de.chartPointLabel("2026-12-10", "1.234")).toBe(
      "2026-12-10 · 1.234 Tokens"
    );
  });

  it("maps number locales properly", () => {
    expect(numberLocale("de")).toBe("de-DE");
    expect(numberLocale("en")).toBe("en-US");
  });
});
