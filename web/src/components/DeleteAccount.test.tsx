// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DeleteAccount } from "./DeleteAccount";
import { translations } from "../i18n";

afterEach(cleanup);

describe("DeleteAccount", () => {
  it("enforces two-step confirmation: start -> cancel does not delete; start -> confirm calls onDelete once", () => {
    const onDelete = vi.fn();
    render(<DeleteAccount lang="de" deleting={false} onDelete={onDelete} />);

    // Initial state: only start button visible
    expect(screen.getByRole("button", { name: translations.de.deleteStart })).toBeTruthy();
    expect(screen.queryByRole("button", { name: translations.de.deleteConfirm })).toBeNull();
    expect(onDelete).not.toHaveBeenCalled();

    // First click opens confirmation alertdialog
    fireEvent.click(screen.getByRole("button", { name: translations.de.deleteStart }));
    expect(screen.getByRole("alertdialog")).toBeTruthy();
    expect(onDelete).not.toHaveBeenCalled();

    // Cancel returns to initial state without calling onDelete
    fireEvent.click(screen.getByRole("button", { name: translations.de.deleteCancel }));
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(onDelete).not.toHaveBeenCalled();

    // Second round: confirm invokes onDelete
    fireEvent.click(screen.getByRole("button", { name: translations.de.deleteStart }));
    fireEvent.click(screen.getByRole("button", { name: translations.de.deleteConfirm }));
    expect(onDelete).toHaveBeenCalledTimes(1);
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
