import { useEffect, useState } from "react";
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
  // The title that was just put on: it pops once, so the click feels like it did something.
  const [popped, setPopped] = useState<LordTitle | null>(null);
  useEffect(() => {
    if (!popped) return;
    const id = setTimeout(() => setPopped(null), 900);
    return () => clearTimeout(id);
  }, [popped]);
  return (
    <section className="card lords" data-tour="lords" aria-label={t.awardsTitle}>
      <h2 className="lords-title">{t.topLordsTitle}</h2>
      <p className="muted lords-help">{t.awardsHelp}</p>
      <ul className="lords-grid">
        {LORD_RANK.map((title) => {
          const lord = lords.find((l) => l.title === title);
          const mine = lord?.user_id === currentUserId;
          return (
            <li key={title} className={`lord-tile lord-tile-${title} ${mine && lord?.equipped ? "lord-tile-equipped" : ""} ${popped === title ? "lord-tile-pop" : ""}`}>
              <LordBadge title={title} lang={lang} />
              <span className="muted lord-range">{t.lordRanges[title]}</span>
              <strong className="lord-holder">
                {lord ? (mine ? t.awardYou : lord.username ?? t.unknownUser) : t.awardNobody}
              </strong>
              {lord && (
                <span className="lord-score">
                  <span className="lord-score-num">{formatExactTokens(lord.total_tokens, lang)}</span>
                  <span className="lord-score-unit">TOKENS</span>
                </span>
              )}
              {mine && lord && (
                <button
                  type="button"
                  className={`btn btn-xs ${lord.equipped ? "btn-equipped" : "btn-secondary"}`}
                  disabled={saving}
                  aria-pressed={lord.equipped}
                  onClick={() => {
                    if (!lord.equipped) setPopped(title);
                    onEquip(lord.equipped ? null : title);
                  }}
                >
                  {lord.equipped ? (
                    <>
                      <span className="eq-on">✓ {t.awardEquipped}</span>
                      <span className="eq-off">{t.awardUnequip}</span>
                    </>
                  ) : (
                    t.awardEquip
                  )}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
