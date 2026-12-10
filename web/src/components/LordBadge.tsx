import { translations, type Lang } from "../i18n";
import type { LordTitle } from "../lords";
import "../lords.css";

/** Crown plus title; the tooltip says what it takes to hold it. */
export function LordBadge({ title, lang }: { title: LordTitle; lang: Lang }) {
  const t = translations[lang];
  return (
    <span className={`lord-badge lord-badge-${title}`} title={t.lordRanges[title]}>
      <svg viewBox="0 0 16 16" aria-hidden="true">
        <path d="M1 4l3.5 3.5L8 2l3.5 5.5L15 4l-1.5 7.5h-11zM2.5 12.75h11v1.5h-11z" />
      </svg>
      {t.lordTitles[title]}
    </span>
  );
}
