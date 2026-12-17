import { useState } from "react";
import type { NightHour } from "../coach";
import { translations, type Lang } from "../i18n";
import type { DailyRow } from "../series";
import { CoachAdvisorTab } from "./CoachAdvisorTab";
import { CoachSaveTab } from "./CoachSaveTab";
import { CoachToolsTab } from "./CoachToolsTab";
import { Modal } from "./Modal";
import "../eco.css";
import "../coach.css";

type Props = {
  lang: Lang;
  open: boolean;
  /** Rows of the last 30 days, all tools. The Coach does not follow the range switch. */
  rows: DailyRow[];
  /** Today in Zurich time, for the "I tried it" marker. */
  today: string;
  /** Opens the day view of a date (the outlier card). */
  onSelectDay?: (date: string) => void;
  /** Loads the owner's hourly counters on demand for the night-shift observation. */
  loadHours?: () => Promise<NightHour[]>;
  onClose: () => void;
};

/** Coach (beta): hints on saving, read from the counters of the last 30 days. See coach.ts for the rules. */
export function CoachModal({ lang, open, rows, today, onSelectDay, loadHours, onClose }: Props) {
  const t = translations[lang];
  const c = t.coach;
  const [tab, setTab] = useState<"save" | "tools" | "advisor">("save");
  const [copied, setCopied] = useState("");
  const copy = (line: string) => {
    navigator.clipboard?.writeText(line).then(() => {
      setCopied(line);
      setTimeout(() => setCopied((cur) => (cur === line ? "" : cur)), 1500);
    }, () => {});
  };

  return (
    <Modal open={open} onClose={onClose} title={c.title} closeLabel={t.modalClose} wide>
      <div className="segmented coach-tabs" role="tablist">
        {(["save", "tools", "advisor"] as const).map((id) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} className={`seg-btn ${tab === id ? "seg-btn-active" : ""}`} onClick={() => setTab(id)}>
            {id === "save" ? c.tabSave : id === "tools" ? c.tabTools : c.tabAdvisor}
          </button>
        ))}
      </div>

      {tab === "advisor" ? (
        <CoachAdvisorTab c={c} lang={lang} today={today} copied={copied} copy={copy} />
      ) : tab === "tools" ? (
        <CoachToolsTab c={c} copied={copied} copy={copy} />
      ) : (
        <CoachSaveTab
          c={c}
          lang={lang}
          open={open}
          rows={rows}
          today={today}
          onSelectDay={onSelectDay}
          loadHours={loadHours}
          onOpenTools={() => setTab("tools")}
        />
      )}
    </Modal>
  );
}
