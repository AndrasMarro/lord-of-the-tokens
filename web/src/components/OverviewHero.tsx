import { costOf, formatUsd } from "../../../shared/cost.js";
import { ecoFigures, ecoOf } from "../eco";
import { formatAgo, formatLongDate, numberLocale, translations, type Lang } from "../i18n";
import { useAnimatedNumber } from "../motion";
import { formatExactTokens } from "../format";

type Props = {
  lang: Lang;
  demoMode: boolean;
  rangeLabel: string;
  totalTokens: number;
  todayTokens: number;
  activeDays: number;
  totalDays: number;
  cost: ReturnType<typeof costOf>;
  eco: ReturnType<typeof ecoOf>;
  realtimeLive: boolean;
  staleAt: number | null;
  lastSynced: Date | null;
  lastUpload: Date | null;
  newestDay: string | null;
  queued: number;
  onOpenCost: () => void;
  onOpenEco: () => void;
};

/**
 * Primary overview telemetry card. Isolating `useAnimatedNumber` here prevents
 * 60fps number animations from re-rendering the entire App tree.
 */
export function OverviewHero({
  lang,
  demoMode,
  rangeLabel,
  totalTokens,
  todayTokens,
  activeDays,
  totalDays,
  cost,
  eco,
  realtimeLive,
  staleAt,
  lastSynced,
  lastUpload,
  newestDay,
  queued,
  onOpenCost,
  onOpenEco,
}: Props) {
  const t = translations[lang];
  const animatedTotal = useAnimatedNumber(totalTokens, 540);
  const animatedToday = useAnimatedNumber(todayTokens, 440);
  const animatedActiveDays = useAnimatedNumber(activeDays, 360);
  const activePct = Math.round((activeDays / Math.max(1, totalDays)) * 100);
  const ecoText = eco.lines.length > 0 ? ecoFigures(eco, lang) : null;

  return (
    <section className="card telemetry-hero">
      <div className="telemetry-primary">
        <div className="telemetry-head">
          <span className="telemetry-label">{t.kpiRange(rangeLabel)}</span>
          <div className="live-status">
            <span className={`live-dot ${realtimeLive ? "live-dot-on" : ""}`} aria-hidden="true" />
            <span>
              {staleAt
                ? t.staleLabel(formatAgo(new Date(staleAt), lang))
                : realtimeLive
                  ? t.liveLabel
                  : t.autoRefreshLabel}
            </span>
            {lastSynced && !staleAt && (
              <span className="live-time">
                · {t.checkedLabel} {lastSynced.toLocaleTimeString(numberLocale(lang))}
              </span>
            )}
          </div>
        </div>
        <div className="telemetry-figure-row">
          <span className="telemetry-hero-value">{formatExactTokens(animatedTotal, lang)}</span>
          <span className="telemetry-unit">{t.tokensUnit}</span>
        </div>
        {!demoMode && (
          <p className="telemetry-fresh muted">
            {lastUpload && `${t.freshLastUpload(formatAgo(lastUpload, lang))} `}
            {newestDay && `${t.freshNewestDay(formatLongDate(newestDay, lang))} `}
            {t.freshHint}
          </p>
        )}
        {queued > 0 && <p className="telemetry-fresh">{t.queuedNote(queued)}</p>}
      </div>

      <div className="telemetry-side">
        <div className="telemetry-cell">
          <span className="telemetry-label">{t.kpiToday}</span>
          <span className={`telemetry-sub-value ${todayTokens > 0 ? "telemetry-sub-value-live" : ""}`}>
            {formatExactTokens(animatedToday, lang)}
          </span>
        </div>
        <div className="telemetry-cell">
          <div className="telemetry-cell-head">
            <span className="telemetry-label">{t.kpiActiveDays}</span>
            <span className="telemetry-active-val">
              {animatedActiveDays}
              <span className="telemetry-active-denom"> / {totalDays}</span>
            </span>
          </div>
          <div className="telemetry-progress" aria-hidden="true">
            <div className="telemetry-progress-fill" style={{ width: `${activePct}%` }} />
          </div>
        </div>
        {cost.pricedTokens > 0 && (
          <button type="button" className="telemetry-cell telemetry-cell-btn" title={t.cost.kpiHint} onClick={onOpenCost}>
            <span className="telemetry-label">{t.kpiValue}</span>
            <span className="telemetry-sub-value telemetry-sub-gold">≈ {formatUsd(cost.usd, numberLocale(lang))}</span>
          </button>
        )}
        {ecoText && (
          <button type="button" className="telemetry-cell telemetry-cell-btn" title={t.eco.kpiHint} onClick={onOpenEco}>
            <span className="telemetry-label">{t.kpiFootprint}</span>
            <span className="telemetry-sub-value telemetry-sub-gold telemetry-sub-small">
              {ecoText.energy} · {ecoText.water} · {ecoText.co2}
            </span>
          </button>
        )}
      </div>
    </section>
  );
}
