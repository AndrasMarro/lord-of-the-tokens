import { useState, type ChangeEvent } from "react";
import { translations, type Lang } from "../i18n";

type SyncPanelProps = {
  lang: Lang;
  syncToken: string | null;
  creatingToken: boolean;
  loginCommand: string;
  copied: boolean;
  importing: boolean;
  importStatus: string | null;
  onCreateToken: () => void;
  onCopyCommand: () => void;
  onFolderPicked: (e: ChangeEvent<HTMLInputElement>) => void;
};

export function SyncPanel({
  lang,
  syncToken,
  creatingToken,
  loginCommand,
  copied,
  importing,
  importStatus,
  onCreateToken,
  onCopyCommand,
  onFolderPicked,
}: SyncPanelProps) {
  const [tab, setTab] = useState<"auto" | "manual">("auto");
  const t = translations[lang];

  return (
    <section className="card sync-card">
      <div className="sync-header">
        <div>
          <h2>{t.syncTitle}</h2>
          <p className="muted">{t.syncSubtitle}</p>
        </div>
        <div className="segmented" role="tablist" aria-label={t.syncMethodAriaLabel}>
          <button
            role="tab"
            aria-selected={tab === "auto"}
            className={`seg-btn ${tab === "auto" ? "seg-btn-active" : ""}`}
            onClick={() => setTab("auto")}
          >
            {t.syncTabAuto}
          </button>
          <button
            role="tab"
            aria-selected={tab === "manual"}
            className={`seg-btn ${tab === "manual" ? "seg-btn-active" : ""}`}
            onClick={() => setTab("manual")}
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

          {syncToken && (
            <div className="token-reveal" role="status">
              <p className="token-warning">{t.tokenOneTimeWarning}</p>
              <pre className="code-block">{loginCommand}</pre>
              <button className="btn btn-secondary" onClick={onCopyCommand}>
                {copied ? t.copiedCommand : t.copyCommand}
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="sync-body">
          <div className="sync-row">
            <p className="muted">
              {t.folderDescPrefix} <code>.claude/projects</code>,{" "}
              <code>.gemini/antigravity/brain</code> {t.folderDescOr}{" "}
              <code>.codex/sessions</code> {t.folderDescSuffix}
            </p>
            <label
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
          </div>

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
        </div>
      )}
    </section>
  );
}
