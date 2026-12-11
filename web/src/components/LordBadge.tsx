import type { ReactNode } from "react";
import { translations, type Lang } from "../i18n";
import { LORD_RANK, type Lord, type LordTitle } from "../lords";
import "../lords.css";

/** One emblem per title: sun, star, moon and, for the top one, the crown. */
const EMBLEM: Record<LordTitle, ReactNode> = {
  day: (
    <>
      <circle cx="8" cy="8" r="3" />
      <path d="M8 1.2v2M8 12.8v2M1.2 8h2M12.8 8h2M3.2 3.2l1.4 1.4M11.4 11.4l1.4 1.4M12.8 3.2l-1.4 1.4M4.6 11.4l-1.4 1.4" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
    </>
  ),
  week: <path d="M8 1l2.1 4.6 5 .5-3.8 3.4 1.1 4.9L8 12 3.6 14.4l1.1-4.9L.9 6.1l5-.5z" />,
  month: <path d="M12.6 10A5.6 5.6 0 0 1 6 3.4 5.6 5.6 0 1 0 12.6 10z" />,
  tokens: <path d="M1 4l3.5 3.5L8 2l3.5 5.5L15 4l-1.5 7.5h-11zM2.5 12.75h11v1.5h-11z" />,
};

type BadgeProps = {
  title: LordTitle;
  lang: Lang;
  /** The holder chose to wear this title: it gets a ring. */
  worn?: boolean;
  /** Token score to show after the name, already formatted. */
  amount?: string;
};

/** Emblem plus title; the tooltip says what it takes to hold it. */
export function LordBadge({ title, lang, worn = false, amount }: BadgeProps) {
  const t = translations[lang];
  return (
    <span className={`lord-badge lord-badge-${title} ${worn ? "lord-badge-worn" : ""}`} title={t.lordRanges[title]}>
      <svg viewBox="0 0 16 16" aria-hidden="true">{EMBLEM[title]}</svg>
      {t.lordTitles[title]}
      {worn && <span className="lord-badge-check" aria-label={t.awardEquipped}>✓</span>}
      {amount && <span className="lord-badge-amt">{amount}</span>}
    </span>
  );
}

/** The mark next to a name: the emblem of the highest title this person holds (crown, moon, star or sun). */
export function LordMark({ title, label }: { title: LordTitle; label: string }) {
  return (
    <svg className={`lord-mark lord-mark-${title}`} viewBox="0 0 16 16" role="img" aria-label={label}>
      <title>{label}</title>
      {EMBLEM[title]}
    </svg>
  );
}

/**
 * Every title a person holds as a row of emblems, the highest on the left (crown, moon, star, sun).
 * The one they wear gets a ring. Someone with three titles shows three marks, not only the crown.
 */
export function LordMarks({ lords, lang }: { lords: Lord[]; lang: Lang }) {
  const t = translations[lang];
  const held = [...lords].sort((a, b) => LORD_RANK.indexOf(a.title) - LORD_RANK.indexOf(b.title));
  if (held.length === 0) return null;
  return (
    <span className="lord-marks">
      {held.map((l) => (
        <span key={l.title} className={`lord-marks-item ${l.equipped ? "lord-marks-worn" : ""}`}>
          <LordMark title={l.title} label={`${t.lordTitles[l.title]}${l.equipped ? ` (${t.awardEquipped})` : ""}`} />
        </span>
      ))}
    </span>
  );
}
