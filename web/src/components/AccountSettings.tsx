import { translations, type Lang } from "../i18n";
import { formatExactTokens } from "./UsageChart";
import type { Lord } from "../lords";
import { DeleteAccount } from "./DeleteAccount";
import { LordBadge, LordMarks } from "./LordBadge";
import type { Visibility } from "./LeaderboardPage";
import { Modal } from "./Modal";
import { MAX_SUBSCRIPTIONS, SUBSCRIPTIONS, normalizeSubscriptions, toggleSubscription, type SubscriptionId } from "../subscriptions";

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
  subscriptions?: string[];
  savingSubscriptions?: boolean;
  onChangeSubscriptions?: (next: SubscriptionId[]) => void;
  connections: ConnectionsStatus;
  /** Titles this user holds right now, the highest first. */
  titles: Lord[];
  exporting: boolean;
  exportFailed: boolean;
  onExport: (kind: "json" | "csv") => void;
  deleting: boolean;
  onDelete: () => void;
};

export function AccountSettings(p: Props) {
  const t = translations[p.lang];
  const vis: Visibility = p.visibility === "private" || p.visibility === "connections" ? p.visibility : "public";
  const subs = normalizeSubscriptions(p.subscriptions);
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
        <LordMarks lords={p.titles} lang={p.lang} />
      </div>

      <h3 className="day-h">{t.settingsTitlesTitle}</h3>
      {p.titles.length === 0 ? (
        <p className="muted settings-help">{t.settingsNoTitle}</p>
      ) : (
        <>
          <ul className="settings-titles">
            {p.titles.map((l) => (
              <li key={l.title}>
                <LordBadge title={l.title} lang={p.lang} worn={l.equipped} amount={formatExactTokens(l.total_tokens, p.lang)} />
              </li>
            ))}
          </ul>
          <p className="muted settings-help">{t.settingsTitlesHelp}</p>
        </>
      )}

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

      {p.onChangeSubscriptions && (
        <>
          <h3 className="day-h">{t.settingsSubscriptionsTitle}</h3>
          <div className="settings-subs" role="group" aria-label={t.settingsSubscriptionsTitle}>
            {SUBSCRIPTIONS.map((s) => {
              const on = subs.includes(s.id);
              const disabled = Boolean(p.savingSubscriptions) || (!on && subs.length >= MAX_SUBSCRIPTIONS);
              return (
                <button
                  key={s.id}
                  type="button"
                  aria-pressed={on}
                  className={`seg-btn settings-sub-btn ${on ? "seg-btn-active" : ""}`}
                  disabled={disabled}
                  onClick={() => p.onChangeSubscriptions?.(toggleSubscription(subs, s.id))}
                >
                  {s.label}
                </button>
              );
            })}
          </div>
          <p className="muted settings-help">{t.settingsSubscriptionsHelp}</p>
        </>
      )}

      <h3 className="day-h">{t.exportTitle}</h3>
      <p className="muted settings-help">{t.exportHelp}</p>
      <div className="settings-export">
        <button type="button" className="btn btn-secondary" disabled={p.exporting} onClick={() => p.onExport("json")}>
          {p.exporting ? t.exportBusy : t.exportJson}
        </button>
        <button type="button" className="btn btn-secondary" disabled={p.exporting} onClick={() => p.onExport("csv")}>
          {t.exportCsv}
        </button>
      </div>
      {p.exportFailed && <p className="muted settings-help" role="alert">{t.exportFailed}</p>}

      <details className="settings-danger">
        <summary>{t.deleteTitle}</summary>
        <DeleteAccount lang={p.lang} deleting={p.deleting} onDelete={p.onDelete} />
      </details>
    </Modal>
  );
}
