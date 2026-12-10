import { translations, type Lang } from "../i18n";
import { DeleteAccount } from "./DeleteAccount";
import { Modal } from "./Modal";

type Props = {
  lang: Lang;
  open: boolean;
  onClose: () => void;
  displayName: string;
  avatarUrl: string | null;
  visibility: "private" | "public" | undefined;
  savingVisibility: boolean;
  onToggleVisibility: () => void;
  deleting: boolean;
  onDelete: () => void;
};

export function AccountSettings(p: Props) {
  const t = translations[p.lang];
  const vis = p.visibility === "private" ? "private" : "public";

  return (
    <Modal open={p.open} onClose={p.onClose} title={t.settingsTitle} closeLabel={t.modalClose}>
      <div className="settings-who">
        {p.avatarUrl ? (
          <img className="avatar" src={p.avatarUrl} alt="" />
        ) : (
          <span className="avatar avatar-fallback" aria-hidden="true">{p.displayName[0]?.toUpperCase()}</span>
        )}
        <span>{t.settingsSignedInAs} <strong>{p.displayName}</strong></span>
      </div>

      <h3 className="day-h">{t.settingsVisibilityTitle}</h3>
      <div className="segmented" role="radiogroup" aria-label={t.settingsVisibilityTitle}>
        {(["public", "private"] as const).map((v) => (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={vis === v}
            className={`seg-btn ${vis === v ? "seg-btn-active" : ""}`}
            disabled={p.savingVisibility}
            onClick={() => vis !== v && p.onToggleVisibility()}
          >
            {v === "public" ? t.visibilityPublic : t.visibilityPrivate}
          </button>
        ))}
      </div>
      <p className="muted settings-help">{vis === "public" ? t.settingsPublicHelp : t.settingsPrivateHelp}</p>

      <details className="settings-danger">
        <summary>{t.deleteTitle}</summary>
        <DeleteAccount lang={p.lang} deleting={p.deleting} onDelete={p.onDelete} />
      </details>
    </Modal>
  );
}
