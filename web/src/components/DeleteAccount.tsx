import { useState } from "react";
import { translations, type Lang } from "../i18n";

type Props = {
  lang: Lang;
  deleting: boolean;
  onDelete: () => void;
};

/** Two-step self-service deletion: first click only reveals the confirmation. */
export function DeleteAccount({ lang, deleting, onDelete }: Props) {
  const t = translations[lang];
  const [confirming, setConfirming] = useState(false);
  return (
    <section className="card delete-account-card" aria-label={t.deleteTitle}>
      <h2>{t.deleteTitle}</h2>
      <p className="muted">{t.deleteIntro}</p>
      {!confirming ? (
        <button type="button" className="btn btn-secondary" onClick={() => setConfirming(true)}>
          {t.deleteStart}
        </button>
      ) : (
        <div className="alert alert-error" role="alertdialog" aria-live="assertive">
          <p>{t.deleteConfirmText}</p>
          <button type="button" className="btn btn-secondary" disabled={deleting} onClick={onDelete}>
            {deleting ? t.deleteWorking : t.deleteConfirm}
          </button>{" "}
          <button type="button" className="btn btn-secondary" disabled={deleting} onClick={() => setConfirming(false)}>
            {t.deleteCancel}
          </button>
        </div>
      )}
    </section>
  );
}
