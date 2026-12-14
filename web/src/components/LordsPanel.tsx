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
  const [info, setInfo] = useState(false);
  useEffect(() => {
    if (!popped) return;
    const id = setTimeout(() => setPopped(null), 900);
    return () => clearTimeout(id);
  }, [popped]);
  return (
    <section className="card lords" data-tour="lords" aria-label={t.awardsTitle}>
      <div className="lords-head">
        <h2 className="lords-title">{t.topLordsTitle}</h2>
        <button
          type="button"
          className="lords-info-btn"
          aria-expanded={info}
          aria-controls="lords-info"
          aria-label={t.awardsInfoLabel}
          title={t.awardsInfoLabel}
          onClick={() => setInfo((v) => !v)}
        >
          i
        </button>
      </div>
      {info && (
        <div id="lords-info" className="lords-info">
          <p className="muted">{t.awardsHelp}</p>
          <ul>
            {LORD_RANK.map((title) => (
              <li key={title}>
                <LordBadge title={title} lang={lang} />
                <span className="muted">{t.lordRanges[title]}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <ul className="lords-grid">
        {LORD_RANK.map((title) => {
          const lord = lords.find((l) => l.title === title);
          const mine = lord?.user_id === currentUserId;
          const name = lord ? (mine ? t.awardYou : lord.username ?? t.unknownUser) : t.awardNobody;
          return (
            <li key={title} className={`lord-tile lord-tile-${title} ${mine && lord?.equipped ? "lord-tile-equipped" : ""} ${popped === title ? "lord-tile-pop" : ""}`}>
              <LordBadge title={title} lang={lang} />
              <span className="lord-who">
                {lord?.username && /^[A-Za-z0-9-]+$/.test(lord.username) ? (
                  <a
                    className="lord-holder lord-holder-link"
                    href={`https://github.com/${lord.username}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={t.awardsOnGitHub(lord.username)}
                  >
                    {name}
                  </a>
                ) : (
                  <strong className="lord-holder">{name}</strong>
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
              </span>
              {lord && (
                <span className="lord-score">
                  <span className="lord-score-num">{formatExactTokens(lord.total_tokens, lang)}</span>
                  <span className="lord-score-unit">TOKENS</span>
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
