import { describe, expect, it } from "vitest";
import { translations } from "./i18n";
import { CONFIG_TEMPLATES, PLAYBOOK, PLAYBOOK_CHECKED, ROUTER_GUIDES, ROUTING_SNIPPET, STALE_DAYS, advise, buildCopyPrompt, isStale } from "./playbook";

describe("playbook & advisor", () => {
  it("resolves every playbook task with matching entry and flags", () => {
    for (const p of PLAYBOOK) {
      const res = advise({ task: p.id, privacy: "normal", urgency: "now", hardware: "cloud", quality: "balanced" });
      expect(res.entry.id).toBe(p.id);
    }

    const sensitiveCloud = advise({ task: "code-feature", privacy: "sensitive", urgency: "batch", hardware: "cloud", quality: "max" });
    expect(sensitiveCloud.flags).toContain("prefer-local");
    expect(sensitiveCloud.flags).toContain("check-hardware");
    expect(sensitiveCloud.flags).toContain("verify-quality");
    expect(sensitiveCloud.flags).not.toContain("use-batch");

    const batchCloud = advise({ task: "text-bulk", privacy: "normal", urgency: "batch", hardware: "cloud", quality: "balanced" });
    expect(batchCloud.flags).toContain("use-batch");
  });

  it("builds non-empty DE and EN copyable prompts including the task label", () => {
    const de = buildCopyPrompt({ task: "bugfix", privacy: "normal", urgency: "now", hardware: "cloud", quality: "max" }, "de", "Schwerer Fehler");
    const en = buildCopyPrompt({ task: "bugfix", privacy: "sensitive", urgency: "batch", hardware: "local-gpu", quality: "balanced" }, "en", "Hard bug");
    expect(de).toContain("Schwerer Fehler");
    expect(en).toContain("Hard bug");
    expect(en).toContain("sensitive data");
  });

  it("gives every playbook entry, router guide, and template valid sources and DE/EN copy", () => {
    expect(PLAYBOOK).toHaveLength(12);
    expect(PLAYBOOK_CHECKED).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    for (const entry of PLAYBOOK) {
      expect(entry.link).toMatch(/^https:\/\//);
      expect(entry.checked).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(entry.tools.length).toBeGreaterThan(0);
      for (const lang of ["de", "en"] as const) {
        const txt = translations[lang].coach.advisor.entries[entry.id];
        expect(txt.title.length).toBeGreaterThan(0);
        expect(txt.way.length).toBeGreaterThan(0);
        expect(txt.cost.length).toBeGreaterThan(0);
        expect(txt.limits.length).toBeGreaterThan(0);
      }
    }
    for (const rg of ROUTER_GUIDES) {
      expect(rg.link).toMatch(/^https:\/\//);
      expect(rg.checked).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
    expect(ROUTING_SNIPPET.de.length).toBeGreaterThan(20);
    expect(ROUTING_SNIPPET.en.length).toBeGreaterThan(20);
    expect(CONFIG_TEMPLATES.length).toBeGreaterThan(0);
  });

  it("flags entries older than 90 days as stale and ignores invalid dates", () => {
    expect(STALE_DAYS).toBe(90);
    expect(isStale("2026-01-01", "2026-04-01")).toBe(false); // exactly 90 days
    expect(isStale("2026-01-01", "2026-04-02")).toBe(true); // 91 days
    expect(isStale("2026-12-16", "2026-12-16")).toBe(false);
    expect(isStale("2026-12-20", "2026-12-16")).toBe(false);
    expect(isStale("invalid", "2026-12-16")).toBe(false);
  });
});
