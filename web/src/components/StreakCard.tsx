import { formatLongDate, translations, type Lang } from "../i18n";
import type { SeriesPoint } from "../series";
import { streakOf } from "../streak";
import { formatExactTokens } from "./UsageChart";
import "../streak.css";

/** A small flame. Lit ones glow, the others are embers. */
export function Flame({ lit = true, className = "" }: { lit?: boolean; className?: string }) {
  return (
    <svg className={`flame ${lit ? "flame-on" : "flame-off"} ${className}`} viewBox="0 0 24 24" aria-hidden="true">
      <path className="flame-outer" d="M12 2s.4 3.4-1.8 6C8.2 10.4 6 12.4 6 15.5 6 19 8.7 22 12 22s6-3 6-6.5c0-2.2-1.1-4-2.4-5.3-.3 1.6-1 2.6-2 3.1C14.2 9.5 13.7 5 12 2z" />
      <path className="flame-inner" d="M12 22c-1.7 0-3-1.4-3-3.2 0-1.5.9-2.4 1.7-3.4.5-.6.9-1.3 1-2.2.9.8 3.3 3 3.3 5.6 0 1.8-1.3 3.2-3 3.2z" />
    </svg>
  );
}

/** The daily flame: one lit flame per day with usage over the last 30 days, and the current streak. */
export function StreakCard({ series, lang }: { series: SeriesPoint[]; lang: Lang }) {
  const t = translations[lang].streak;
  const s = streakOf(series);
  const today = series[series.length - 1];
  const message = s.current === 0 ? t.none : s.atRisk ? t.atRisk : t.todayOn;

  return (
    <section className="card streak-card" data-tour="streak" aria-label={t.title}>
      <div className="streak-main">
        <Flame lit={s.current > 0} className={s.current > 0 ? "flame-big flame-flicker" : "flame-big"} />
        <div>
          <p className="streak-count">
            <span className="streak-num">{s.current}{s.capped ? "+" : ""}</span>
            <span className="streak-unit">{t.days(s.current)}</span>
          </p>
          <p className="muted streak-msg">{message}</p>
        </div>
      </div>
      <div className="streak-side">
        <ol className="streak-strip" aria-label={t.stripAria}>
          {series.map((p) => (
            <li
              key={p.date}
              className={`streak-day ${p.tokens > 0 ? "streak-day-on" : ""} ${p === today ? "streak-day-today" : ""}`}
              title={`${formatLongDate(p.date, lang)}: ${p.tokens > 0 ? formatExactTokens(p.tokens, lang) : t.noUsage}`}
            >
              <Flame lit={p.tokens > 0} />
            </li>
          ))}
        </ol>
        <p className="muted streak-best">{t.best(s.longest)}</p>
      </div>
    </section>
  );
}
