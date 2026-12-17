import { useMemo, useState } from "react";
import { translations, type Lang } from "../i18n";
import {
  CONFIG_TEMPLATES,
  PLAYBOOK,
  ROUTER_GUIDES,
  ROUTING_SNIPPET,
  advise,
  buildCopyPrompt,
  isStale,
  type TaskKind,
  type WizardInput,
} from "../playbook";

type CoachCopy = (typeof translations)["en"]["coach"];

function SegmentedField<T extends string>({
  label,
  value,
  options,
  labels,
  onChange,
}: {
  label: string;
  value: T;
  options: readonly T[];
  labels: Record<T, string>;
  onChange: (next: T) => void;
}) {
  return (
    <div className="advisor-field">
      <span>{label}</span>
      <div className="segmented" role="group" aria-label={label}>
        {options.map((v) => (
          <button
            key={v}
            type="button"
            className={`seg-btn ${value === v ? "seg-btn-active" : ""}`}
            onClick={() => onChange(v)}
          >
            {labels[v]}
          </button>
        ))}
      </div>
    </div>
  );
}

function CopyBox({
  code,
  copied,
  copyLabel,
  copiedLabel,
  onCopy,
}: {
  code: string;
  copied: string;
  copyLabel: string;
  copiedLabel: string;
  onCopy: (line: string) => void;
}) {
  return (
    <div className="advisor-copy-box">
      <pre className="advisor-pre">{code}</pre>
      <button type="button" className="coach-btn" onClick={() => onCopy(code)}>
        {copied === code ? copiedLabel : copyLabel}
      </button>
    </div>
  );
}

const DEFAULT_WIZARD: WizardInput = {
  task: "code-feature",
  privacy: "normal",
  urgency: "now",
  hardware: "cloud",
  quality: "balanced",
};

export function CoachAdvisorTab({
  c,
  lang,
  today,
  copied,
  copy,
}: {
  c: CoachCopy;
  lang: Lang;
  today: string;
  copied: string;
  copy: (line: string) => void;
}) {
  const [wizard, setWizard] = useState<WizardInput>(DEFAULT_WIZARD);
  const advice = useMemo(() => advise(wizard), [wizard]);
  const adv = c.advisor;
  const entryText = adv.entries[advice.entry.id];
  const promptText = buildCopyPrompt(wizard, lang, entryText.title);
  const routingCode = ROUTING_SNIPPET[lang];

  return (
    <>
      <p className="muted coach-lead">{adv.lead}</p>
      <div className="advisor-grid">
        <label className="advisor-field">
          <span>{adv.taskLabel}</span>
          <select value={wizard.task} onChange={(e) => setWizard({ ...wizard, task: e.target.value as TaskKind })}>
            {PLAYBOOK.map((p) => (
              <option key={p.id} value={p.id}>{adv.entries[p.id].title}</option>
            ))}
          </select>
        </label>
        <SegmentedField
          label={adv.privacyLabel}
          value={wizard.privacy}
          options={["normal", "sensitive"] as const}
          labels={adv.privacyOptions}
          onChange={(privacy) => setWizard({ ...wizard, privacy })}
        />
        <SegmentedField
          label={adv.urgencyLabel}
          value={wizard.urgency}
          options={["now", "batch"] as const}
          labels={adv.urgencyOptions}
          onChange={(urgency) => setWizard({ ...wizard, urgency })}
        />
        <SegmentedField
          label={adv.hardwareLabel}
          value={wizard.hardware}
          options={["cloud", "local-gpu"] as const}
          labels={adv.hardwareOptions}
          onChange={(hardware) => setWizard({ ...wizard, hardware })}
        />
        <SegmentedField
          label={adv.qualityLabel}
          value={wizard.quality}
          options={["balanced", "max"] as const}
          labels={adv.qualityOptions}
          onChange={(quality) => setWizard({ ...wizard, quality })}
        />
      </div>

      <section className="advisor-result">
        <h3 className="day-h">{adv.resultTitle}: {entryText.title}</h3>
        <p className="advisor-meta">
          <strong>{adv.modelClassLabel}:</strong> {adv.modelClassNames[advice.entry.modelClass]} ·{" "}
          <strong>{adv.toolsLabel}:</strong> {advice.entry.tools.join(", ")}
        </p>
        <p>{entryText.way}</p>
        <p className="muted"><strong>{adv.costLabel}:</strong> {entryText.cost}</p>
        <p className="muted"><strong>{adv.limitsLabel}:</strong> {entryText.limits}</p>
        {advice.flags.length > 0 && (
          <ul className="advisor-flags">
            {advice.flags.map((f) => <li key={f}>{adv.flagLabels[f]}</li>)}
          </ul>
        )}
        <p className="coach-tip-actions">
          <a href={advice.entry.link} target="_blank" rel="noreferrer">{c.sourceLabel} ({c.checkedOn(advice.entry.checked)})</a>
          {isStale(advice.entry.checked, today) && <span className="muted">· {c.staleNote}</span>}
        </p>
      </section>

      <h3 className="day-h">{adv.promptTitle}</h3>
      <p className="muted coach-lead">{adv.promptHint}</p>
      <CopyBox code={promptText} copied={copied} copyLabel={c.toolCopy} copiedLabel={c.toolCopied} onCopy={copy} />

      <details className="coach-steps advisor-catalog">
        <summary>{adv.catalogSummary}</summary>
        <ul className="advisor-list">
          {PLAYBOOK.map((item) => {
            const txt = adv.entries[item.id];
            return (
              <li key={item.id}>
                <strong>{txt.title}</strong> ({adv.modelClassNames[item.modelClass]} · {item.tools.join(", ")}): {txt.way}{" "}
                <a href={item.link} target="_blank" rel="noreferrer">{c.checkedOn(item.checked)}</a>
              </li>
            );
          })}
        </ul>
      </details>

      <h3 className="day-h">{adv.templatesTitle}</h3>
      <div className="advisor-templates">
        <div className="advisor-tpl">
          <p className="muted">{adv.templates.routing}</p>
          <CopyBox code={routingCode} copied={copied} copyLabel={c.toolCopy} copiedLabel={c.toolCopied} onCopy={copy} />
        </div>
        {CONFIG_TEMPLATES.map((tpl) => (
          <div key={tpl.id} className="advisor-tpl">
            <p className="muted">{adv.templates[tpl.id]}</p>
            <CopyBox code={tpl.code} copied={copied} copyLabel={c.toolCopy} copiedLabel={c.toolCopied} onCopy={copy} />
          </div>
        ))}
      </div>

      <h3 className="day-h">{adv.routersTitle}</h3>
      <p className="muted coach-lead">{adv.routersLead}</p>
      <ul className="advisor-routers">
        {ROUTER_GUIDES.map((rg) => (
          <li key={rg.id}>
            <strong>{adv.routers[rg.id].name}:</strong> {adv.routers[rg.id].text}{" "}
            <a href={rg.link} target="_blank" rel="noreferrer">{c.sourceLabel} ({c.checkedOn(rg.checked)})</a>
          </li>
        ))}
      </ul>
      <p className="muted day-note">{adv.privacyNote}</p>
    </>
  );
}
