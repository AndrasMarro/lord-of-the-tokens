import { formatSpan, type LimitReading } from "../limits";
import { numberLocale, translations, type Lang } from "../i18n";

type Props = { lang: Lang; reading: LimitReading; now?: number };

/** Codex limits as read from the last folder import, with their age. Claude Code's limits are only in the terminal. */
export function LimitsCard({ lang, reading, now = Date.now() }: Props) {
  const t = translations[lang].limits;
  const nowSec = now / 1000;
  const clock = (sec: number) =>
    new Intl.DateTimeFormat(numberLocale(lang), { timeZone: "Europe/Zurich", weekday: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(sec * 1000));
  const label = (m: number | null) => (m === 300 ? t.w5h : m === 10080 ? t.wWeek : m === 43200 ? t.w30d : m ? `${m} min` : "–");

  return (
    <section className="card limits-card">
      <div className="limits-head">
        <h3 className="limits-title">{t.title}</h3>
        <span className="muted limits-age">{t.source} · {t.asOf(formatSpan((nowSec * 1000 - reading.updatedAt) / 1000, t.dayUnit))}</span>
      </div>
      <ul className="limits-list">
        {reading.windows.map((w) => {
          const over = w.resetsAt <= nowSec;
          const pct = Math.min(100, Math.max(0, w.usedPct));
          return (
            <li key={w.id} className="limits-row">
              <span className="limits-label">{label(w.minutes)}</span>
              <span className="limits-bar" aria-hidden="true"><span style={{ width: over ? "0%" : `${pct}%` }} className={pct >= 85 ? "limits-hot" : pct >= 60 ? "limits-warm" : ""} /></span>
              <span className="limits-pct">{over ? "–" : `${Math.round(w.usedPct)} %`}</span>
              <span className="muted limits-reset">
                {over ? t.resetWas(clock(w.resetsAt), Math.round(w.usedPct)) : t.resetIn(formatSpan(w.resetsAt - nowSec, t.dayUnit), clock(w.resetsAt))}
              </span>
            </li>
          );
        })}
      </ul>
      <p className="muted limits-hint">{t.hint}</p>
    </section>
  );
}
