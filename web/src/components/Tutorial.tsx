import { useState, type ChangeEvent } from "react";
import { translations, type Lang } from "../i18n";
import { cliCommand, logPaths, type OS } from "../os";
import { Modal } from "./Modal";
import "../sync.css";
import { TOOL_LABELS } from "../format";

type Props = {
  lang: Lang;
  open: boolean;
  onClose: () => void;
  os: OS;
  detectedOS: OS;
  onChangeOs: (os: OS) => void;
  importing: boolean;
  importStatus: string | null;
  onFolderPicked: (e: ChangeEvent<HTMLInputElement>) => void;
  syncToken: string | null;
  creatingToken: boolean;
  onCreateToken: () => void;
  loginCommand: string;
  copied: boolean;
  onCopyCommand: () => void;
  onStartTour: () => void;
};

const STEPS = 5;
const OSES: OS[] = ["linux", "mac", "windows"];

function Body(p: Props) {
  const t = translations[p.lang].tutorial;
  const [step, setStep] = useState(0);
  const last = step === STEPS - 1;

  return (
    <div className="tut">
      <div className="tut-progress" role="group" aria-label={t.stepOf(step + 1, STEPS)}>
        {Array.from({ length: STEPS }, (_, i) => (
          <button
            key={i}
            type="button"
            className={`tut-dot ${i === step ? "tut-dot-on" : i < step ? "tut-dot-done" : ""}`}
            aria-label={t.stepOf(i + 1, STEPS)}
            aria-current={i === step ? "step" : undefined}
            onClick={() => setStep(i)}
          />
        ))}
        <span className="muted tut-count">{t.stepOf(step + 1, STEPS)}</span>
      </div>

      {(step === 2 || step === 3) && (
        <div className="tut-os">
          <span className="muted">{t.osLabel}:</span>
          <div className="segmented" role="radiogroup" aria-label={t.osLabel}>
            {OSES.map((o) => (
              <button
                key={o}
                type="button"
                role="radio"
                aria-checked={p.os === o}
                className={`seg-btn ${p.os === o ? "seg-btn-active" : ""}`}
                onClick={() => p.onChangeOs(o)}
              >
                {t.osNames[o]}
              </button>
            ))}
          </div>
          {p.os === p.detectedOS && <span className="muted tut-detected">{t.osDetected}</span>}
        </div>
      )}

      {step === 0 && (
        <section className="tut-video-slide">
          <h3 className="day-h">{t.videoTitle}</h3>
          <button type="button" className="tut-video" onClick={p.onStartTour}>
            <span className="tut-video-play" aria-hidden="true">
              <svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z" /></svg>
            </span>
            <span className="tut-video-name">{translations[p.lang].tour.start}</span>
            <span className="tut-video-meta">{t.videoMeta}</span>
          </button>
          <p className="muted">{translations[p.lang].tour.startHint}</p>
        </section>
      )}

      {step === 1 && (
        <section>
          <h3 className="day-h">{t.intro.title}</h3>
          <ol className="tut-points">
            {t.intro.points.map((x) => <li key={x}>{x}</li>)}
          </ol>
          <h3 className="day-h">{t.intro.scoreTitle}</h3>
          <p>{t.intro.scoreText}</p>
        </section>
      )}

      {step === 2 && (
        <section>
          <h3 className="day-h">{t.upload.title}</h3>
          <p>{t.upload.intro}</p>
          <p className="muted">{t.upload.pathsLabel}</p>
          <ul className="tut-paths">
            {logPaths(p.os).map((x) => (
              <li key={x.tool}>
                <span>{TOOL_LABELS[x.tool] ?? x.tool}</span>
                <code>{x.path}</code>
              </li>
            ))}
          </ul>
          <p className="muted">{t.upload.hidden[p.os]}</p>
          <label className={`btn btn-primary${p.importing ? " is-disabled" : ""}`}>
            {p.importing ? t.upload.picking : t.upload.pick}
            <input
              type="file"
              multiple
              disabled={p.importing}
              onChange={p.onFolderPicked}
              style={{ display: "none" }}
              {...({ webkitdirectory: "", directory: "" } as Record<string, string>)}
            />
          </label>
          {p.importStatus && <p className="sync-status" role="status">{p.importStatus}</p>}
          <p className="muted">{t.upload.repeat}</p>
        </section>
      )}

      {step === 3 && (
        <section>
          <h3 className="day-h">{t.auto.title}</h3>
          <p>{t.auto.intro}</p>
          <h4 className="tut-sub">{t.auto.whatTitle}</h4>
          <ul className="tut-what">
            {t.auto.what[p.os].map((x) => <li key={x}>{x}</li>)}
          </ul>
          <button className="btn btn-primary" onClick={p.onCreateToken} disabled={p.creatingToken}>
            {p.creatingToken ? t.auto.creating : t.auto.create}
          </button>
          {p.syncToken && (
            <div className="token-reveal" role="status">
              <p className="token-warning">{t.auto.tokenNote}</p>
              <pre className="code-block">{p.loginCommand}</pre>
              <button className="btn btn-secondary" onClick={p.onCopyCommand}>
                {p.copied ? t.auto.copied : t.auto.copy}
              </button>
            </div>
          )}
          <h4 className="tut-sub">{t.auto.laterTitle}</h4>
          <ul className="tut-later">
            {([["report", t.auto.laterReport], ["sync --dry-run", t.auto.laterDry], ["status", t.auto.laterStatus], ["init", t.auto.laterInit]] as const).map(([sub, what]) => (
              <li key={sub}>
                <code>{cliCommand(p.os, sub)}</code>
                <span className="muted">{what}</span>
              </li>
            ))}
          </ul>
          <details className="tut-issue">
            <summary>{t.auto.removeTitle}</summary>
            <ol>
              {t.auto.remove[p.os].map((x) => <li key={x}>{x}</li>)}
            </ol>
          </details>
        </section>
      )}

      {step === 4 && (
        <section>
          <h3 className="day-h">{t.issues.title}</h3>
          {t.issues.items.map((it) => (
            <details key={it.q} className="tut-issue">
              <summary>{it.q}</summary>
              <p>{it.a}</p>
            </details>
          ))}
        </section>
      )}

      <div className="tut-nav">
        {!last && <button className="btn btn-ghost" onClick={p.onClose}>{t.skip}</button>}
        <span className="tut-nav-spacer" />
        {step > 0 && <button className="btn btn-secondary" onClick={() => setStep(step - 1)}>{t.back}</button>}
        {last ? (
          <button className="btn btn-primary" onClick={p.onClose}>{t.done}</button>
        ) : (
          <button className="btn btn-primary" onClick={() => setStep(step + 1)}>{t.next}</button>
        )}
      </div>
    </div>
  );
}

export function Tutorial(p: Props) {
  const t = translations[p.lang];
  return (
    <Modal open={p.open} onClose={p.onClose} title={t.tutorial.title} closeLabel={t.modalClose}>
      <Body {...p} />
    </Modal>
  );
}
