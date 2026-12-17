import { COACH_TOOLS } from "../coachTools";
import { translations } from "../i18n";
import { CoachIcon, accentOf } from "./CoachIcon";

type CoachCopy = (typeof translations)["en"]["coach"];

export function CoachToolsTab({
  c,
  copied,
  copy,
}: {
  c: CoachCopy;
  copied: string;
  copy: (line: string) => void;
}) {
  return (
    <>
      <p className="muted coach-lead">{c.toolsLead}</p>
      {(["skill", "mcp"] as const).map((kind) => (
        <section key={kind}>
          <h3 className="day-h coach-kind">
            {c.toolKind[kind]} <span className="coach-kind-count">{COACH_TOOLS.filter((x) => x.kind === kind).length}</span>
          </h3>
          <ul className="coach-tips coach-tools">
            {COACH_TOOLS.filter((x) => x.kind === kind).map((tool) => {
              const text = c.tools[tool.id];
              return (
                <li key={tool.id} className="coach-tip" style={accentOf(tool.id)}>
                  <div className="coach-tip-top">
                    <CoachIcon id={tool.id} />
                    <h4 className="coach-tip-title">{text.name}</h4>
                  </div>
                  <p className="coach-tip-text">{text.text}</p>
                  {text.tokens && (
                    <p className="coach-tip-text muted">
                      <strong>{c.toolTokens}:</strong> {text.tokens}
                    </p>
                  )}
                  {tool.install.map((line) => (
                    <div key={line} className="coach-install">
                      <code>{line}</code>
                      <button type="button" className="coach-btn" onClick={() => copy(line)}>
                        {copied === line ? c.toolCopied : c.toolCopy}
                      </button>
                    </div>
                  ))}
                  {text.installHint && <p className="coach-tip-text muted">{text.installHint}</p>}
                  <p className="coach-tip-actions">
                    <a href={tool.link} target="_blank" rel="noreferrer">{c.toolSource}</a>
                  </p>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      <p className="muted day-note">{c.toolsConnectors}</p>
      <p className="muted day-note">{c.toolsDisclaimer}</p>
    </>
  );
}
