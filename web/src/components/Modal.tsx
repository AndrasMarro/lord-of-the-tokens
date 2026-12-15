import { useEffect, useId, useRef, type ReactNode } from "react";

type Props = {
  open: boolean;
  onClose: () => void;
  title: string;
  closeLabel: string;
  /** Roomier dialog for content with columns or charts. */
  wide?: boolean;
  children: ReactNode;
};

/**
 * Native <dialog>: the browser gives us the focus trap, Esc, the backdrop and
 * inert background. Children are only mounted while open, so inner state resets.
 */
export function Modal({ open, onClose, title, closeLabel, wide, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className={wide ? "modal modal-wide" : "modal"}
      aria-labelledby={titleId}
      // React passes a nested dialog's close event on to this one's onClose; only react to our own, so Esc or a click on
      // the backdrop closes the top dialog and the one below stays.
      onClose={(e) => e.target === e.currentTarget && onClose()}
      // The dialog has no padding, so a click on itself is a click on the backdrop.
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      {open && (
        <div className="modal-body">
          <div className="modal-head">
            <h2 id={titleId}>{title}</h2>
            <button type="button" className="modal-close" aria-label={closeLabel} onClick={onClose}>
              ×
            </button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}
