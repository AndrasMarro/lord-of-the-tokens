import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { DeleteAccount } from "./DeleteAccount";
import { translations } from "../i18n";

describe("DeleteAccount", () => {
  it("shows only the start button first, never the final confirmation or a delete call", () => {
    const onDelete = vi.fn();
    const html = renderToStaticMarkup(<DeleteAccount lang="de" deleting={false} onDelete={onDelete} />);
    expect(html).toContain(translations.de.deleteStart);
    expect(html).not.toContain(translations.de.deleteConfirm);
    expect(onDelete).not.toHaveBeenCalled();
  });

  it("has complete texts in both languages", () => {
    for (const lang of ["de", "en"] as const) {
      const t = translations[lang];
      for (const k of ["deleteTitle", "deleteIntro", "deleteStart", "deleteConfirmText", "deleteConfirm", "deleteCancel", "deleteWorking", "deleteDone", "deleteFailed"] as const) {
        expect(t[k].length).toBeGreaterThan(3);
      }
    }
  });
});
