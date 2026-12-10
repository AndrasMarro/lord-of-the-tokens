import { translations, type Lang } from "../i18n";
import { LORD_RANK, type Lord, type LordTitle } from "../lords";
import { LordBadge } from "./LordBadge";
import { formatExactTokens } from "./UsageChart";

type Props = {
  lang: Lang;
  lords: Lord[];
  currentUserId: string;
  saving: boolean;
  /** null takes the title off. */
  onEquip: (title: LordTitle | null) => void;
};

/** Who holds which title right now, and the equip button for the ones you hold yourself. */
export function LordsPanel({ lang, lords, currentUserId, saving, onEquip }: Props) {
  const t = translations[lang];
  return (
    <section className="card lords" data-tour="lords" aria-label={t.awardsTitle}>
      <h2 className="lords-title">{t.topLordsTitle}</h2>
      <p className="muted lords-help">{t.awardsHelp}</p>
      <ul className="lords-grid">
        {LORD_RANK.map((title) => {
          const lord = lords.find((l) => l.title === title);
          const mine = lord?.user_id === currentUserId;
          return (
            <li key={title} className={`lord-tile ${mine && lord?.equipped ? "lord-tile-equipped" : ""}`}>
              <LordBadge title={title} lang={lang} />
              <span className="muted lord-range">{t.lordRanges[title]}</span>
              <strong className="lord-holder">
                {lord ? (mine ? t.awardYou : lord.username ?? t.unknownUser) : t.awardNobody}
              </strong>
              {lord && <span className="lord-score">{formatExactTokens(lord.total_tokens, lang)}</span>}
              {mine && lord && (
                <button
                  type="button"
                  className="btn btn-secondary btn-xs"
                  disabled={saving}
                  aria-pressed={lord.equipped}
                  onClick={() => onEquip(lord.equipped ? null : title)}
                >
                  {lord.equipped ? t.awardUnequip : t.awardEquip}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
