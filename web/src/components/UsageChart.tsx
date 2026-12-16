import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import {
  formatCompactTokens,
  formatExactTokens,
  niceCeiling,
  TOOL_LABELS,
} from "../format";
import {
  formatLongDate,
  formatShortDate,
  translations,
  type Lang,
} from "../i18n";
import { prefersReducedMotion } from "../motion";
import type { Granularity, SeriesPoint } from "../series";
import type { Theme } from "../theme";
import {
  chartHeight,
  chartPad,
  drawUsageChartFrame,
  stepSpring,
  type SpringBar,
  type SpringCrosshair,
} from "./usageChartDraw";

export { formatCompactTokens, formatExactTokens, niceCeiling, TOOL_LABELS };

/** "10 Dec" for a day, "Week of 8 Dec" for a week, "Dec 2026" for a month (long = the form used in tooltips). */
export function formatBucket(date: string, unit: Granularity, lang: Lang, long: boolean): string {
  if (unit === "month") return formatLongDate(date, lang).replace(/^\d+\.?\s*/, ""); // drop the day of month
  if (unit === "week") return long ? translations[lang].weekOf(formatShortDate(date, lang)) : formatShortDate(date, lang);
  return long ? formatLongDate(date, lang) : formatShortDate(date, lang);
}

export function UsageBarChart({
  series,
  lang,
  theme = "light",
  headerRight,
  onSelectDay,
  unit = "day",
}: {
  series: SeriesPoint[];
  lang: Lang;
  theme?: Theme;
  headerRight?: ReactNode;
  /** Called with the ISO date when a bar is clicked, or Enter is pressed on a focused bar. */
  onSelectDay?: (date: string) => void;
  /** What one bar stands for: a day (default), a week or a month. Its date is the first day of the bucket. */
  unit?: Granularity;
}) {
  const t = translations[lang];
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [size, setSize] = useState<{ width: number; height: number }>({
    width: 780,
    height: 264,
  });
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const barsRef = useRef<SpringBar[]>([]);
  const maxScaleRef = useRef<SpringBar>({ value: 4, velocity: 0 });
  const crosshairRef = useRef<SpringCrosshair>({ x: 0, vx: 0, opacity: 0 });
  const mountedAtRef = useRef<number>(0);
  const hasMountedRef = useRef<boolean>(false);
  const activeIndexRef = useRef<number | null>(null);
  activeIndexRef.current = activeIndex;
  const themeRef = useRef<Theme>(theme);
  themeRef.current = theme;
  const langRef = useRef<Lang>(lang);
  langRef.current = lang;
  const unitRef = useRef<Granularity>(unit);
  unitRef.current = unit;

  const seriesRef = useRef<SeriesPoint[]>(series);
  seriesRef.current = series;
  const sizeRef = useRef(size);
  sizeRef.current = size;

  const rawMax = useMemo(
    () => Math.max(0, ...series.map((p) => p.tokens)),
    [series]
  );
  const targetCeiling = useMemo(() => niceCeiling(rawMax), [rawMax]);

  const peakIndex = useMemo(() => {
    let bestIdx = -1;
    let bestVal = 0;
    for (let i = 0; i < series.length; i++) {
      if (series[i].tokens > bestVal) {
        bestVal = series[i].tokens;
        bestIdx = i;
      }
    }
    return bestIdx;
  }, [series]);
  const peakIndexRef = useRef<number>(peakIndex);
  peakIndexRef.current = peakIndex;

  const activeAvg = useMemo(() => {
    const active = series.filter((p) => p.tokens > 0);
    if (active.length <= 1) return 0;
    const sum = active.reduce((acc, p) => acc + p.tokens, 0);
    return Math.round(sum / active.length);
  }, [series]);

  const activeAvgRef = useRef(activeAvg);
  activeAvgRef.current = activeAvg;

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;

    const updateSize = () => {
      const nextW = Math.max(260, Math.round(el.clientWidth));
      const nextH = chartHeight(nextW);
      setSize((prev) =>
        prev.width === nextW && prev.height === nextH
          ? prev
          : { width: nextW, height: nextH }
      );
    };

    updateSize();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const rafIdRef = useRef<number>(0);
  const triggerDrawRef = useRef<() => void>(() => {});

  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      mountedAtRef.current = performance.now();
    }

    while (barsRef.current.length < series.length) {
      barsRef.current.push({ value: 0, velocity: 0 });
    }
    if (barsRef.current.length > series.length) {
      barsRef.current.length = series.length;
    }

    if (maxScaleRef.current.value <= 4 && targetCeiling > 4) {
      maxScaleRef.current.value = targetCeiling;
    }

    const reduced = prefersReducedMotion();
    if (reduced) {
      for (let i = 0; i < series.length; i++) {
        barsRef.current[i] = { value: series[i].tokens, velocity: 0 };
      }
      maxScaleRef.current = { value: targetCeiling, velocity: 0 };
    }

    let lastFrame = performance.now();

    const stepAndDraw = (now: number) => {
      rafIdRef.current = 0;
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const { width, height } = sizeRef.current;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const pixelW = Math.round(width * dpr);
      const pixelH = Math.round(height * dpr);
      if (canvas.width !== pixelW || canvas.height !== pixelH) {
        canvas.width = pixelW;
        canvas.height = pixelH;
      }

      const dt = Math.min(0.032, Math.max(0.004, (now - lastFrame) / 1000));
      lastFrame = now;

      const curSeries = seriesRef.current;
      const goalMax = niceCeiling(Math.max(0, ...curSeries.map((p) => p.tokens)));
      const isReduced = prefersReducedMotion();

      const pad = chartPad(width);
      const plotW = Math.max(10, width - pad.left - pad.right);
      const stepX = plotW / Math.max(1, curSeries.length);

      let needsNextFrame = false;

      if (isReduced) {
        maxScaleRef.current = { value: goalMax, velocity: 0 };
      } else if (stepSpring(maxScaleRef.current, goalMax, 240, 26, dt, 0.5)) {
        needsNextFrame = true;
      }

      const currentMax = Math.max(4, maxScaleRef.current.value);

      const elapsedSinceMount = now - mountedAtRef.current;
      for (let i = 0; i < curSeries.length; i++) {
        const bar = barsRef.current[i];
        const target = curSeries[i].tokens;
        if (isReduced) {
          bar.value = target;
          bar.velocity = 0;
          continue;
        }
        const delayMs = elapsedSinceMount < 650 ? i * 9 : 0;
        if (elapsedSinceMount < delayMs) {
          needsNextFrame = true;
          continue;
        }
        if (stepSpring(bar, target, 250, 23, dt, Math.max(0.5, target * 0.002), true)) {
          needsNextFrame = true;
        }
      }

      const hoverIdx = activeIndexRef.current;
      const ch = crosshairRef.current;
      if (hoverIdx !== null && hoverIdx >= 0 && hoverIdx < curSeries.length) {
        const targetX = pad.left + hoverIdx * stepX + stepX / 2;
        if (ch.opacity === 0 || isReduced) {
          ch.x = targetX;
          ch.vx = 0;
          ch.opacity = 1;
        } else {
          const fx = 420 * (targetX - ch.x) - 30 * ch.vx;
          ch.vx += fx * dt;
          ch.x += ch.vx * dt;
          ch.opacity = Math.min(1, ch.opacity + dt * 10);
          if (Math.abs(targetX - ch.x) > 0.25 || Math.abs(ch.vx) > 0.5 || ch.opacity < 0.99) {
            needsNextFrame = true;
          } else {
            ch.x = targetX;
            ch.vx = 0;
            ch.opacity = 1;
          }
        }
      } else if (ch.opacity > 0.01 && !isReduced) {
        ch.opacity = Math.max(0, ch.opacity - dt * 8);
        needsNextFrame = true;
      } else {
        ch.opacity = 0;
      }

      drawUsageChartFrame({
        ctx,
        width,
        height,
        dpr,
        series: curSeries,
        bars: barsRef.current,
        currentMax,
        avgVal: activeAvgRef.current,
        hoverIdx,
        peakIdx: peakIndexRef.current,
        crosshair: ch,
        theme: themeRef.current,
        unit: unitRef.current,
        lang: langRef.current,
        formatCompact: formatCompactTokens,
        formatBucketLabel: formatBucket,
      });

      if (needsNextFrame) {
        rafIdRef.current = window.requestAnimationFrame(stepAndDraw);
      }
    };

    const schedule = () => {
      if (!rafIdRef.current) {
        rafIdRef.current = window.requestAnimationFrame(stepAndDraw);
      }
    };

    triggerDrawRef.current = schedule;
    schedule();

    return () => {
      if (rafIdRef.current) {
        window.cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = 0;
      }
    };
  }, [series, targetCeiling, size]);

  useEffect(() => {
    triggerDrawRef.current();
  }, [activeIndex, activeAvg, peakIndex, theme, lang]);

  function indexFromClientX(clientX: number): number | null {
    const canvas = canvasRef.current;
    if (!canvas || series.length === 0) return null;
    const rect = canvas.getBoundingClientRect();
    const pad = chartPad(rect.width);
    const relX = clientX - rect.left;
    const plotW = Math.max(1, rect.width - pad.left - pad.right);
    const clamped = Math.max(0, Math.min(plotW - 0.001, relX - pad.left));
    const idx = Math.floor((clamped / plotW) * series.length);
    return Math.max(0, Math.min(series.length - 1, idx));
  }

  function handlePointerMove(e: PointerEvent<HTMLCanvasElement>) {
    const idx = indexFromClientX(e.clientX);
    if (idx !== activeIndex) setActiveIndex(idx);
  }

  function handlePointerDown(e: PointerEvent<HTMLCanvasElement>) {
    const idx = indexFromClientX(e.clientX);
    setActiveIndex(idx);
  }

  function handleKeyDown(e: KeyboardEvent<HTMLCanvasElement>) {
    if (series.length === 0) return;
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      setActiveIndex((prev) =>
        prev === null ? series.length - 1 : Math.max(0, prev - 1)
      );
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      setActiveIndex((prev) =>
        prev === null ? 0 : Math.min(series.length - 1, prev + 1)
      );
    } else if (e.key === "Home") {
      e.preventDefault();
      setActiveIndex(0);
    } else if (e.key === "End") {
      e.preventDefault();
      setActiveIndex(series.length - 1);
    } else if (e.key === "Escape") {
      setActiveIndex(null);
    } else if ((e.key === "Enter" || e.key === " ") && activeIndex !== null && series[activeIndex]) {
      e.preventDefault();
      onSelectDay?.(series[activeIndex].date);
    }
  }

  function handleClick(e: MouseEvent<HTMLCanvasElement>) {
    const idx = indexFromClientX(e.clientX);
    if (idx !== null && series[idx]) onSelectDay?.(series[idx].date);
  }

  const activePoint =
    activeIndex !== null && activeIndex >= 0 && activeIndex < series.length
      ? series[activeIndex]
      : null;
  const peakPoint =
    peakIndex >= 0 && peakIndex < series.length ? series[peakIndex] : null;

  const deltaPct =
    activePoint && activeAvg > 0 && activePoint.tokens > 0
      ? Math.round(((activePoint.tokens - activeAvg) / activeAvg) * 100)
      : null;

  const pad = chartPad(size.width);
  const plotW = Math.max(10, size.width - pad.left - pad.right);
  const stepX = plotW / Math.max(1, series.length);
  const tooltipCenter =
    activeIndex !== null ? pad.left + activeIndex * stepX + stepX / 2 : 0;
  const edgeGuard = Math.min(110, size.width * 0.34);
  const clampedTooltipX = Math.max(
    edgeGuard,
    Math.min(size.width - edgeGuard, tooltipCenter)
  );

  return (
    <div className="chart-wrap">
      <div className="chart-header">
        <div className="chart-title-group">
          <span className="chart-title">{t.chartTitle}</span>
          {activeAvg > 0 && (
            <span className="chart-avg-pill">
              Ø {formatCompactTokens(activeAvg)}
            </span>
          )}
          {peakPoint && (
            <span className="chart-peak-pill">
              {t.peakLabel} · {formatBucket(peakPoint.date, unit, lang, false)} ·{" "}
              {formatCompactTokens(peakPoint.tokens)}
            </span>
          )}
        </div>
        <div className="chart-meta-right">
          <span className={`chart-hover ${activePoint ? "" : "chart-hover-idle"}`}>
            {activePoint
              ? t.chartPointLabel(
                  formatBucket(activePoint.date, unit, lang, true),
                  formatExactTokens(activePoint.tokens, lang)
                )
              : unit === "day" ? t.chartHoverHint : t.chartHoverHintPeriod}
          </span>
          {headerRight}
        </div>
      </div>

      <div className="chart-stage" ref={stageRef}>
        <canvas
          ref={canvasRef}
          className="chart-canvas"
          style={{ width: `${size.width}px`, height: `${size.height}px`, cursor: onSelectDay ? "pointer" : undefined }}
          tabIndex={0}
          role="img"
          aria-label={t.chartAriaLabel}
          onPointerMove={handlePointerMove}
          onPointerDown={handlePointerDown}
          onClick={handleClick}
          onPointerLeave={() => setActiveIndex(null)}
          onBlur={() => setActiveIndex(null)}
          onKeyDown={handleKeyDown}
        />

        {activePoint && (
          <div
            className="chart-tooltip"
            style={{ left: `${clampedTooltipX}px` }}
            role="status"
          >
            <span className="chart-tooltip-date">
              {formatBucket(activePoint.date, unit, lang, true)}
            </span>
            <span className="chart-tooltip-val">
              {formatExactTokens(activePoint.tokens, lang)}
            </span>
            {deltaPct !== null && (
              <span
                className={`chart-tooltip-delta ${deltaPct >= 0 ? "chart-tooltip-delta-pos" : "chart-tooltip-delta-neg"}`}
              >
                {t.chartDeltaVsAvg(deltaPct)}
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
