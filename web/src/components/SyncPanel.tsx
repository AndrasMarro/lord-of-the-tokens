import type { ChangeEvent, ReactNode } from "react";
import { canRememberFolders } from "../folderMemory";
import { translations, type Lang } from "../i18n";
import type { OS } from "../os";
import "../sync.css";

export function OsSwitch({ lang, os, onChangeOs }: { lang: Lang; os: OS; onChangeOs: (os: OS) => void }) {
  const t = translations[lang].tutorial;
  return (
    <div className="segmented" role="radiogroup" aria-label={t.osLabel}>
      {(["linux", "mac", "windows"] as const).map((o) => (
        <button key={o} type="button" role="radio" aria-checked={os === o} className={`seg-btn ${os === o ? "seg-btn-active" : ""}`} onClick={() => onChangeOs(o)}>
          {t.osNames[o]}
        </button>
      ))}
    </div>
  );
}

export function TokenReveal(p: {
  warning: string;
  command: string;
  copied: boolean;
  copyLabel: string;
  copiedLabel: string;
  onCopy: () => void;
  children?: ReactNode;
}) {
  return (
    <div className="token-reveal" role="status">
      <p className="token-warning">{p.warning}</p>
      {p.children}
      <pre className="code-block">{p.command}</pre>
      <button className="btn btn-secondary" onClick={p.onCopy}>
        {p.copied ? p.copiedLabel : p.copyLabel}
      </button>
    </div>
  );
}

type SyncPanelProps = {
  lang: Lang;
  expanded: boolean;
  onToggleExpanded: () => void;
  tab: "auto" | "manual";
  onTabChange: (tab: "auto" | "manual") => void;
  syncToken: string | null;
  creatingToken: boolean;
  loginCommand: string;
  os: OS;
  onChangeOs: (os: OS) => void;
  copied: boolean;
  importing: boolean;
  importStatus: string | null;
  onCreateToken: () => void;
  onCopyCommand: () => void;
  onFolderPicked: (e: ChangeEvent<HTMLInputElement>) => void;
  onCsvPicked: (e: ChangeEvent<HTMLInputElement>) => void;
  /** Browser can remember folders (File System Access API). */
  canRemember?: boolean;
  savedFolders: string[];
  onPickRemembered: () => void;
  onRefreshSaved: () => void;
  onForgetFolders: () => void;
};

export function SyncPanel({
  lang,
  expanded,
  onToggleExpanded,
  tab,
  onTabChange,
  syncToken,
  creatingToken,
  loginCommand,
  os,
  onChangeOs,
  copied,
  importing,
  importStatus,
  onCreateToken,
  onCopyCommand,
  onFolderPicked,
  onCsvPicked,
  canRemember = canRememberFolders,
  savedFolders,
  onPickRemembered,
  onRefreshSaved,
  onForgetFolders,
}: SyncPanelProps) {
  const t = translations[lang];

  return (
    <section className={`card sync-bar-shell ${expanded ? "sync-bar-open" : ""}`}>
      <div className="sync-bar">
        <button
          type="button"
          className="sync-bar-trigger"
          aria-expanded={expanded}
          onClick={onToggleExpanded}
        >
          <span className="sync-bar-left">
            <span className="sync-dot" aria-hidden="true" />
            <span className="sync-bar-title">{t.syncTitle}</span>
            <span className="sync-bar-tools">{t.syncSubtitle}</span>
          </span>
          <span className="sync-bar-action">
            <span>{expanded ? t.syncBarActionClose : t.syncBarActionOpen}</span>
            <svg
              className={`sync-chevron ${expanded ? "sync-chevron-open" : ""}`}
              width="14"
              height="14"
              viewBox="0 0 16 16"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M4 6L8 10L12 6"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
        </button>
      </div>

      <div className={`sync-drawer ${expanded ? "sync-drawer-open" : ""}`}>
        <div className="sync-drawer-inner">
          <div className="sync-drawer-head">
            <div className="segmented" role="tablist" aria-label={t.syncMethodAriaLabel}>
              <button
                role="tab"
                aria-selected={tab === "auto"}
                className={`seg-btn ${tab === "auto" ? "seg-btn-active" : ""}`}
                onClick={() => onTabChange("auto")}
              >
                {t.syncTabAuto}
              </button>
              <button
                role="tab"
                aria-selected={tab === "manual"}
                className={`seg-btn ${tab === "manual" ? "seg-btn-active" : ""}`}
                onClick={() => onTabChange("manual")}
              >
                {t.syncTabManual}
              </button>
            </div>
          </div>

          {tab === "auto" ? (
            <div className="sync-body">
              <div className="sync-row">
                <p className="muted">{t.autoSyncDesc}</p>
                <button
                  className="btn btn-primary"
                  onClick={onCreateToken}
                  disabled={creatingToken}
                >
                  {creatingToken ? t.creatingToken : t.createToken}
                </button>
              </div>
              <p className="muted">{t.tokenReplacesOld}</p>

              {syncToken && (
                <TokenReveal
                  warning={t.tokenOneTimeWarning}
                  command={loginCommand}
                  copied={copied}
                  copyLabel={t.copyCommand}
                  copiedLabel={t.copiedCommand}
                  onCopy={onCopyCommand}
                >
                  <OsSwitch lang={lang} os={os} onChangeOs={onChangeOs} />
                </TokenReveal>
              )}
            </div>
          ) : (
            <div className="sync-body">
              <div className="sync-row">
                <p className="muted">
                  {t.folderDescPrefix} <code>.claude/projects</code>,{" "}
                  <code>.gemini/antigravity/brain</code>, <code>.codex/sessions</code>{" "}
                  {t.folderDescOr} <code>.grok/sessions</code> {t.folderDescSuffix}
                </p>
                {canRemember ? (
                  <button type="button" data-tour="folder" className="btn btn-primary" disabled={importing} onClick={onPickRemembered}>
                    {importing ? t.readingLogs : t.chooseFolder}
                  </button>
                ) : (
                  <label
                    data-tour="folder"
                    className={`btn btn-primary${importing ? " is-disabled" : ""}`}
                  >
                    {importing ? t.readingLogs : t.chooseFolder}
                    <input
                      type="file"
                      multiple
                      disabled={importing}
                      onChange={onFolderPicked}
                      style={{ display: "none" }}
                      {...({ webkitdirectory: "", directory: "" } as Record<string, string>)}
                    />
                  </label>
                )}
              </div>

              {savedFolders.length > 0 && (
                <div className="sync-row folder-saved">
                  <button type="button" className="btn btn-secondary" disabled={importing} onClick={onRefreshSaved}>
                    {t.folderRefresh(savedFolders.length)}
                  </button>
                  <span className="muted folder-saved-names">{t.folderRemembered(savedFolders.join(", "))}</span>
                  <button type="button" className="btn btn-secondary btn-xs" disabled={importing} onClick={onForgetFolders}>
                    {t.folderForget}
                  </button>
                </div>
              )}
              <p className="hint-line">{canRemember ? t.folderRememberHint : t.folderNoRemember}</p>

              {importStatus && (
                <p className="sync-status" role="status">
                  {importStatus}
                </p>
              )}

              <p className="hint-line">
                {t.hiddenFoldersPrefix} Mac <kbd>Cmd</kbd>+<kbd>Shift</kbd>+
                <kbd>.</kbd> · Linux <kbd>Strg</kbd>+<kbd>H</kbd> · Windows{" "}
                <code>%USERPROFILE%\.claude\projects</code>
              </p>

              <details className="csv-import">
                <summary>{t.csvImportTitle}</summary>
                <p className="muted">{t.csvImportText}</p>
                <pre className="code-block">{"date,model,input_tokens,output_tokens\n2026-12-01,sonar-pro,12000,800"}</pre>
                <label className={`btn btn-secondary${importing ? " is-disabled" : ""}`}>
                  {t.csvImportChoose}
                  <input
                    type="file"
                    accept=".csv,text/csv"
                    disabled={importing}
                    onChange={onCsvPicked}
                    style={{ display: "none" }}
                  />
                </label>
              </details>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
