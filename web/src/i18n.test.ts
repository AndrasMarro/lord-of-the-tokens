import { describe, expect, it } from "vitest";
import { COACH_TOOLS } from "./coachTools";
import { COACH_COLORS } from "./components/CoachIcon";
import { formatAgo, formatLongDate, formatShortDate, numberLocale, translations } from "./i18n";
import { IMPRINT, imprintReady } from "./imprint";
import { WORLD_USAGE } from "./worldUsage";

function checkTreeParity(de: unknown, en: unknown, path: string) {
  expect(typeof en, `type mismatch at ${path}`).toBe(typeof de);
  if (typeof de === "string" && typeof en === "string") {
    expect(de.trim().length, `empty DE string at ${path}`).toBeGreaterThan(0);
    expect(en.trim().length, `empty EN string at ${path}`).toBeGreaterThan(0);
    return;
  }
  if (Array.isArray(de) && Array.isArray(en)) {
    expect(en.length, `array length mismatch at ${path}`).toBe(de.length);
    for (let i = 0; i < de.length; i++) checkTreeParity(de[i], en[i], `${path}[${i}]`);
    return;
  }
  if (de && en && typeof de === "object" && typeof en === "object") {
    const deKeys = Object.keys(de).sort();
    const enKeys = Object.keys(en).sort();
    expect(enKeys, `object keys mismatch at ${path}`).toEqual(deKeys);
    for (const k of deKeys) {
      checkTreeParity((de as Record<string, unknown>)[k], (en as Record<string, unknown>)[k], `${path}.${k}`);
    }
  }
}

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

  it("recursively keeps identical nested keys, array lengths, and non-empty strings in DE and EN", () => {
    checkTreeParity(translations.de, translations.en, "translations");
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

describe("static config integrity", () => {
  it("every COACH_TOOLS entry has a valid link, colour, and complete DE/EN copy", () => {
    expect(COACH_TOOLS.length).toBeGreaterThan(0);
    for (const tool of COACH_TOOLS) {
      expect(tool.link).toMatch(/^https:\/\//);
      expect(COACH_COLORS[tool.id], `missing COACH_COLORS for ${tool.id}`).toMatch(/^#/);
      for (const lang of ["de", "en"] as const) {
        const txt = translations[lang].coach.tools[tool.id];
        expect(txt, `missing ${lang} coach.tools.${tool.id}`).toBeDefined();
        expect(txt.name.length).toBeGreaterThan(0);
        expect(txt.text.length).toBeGreaterThan(0);
        if (tool.tokenNote) expect(txt.tokens && txt.tokens.length > 0).toBe(true);
      }
    }
  });

  it("imprintReady only turns true when both operator name and email are set", () => {
    expect(imprintReady()).toBe(Boolean(IMPRINT.name.trim() && IMPRINT.email.trim()));
  });

  it("WORLD_USAGE has a valid source date, URL, and positive token entries", () => {
    expect(WORLD_USAGE.url).toMatch(/^https:\/\//);
    expect(WORLD_USAGE.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(WORLD_USAGE.models.length).toBeGreaterThan(0);
    for (const m of WORLD_USAGE.models) {
      expect(m.model.length).toBeGreaterThan(0);
      expect(m.tokens).toBeGreaterThan(0);
    }
  });
});

describe("privacy and auto-sync copy accuracy", () => {
  it("discloses IndexedDB folder handles and the last-upload timestamp in both languages", () => {
    const de = translations.de.privacySections.find((s) => s.heading === "Browser-Speicher")?.paragraphs.join(" ") ?? "";
    const en = translations.en.privacySections.find((s) => s.heading === "Browser storage")?.paragraphs.join(" ") ?? "";
    expect(de).toMatch(/IndexedDB/);
    expect(de).toMatch(/Upload/);
    expect(en).toMatch(/IndexedDB/);
    expect(en).toMatch(/upload/);
  });

  it("limits the 60s background sync to Linux/macOS", () => {
    expect(translations.de.autoSyncDesc).toMatch(/Linux\/macOS/);
    expect(translations.en.autoSyncDesc).toMatch(/Linux\/macOS/);
  });
});
