import { useState, type CSSProperties } from "react";
import { translations, type Lang } from "../i18n";
import { logPaths, type OS } from "../os";
import { TOOL_LABELS } from "./UsageChart";

const OSES: OS[] = ["linux", "mac", "windows"];

type Props = { lang: Lang; os: OS; onChangeOs: (os: OS) => void };

/**
 * Animated picture of the file window of the visitor's system: where to type the path and which button to press.
 * It is only an illustration (aria-hidden); the same steps are written out as a list below it.
 */
export function OsDialog({ lang, os, onChangeOs }: Props) {
  const t = translations[lang];
  const d = t.tour.dialog;
  const [tool, setTool] = useState("claude-code");
  const paths = logPaths(os);
  const path = (paths.find((p) => p.tool === tool) ?? paths[0]).path;
  const folder = path.split(/[\\/]/).pop() ?? path;

  return (
    <div className="osdlg-wrap">
      <div className="tour-chips">
        <div className="segmented" role="radiogroup" aria-label={t.tutorial.osLabel}>
          {OSES.map((o) => (
            <button key={o} type="button" role="radio" aria-checked={os === o} className={`seg-btn ${os === o ? "seg-btn-active" : ""}`} onClick={() => onChangeOs(o)}>
              {t.tutorial.osNames[o]}
            </button>
          ))}
        </div>
        <div className="segmented" role="radiogroup" aria-label={d.toolLabel}>
          {paths.map((p) => (
            <button key={p.tool} type="button" role="radio" aria-checked={tool === p.tool} className={`seg-btn ${tool === p.tool ? "seg-btn-active" : ""}`} onClick={() => setTool(p.tool)}>
              {TOOL_LABELS[p.tool] ?? p.tool}
            </button>
          ))}
        </div>
      </div>

      <div className={`osdlg osdlg-${os}`} aria-hidden="true" key={`${os}|${path}`}>
        <div className="osdlg-title">
          <span className="osdlg-dots"><i /><i /><i /></span>
          <span>{d.windowTitle[os]}</span>
        </div>
        <div className="osdlg-bar">
          <span className="osdlg-label">{d.pathLabel[os]}</span>
          <span className="osdlg-path">
            <span className="osdlg-typed" style={{ "--n": path.length } as CSSProperties}>{path}</span>
            <i className="osdlg-caret" />
          </span>
        </div>
        <ul className="osdlg-list">
          <li className="osdlg-row osdlg-hit"><span className="osdlg-folder" />{folder}</li>
          <li className="osdlg-row"><span className="osdlg-folder" /><span className="osdlg-ghost" style={{ width: "34%" }} /></li>
          <li className="osdlg-row"><span className="osdlg-folder" /><span className="osdlg-ghost" style={{ width: "22%" }} /></li>
        </ul>
        <div className="osdlg-foot">
          <span className="osdlg-btn">{d.cancel[os]}</span>
          <span className="osdlg-btn osdlg-btn-main">{d.button[os]}</span>
        </div>
        <svg className="osdlg-cursor" viewBox="0 0 16 20" width="18" height="22">
          <path d="M1 1v15l4-4 3 6 3-1.5-3-5.8h6z" fill="#111" stroke="#fff" strokeWidth="1.2" strokeLinejoin="round" />
        </svg>
      </div>

      <ol className="osdlg-steps">
        {d.hints[os].map((x) => <li key={x}>{x}</li>)}
      </ol>
      <p className="muted osdlg-note">{d.chromeNote}</p>
    </div>
  );
}
