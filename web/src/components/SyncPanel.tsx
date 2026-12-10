import { useState, type ChangeEvent } from "react";

type SyncPanelProps = {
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

  return (
    <section className="card sync-card">
      <div className="sync-header">
        <div>
          <h2>Daten synchronisieren</h2>
          <p className="muted">
            Claude Code, Antigravity &amp; Codex – lokal gelesen, nur Tageszahlen.
          </p>
        </div>
        <div className="segmented" role="tablist" aria-label="Sync-Methode">
          <button
            role="tab"
            aria-selected={tab === "auto"}
            className={`seg-btn ${tab === "auto" ? "seg-btn-active" : ""}`}
            onClick={() => setTab("auto")}
          >
            Auto-Sync
          </button>
          <button
            role="tab"
            aria-selected={tab === "manual"}
            className={`seg-btn ${tab === "manual" ? "seg-btn-active" : ""}`}
            onClick={() => setTab("manual")}
          >
            Ordner-Upload
          </button>
        </div>
      </div>

      {tab === "auto" ? (
        <div className="sync-body">
          <div className="sync-row">
            <p className="muted">
              Ein Befehl im Terminal richtet Echtzeit-Hooks (Claude Code) und
              60s-Hintergrund-Sync für alle drei Tools ein.
            </p>
            <button
              className="btn btn-primary"
              onClick={onCreateToken}
              disabled={creatingToken}
            >
              {creatingToken ? "Erzeuge…" : "Sync-Token erzeugen"}
            </button>
          </div>

          {syncToken && (
            <div className="token-reveal" role="status">
              <p className="token-warning">
                Einmalig angezeigt – im Terminal einfügen:
              </p>
              <pre className="code-block">{loginCommand}</pre>
              <button className="btn btn-secondary" onClick={onCopyCommand}>
                {copied ? "Kopiert ✓" : "Befehl kopieren"}
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="sync-body">
          <div className="sync-row">
            <p className="muted">
              Wähle <code>.claude/projects</code>,{" "}
              <code>.gemini/antigravity/brain</code> oder{" "}
              <code>.codex/sessions</code> direkt im Browser.
            </p>
            <label
              className={`btn btn-primary${importing ? " is-disabled" : ""}`}
            >
              {importing ? "Lese Logs…" : "Ordner auswählen"}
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
            Versteckte Ordner anzeigen: Mac <kbd>Cmd</kbd>+<kbd>Shift</kbd>+
            <kbd>.</kbd> · Linux <kbd>Strg</kbd>+<kbd>H</kbd> · Windows{" "}
            <code>%USERPROFILE%\.claude\projects</code>
          </p>
        </div>
      )}
    </section>
  );
}
