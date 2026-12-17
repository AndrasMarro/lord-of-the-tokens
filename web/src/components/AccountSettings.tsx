import { useState, type ReactNode } from "react";
import { translations, type Lang } from "../i18n";
import { detectedSubscription, toolSummaries } from "../accountTools";
import { formatCompactTokens, formatExactTokens, TOOL_LABELS } from "../format";
import type { Lord } from "../lords";
import type { DailyRow } from "../series";
import type { ToolResult } from "../useAccountActions";
import { Avatar } from "./Avatar";
import { ToolName } from "./Brand";
import { CoachIcon, accentOf } from "./CoachIcon";
import { DeleteAccount } from "./DeleteAccount";
import { LordBadge, LordMarks } from "./LordBadge";
import type { Visibility } from "./LeaderboardPage";
import { Modal } from "./Modal";
import "../coach.css";
import { MAX_SUBSCRIPTIONS, SUBSCRIPTIONS, normalizeSubscriptions, subscriptionLabel, toggleSubscription, type SubscriptionId } from "../subscriptions";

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
  /** Plan type read from logs (Codex plan_type); shown as a suggestion, never set without a click. */
  planType?: string;
  /** Loaded daily rows and stopped tools for the per-AI data card. */
  rows?: DailyRow[];
  blockedTools?: string[];
  toolsRange?: string;
  /** Tool currently being deleted, and the last result. */
  busyTool?: string | null;
  toolResult?: ToolResult | null;
  onDeleteTool?: (tool: string) => void;
  onAllowTool?: (tool: string) => void;
  connections: ConnectionsStatus;
  /** Titles this user holds right now, the highest first. */
  titles: Lord[];
  exporting: boolean;
  exportFailed: boolean;
  onExport: (kind: "json" | "csv") => void;
  deleting: boolean;
  onDelete: () => void;
};

/** A settings card in the look of the Coach cards: coloured top edge, icon tile and a small caps heading. */
function Card({ id, title, wide, count, children }: { id: string; title: string; wide?: boolean; count?: number; children: ReactNode }) {
  return (
    <section className={`settings-card${wide ? " settings-card-wide" : ""}`} style={accentOf(id)}>
      <h3 className="coach-card-h">
        <CoachIcon id={id} size={26} />
        {title}
        {count !== undefined && <span className="coach-kind-count">{count}</span>}
      </h3>
      {children}
    </section>
  );
}

export function AccountSettings(p: Props) {
  const [confirmTool, setConfirmTool] = useState<string | null>(null);
  const t = translations[p.lang];
  const vis: Visibility = p.visibility === "private" || p.visibility === "connections" ? p.visibility : "public";
  const subs = normalizeSubscriptions(p.subscriptions);
  const detected = detectedSubscription(p.planType);
  const detectedPlan = detected ? { id: detected.id, label: subscriptionLabel(detected.id), source: detected.source } : null;
  const tools = p.rows ? toolSummaries(p.rows, p.blockedTools) : undefined;
  const toolStatus = !p.toolResult
    ? null
    : p.toolResult.kind === "deleted"
      ? t.toolDeleted(TOOL_LABELS[p.toolResult.tool] ?? p.toolResult.tool, p.toolResult.rows)
      : t.toolAllowed(TOOL_LABELS[p.toolResult.tool] ?? p.toolResult.tool);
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
    <Modal open={p.open} onClose={p.onClose} title={t.settingsTitle} closeLabel={t.modalClose} wide>
      <div className="settings-grid">
        <section className="settings-card settings-card-wide" style={accentOf("acctProfile")}>
          <div className="settings-who">
            <Avatar url={p.avatarUrl} name={p.displayName} size="lg" />
            <div className="settings-who-text">
              <span className="settings-who-label">{t.settingsSignedInAs}</span>
              <strong className="settings-who-name">{p.displayName}</strong>
            </div>
            <LordMarks lords={p.titles} lang={p.lang} />
          </div>
          <div className="settings-titles-block">
            <h4 className="coach-card-h">{t.settingsTitlesTitle}</h4>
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
          </div>
        </section>

        <Card id="acctVisibility" title={t.settingsVisibilityTitle}>
          <div className="settings-choices" role="radiogroup" aria-label={t.settingsVisibilityTitle}>
            {(["public", "connections", "private"] as const).map((v) => (
              <button
                key={v}
                type="button"
                role="radio"
                aria-checked={vis === v}
                className="settings-choice"
                disabled={p.savingVisibility}
                onClick={() => vis !== v && p.onChangeVisibility(v)}
              >
                <strong>{label[v]}</strong>
                <span>{help[v]}</span>
              </button>
            ))}
          </div>
          {status && <p className="muted settings-help" role="status">{status}</p>}
        </Card>

        {p.onChangeSubscriptions && (
          <Card id="sub" title={t.settingsSubscriptionsTitle}>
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
            {detectedPlan && !subs.includes(detectedPlan.id) && subs.length < MAX_SUBSCRIPTIONS && (
              <p className="settings-detected" role="status">
                <span>{t.settingsDetectedPlan(detectedPlan.label, detectedPlan.source)}</span>
                <button type="button" className="btn btn-secondary btn-xs" disabled={p.savingSubscriptions} onClick={() => p.onChangeSubscriptions?.(toggleSubscription(subs, detectedPlan.id))}>
                  {t.settingsDetectedAccept}
                </button>
              </p>
            )}
          </Card>
        )}

        {tools && (
          <Card id="acctAis" title={t.settingsToolsTitle} wide count={tools.length}>
            {tools.length === 0 ? (
              <p className="muted settings-help">{t.settingsToolsEmpty}</p>
            ) : (
              <>
                <p className="muted settings-help">{t.settingsToolsHelp(p.toolsRange ?? "")}</p>
                <ul className="settings-tools">
                  {tools.map((x) => {
                    const name = TOOL_LABELS[x.tool] ?? x.tool;
                    const busy = p.busyTool === x.tool;
                    return (
                      <li key={x.tool} className={`settings-tool ${x.blocked ? "settings-tool-stopped" : ""}`}>
                        <div className="settings-tool-main">
                          <ToolName tool={x.tool} label={name} link={false} />
                          {x.blocked && <span className="settings-tool-chip">{t.toolStopped}</span>}
                          <span className="muted settings-tool-usage">{x.tokens > 0 ? t.toolUsage(formatCompactTokens(x.tokens), x.days) : ""}</span>
                        </div>
                        {confirmTool === x.tool ? (
                          <div className="settings-tool-confirm alert alert-error" role="alert">
                            <p>{t.toolDeleteConfirm(name)}</p>
                            <div className="settings-tool-actions">
                              <button type="button" className="btn btn-secondary btn-xs" disabled={busy} onClick={() => { p.onDeleteTool?.(x.tool); setConfirmTool(null); }}>{t.toolDeleteYes}</button>
                              <button type="button" className="btn btn-secondary btn-xs" onClick={() => setConfirmTool(null)}>{t.toolDeleteNo}</button>
                            </div>
                          </div>
                        ) : (
                          <div className="settings-tool-actions">
                            {x.blocked ? (
                              <button type="button" className="btn btn-secondary btn-xs" disabled={busy} onClick={() => p.onAllowTool?.(x.tool)}>{t.toolAllow}</button>
                            ) : (
                              <button type="button" className="btn btn-secondary btn-xs" disabled={busy} onClick={() => setConfirmTool(x.tool)}>{busy ? t.toolDeleting : t.toolDelete}</button>
                            )}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
            {toolStatus && <p className="muted settings-help" role="status">{toolStatus}</p>}
          </Card>
        )}

        <Card id="acctExport" title={t.exportTitle} wide>
          <div className="settings-card-row">
            <p className="muted settings-help">{t.exportHelp}</p>
            <div className="settings-export">
              <button type="button" className="btn btn-secondary" disabled={p.exporting} onClick={() => p.onExport("json")}>
                {p.exporting ? t.exportBusy : t.exportJson}
              </button>
              <button type="button" className="btn btn-secondary" disabled={p.exporting} onClick={() => p.onExport("csv")}>
                {t.exportCsv}
              </button>
            </div>
          </div>
          {p.exportFailed && <p className="muted settings-help" role="alert">{t.exportFailed}</p>}
        </Card>

        <details className="settings-card settings-card-wide settings-danger" style={accentOf("acctDanger")}>
          <summary className="coach-card-h">
            <CoachIcon id="acctDanger" size={26} />
            {t.deleteTitle}
          </summary>
          <DeleteAccount lang={p.lang} deleting={p.deleting} onDelete={p.onDelete} />
        </details>
      </div>
    </Modal>
  );
}
