import { windowLabel } from "../../../shared/limits.js";
import { formatSpan, type LimitReading } from "../limits";
import { numberLocale, translations, type Lang } from "../i18n";

type Props = { lang: Lang; reading: LimitReading; now?: number };

/** Codex limits as read from the last folder import, with their age. Claude Code's limits are only in the terminal. */
export function LimitsCard({ lang, reading, now = Date.now() }: Props) {
  const t = translations[lang].limits;
  const locale = numberLocale(lang);
  const nowSec = now / 1000;
  const clock = (sec: number) =>
    new Intl.DateTimeFormat(locale, { timeZone: "Europe/Zurich", weekday: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(sec * 1000));
  const sessionSpan = (startMs: number, endMs: number) => {
    const day = new Intl.DateTimeFormat(locale, { timeZone: "Europe/Zurich", day: "2-digit", month: "short" }).format(new Date(startMs));
    const hm = new Intl.DateTimeFormat(locale, { timeZone: "Europe/Zurich", hour: "2-digit", minute: "2-digit" });
    return `${day}, ${hm.format(new Date(startMs))}–${hm.format(new Date(endMs))}`;
  };
  const label = (m: number | null) => (m ? windowLabel(m, t.dayWord, t.wWeek) : "–");
  const plan = reading.planType ? reading.planType.charAt(0).toUpperCase() + reading.planType.slice(1) : null;
  const fmtDelta = (v: number) => `+${v.toLocaleString(locale, { maximumFractionDigits: 1 })} %`;

  return (
    <section className="card limits-card">
      <div className="limits-head">
        <h3 className="limits-title">{t.title}{plan ? ` · ${plan}` : ""}</h3>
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
      {reading.sessions && reading.sessions.length > 0 && (
        <div className="limits-sessions">
          <h4 className="limits-sub">{t.sessionsTitle}</h4>
          <ul className="limits-session-list">
            {reading.sessions.map((s) => (
              <li key={`${s.startedAt}-${s.endedAt}`} className="limits-session-row">
                <span className="muted">{sessionSpan(s.startedAt, s.endedAt)}</span>
                <span className="limits-session-deltas">
                  {s.windows.map((w) => (
                    <span key={w.id} className="limits-delta-pill">{label(w.minutes)} {fmtDelta(w.usedPct)}</span>
                  ))}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <p className="muted limits-hint">{t.hint}</p>
    </section>
  );
}
