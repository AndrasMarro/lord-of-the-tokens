import { translations, type Lang } from "../i18n";
import { DeleteAccount } from "./DeleteAccount";
import type { Visibility } from "./LeaderboardPage";
import { Modal } from "./Modal";

export type ConnectionsStatus = { state: "idle" | "syncing" | "rate" | "error"; count: number | null };

type Props = {
  lang: Lang;
  open: boolean;
  onClose: () => void;
  displayName: string;
  avatarUrl: string | null;
  visibility: Visibility | undefined;
  savingVisibility: boolean;
  onChangeVisibility: (v: Visibility) => void;
  connections: ConnectionsStatus;
  deleting: boolean;
  onDelete: () => void;
};

export function AccountSettings(p: Props) {
  const t = translations[p.lang];
  const vis: Visibility = p.visibility === "private" || p.visibility === "connections" ? p.visibility : "public";
  const label = { public: t.visibilityPublic, connections: t.visibilityConnections, private: t.visibilityPrivate };
  const help = { public: t.settingsPublicHelp, connections: t.settingsConnectionsHelp, private: t.settingsPrivateHelp };
  const status =
    vis !== "connections"
      ? null
      : p.connections.state === "syncing"
        ? t.connectionsSyncing
        : p.connections.state === "rate"
          ? t.connectionsRate
          : p.connections.state === "error"
            ? t.connectionsFailed
            : p.connections.count !== null
              ? t.connectionsCount(p.connections.count)
              : null;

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
        {(["public", "connections", "private"] as const).map((v) => (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={vis === v}
            className={`seg-btn ${vis === v ? "seg-btn-active" : ""}`}
            disabled={p.savingVisibility}
            onClick={() => vis !== v && p.onChangeVisibility(v)}
          >
            {label[v]}
          </button>
        ))}
      </div>
      <p className="muted settings-help">{help[vis]}</p>
      {status && <p className="muted settings-help" role="status">{status}</p>}

      <details className="settings-danger">
        <summary>{t.deleteTitle}</summary>
        <DeleteAccount lang={p.lang} deleting={p.deleting} onDelete={p.onDelete} />
      </details>
    </Modal>
  );
}
