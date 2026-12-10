import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import { numberLocale, translations, type Lang } from "../i18n";
import { prefersReducedMotion } from "../motion";
import type { SeriesPoint } from "../series";

export const TOOL_LABELS: Record<string, string> = {
  "claude-code": "Claude Code",
  antigravity: "Antigravity",
  codex: "Codex",
};

export function formatCompactTokens(value: number): string {
  if (value >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  }
  if (value >= 1_000) {
    return `${(value / 1_000).toFixed(1).replace(/\.0$/, "")}k`;
  }
  return String(value);
}

export function formatExactTokens(value: number, lang: Lang = "de"): string {
  return value.toLocaleString(numberLocale(lang));
}

type SpringBar = {
  value: number;
  velocity: number;
};

type SpringCrosshair = {
  x: number;
  vx: number;
  opacity: number;
};

const LOGICAL_HEIGHT = 252;
const PAD = { top: 20, right: 14, bottom: 30, left: 48 };

function drawRoundedTopBar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h);
  ctx.beginPath();
  ctx.moveTo(x, y + h);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h);
  ctx.closePath();
}

export function UsageBarChart({
  series,
  lang,
  headerRight,
}: {
  series: SeriesPoint[];
  lang: Lang;
  headerRight?: ReactNode;
}) {
  const t = translations[lang];
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [size, setSize] = useState<{ width: number; height: number }>({
    width: 780,
    height: LOGICAL_HEIGHT,
  });
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const barsRef = useRef<SpringBar[]>([]);
  const maxScaleRef = useRef<SpringBar>({ value: 1, velocity: 0 });
  const crosshairRef = useRef<SpringCrosshair>({ x: 0, vx: 0, opacity: 0 });
  const mountedAtRef = useRef<number>(0);
  const hasMountedRef = useRef<boolean>(false);
  const activeIndexRef = useRef<number | null>(null);
  activeIndexRef.current = activeIndex;

  const seriesRef = useRef<SeriesPoint[]>(series);
  seriesRef.current = series;
  const sizeRef = useRef(size);
  sizeRef.current = size;

  const maxTokens = useMemo(
    () => Math.max(1, ...series.map((p) => p.tokens)),
    [series]
  );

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
      setSize((prev) =>
        prev.width === nextW ? prev : { width: nextW, height: LOGICAL_HEIGHT }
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

    if (maxScaleRef.current.value <= 1 && maxTokens > 1) {
      maxScaleRef.current.value = maxTokens;
    }

    const reduced = prefersReducedMotion();
    if (reduced) {
      for (let i = 0; i < series.length; i++) {
        barsRef.current[i] = { value: series[i].tokens, velocity: 0 };
      }
      maxScaleRef.current = { value: maxTokens, velocity: 0 };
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
      const targetMax = Math.max(1, ...curSeries.map((p) => p.tokens));
      const isReduced = prefersReducedMotion();

      const plotW = Math.max(10, width - PAD.left - PAD.right);
      const plotH = Math.max(10, height - PAD.top - PAD.bottom);
      const stepX = plotW / Math.max(1, curSeries.length);
      const barW = Math.max(4, Math.min(18, stepX - 5));

      let needsNextFrame = false;

      // Update max scale spring
      if (isReduced) {
        maxScaleRef.current = { value: targetMax, velocity: 0 };
      } else {
        const ms = maxScaleRef.current;
        const f = 220 * (targetMax - ms.value) - 24 * ms.velocity;
        ms.velocity += f * dt;
        ms.value += ms.velocity * dt;
        if (Math.abs(targetMax - ms.value) > 0.5 || Math.abs(ms.velocity) > 0.5) {
          needsNextFrame = true;
        } else {
          ms.value = targetMax;
          ms.velocity = 0;
        }
      }

      const currentMax = Math.max(1, maxScaleRef.current.value);

      // Update per-bar springs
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
        const stiffness = 240;
        const damping = 22;
        const force = stiffness * (target - bar.value) - damping * bar.velocity;
        bar.velocity += force * dt;
        bar.value = Math.max(0, bar.value + bar.velocity * dt);
        if (
          Math.abs(target - bar.value) > Math.max(0.5, target * 0.002) ||
          Math.abs(bar.velocity) > 0.5
        ) {
          needsNextFrame = true;
        } else {
          bar.value = target;
          bar.velocity = 0;
        }
      }

      // Update crosshair spring
      const hoverIdx = activeIndexRef.current;
      const ch = crosshairRef.current;
      if (hoverIdx !== null && hoverIdx >= 0 && hoverIdx < curSeries.length) {
        const targetX = PAD.left + hoverIdx * stepX + stepX / 2;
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

      // Render
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, width, height);

      const fontSans =
        '"IBM Plex Sans", ui-sans-serif, system-ui, -apple-system, sans-serif';
      const fontMono =
        '"IBM Plex Mono", ui-monospace, SFMono-Regular, monospace';

      // Horizontal grid & Y-axis ticks
      const yTicks = [0, 0.25, 0.5, 0.75, 1];
      ctx.font = `500 11px ${fontMono}`;
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";

      for (const ratio of yTicks) {
        const y = Math.round(PAD.top + plotH * (1 - ratio)) + 0.5;
        ctx.strokeStyle = "rgba(255, 255, 255, 0.06)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(PAD.left, y);
        ctx.lineTo(width - PAD.right, y);
        ctx.stroke();

        ctx.fillStyle = "#71717a";
        ctx.fillText(
          formatCompactTokens(Math.round(currentMax * ratio)),
          PAD.left - 10,
          y
        );
      }

      // Average active-day reference line (label lives in chart header so it never collides with bars)
      const avgVal = activeAvgRef.current;
      if (avgVal > 0 && avgVal < currentMax) {
        const avgY =
          Math.round(PAD.top + plotH * (1 - avgVal / currentMax)) + 0.5;
        ctx.save();
        ctx.setLineDash([4, 4]);
        ctx.strokeStyle = "rgba(52, 211, 153, 0.42)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(PAD.left, avgY);
        ctx.lineTo(width - PAD.right, avgY);
        ctx.stroke();
        ctx.restore();
      }

      // Crosshair hairline behind active bar
      if (ch.opacity > 0.01) {
        ctx.save();
        ctx.strokeStyle = `rgba(251, 191, 36, ${0.42 * ch.opacity})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(Math.round(ch.x) + 0.5, PAD.top);
        ctx.lineTo(Math.round(ch.x) + 0.5, PAD.top + plotH);
        ctx.stroke();
        ctx.restore();
      }

      // Bars
      for (let i = 0; i < curSeries.length; i++) {
        const val = barsRef.current[i]?.value ?? 0;
        const target = curSeries[i].tokens;
        const x = PAD.left + i * stepX + (stepX - barW) / 2;
        const isZero = target === 0 && val < 0.5;
        const barH = isZero
          ? 2
          : Math.max(4, Math.min(plotH, (val / currentMax) * plotH));
        const y = PAD.top + plotH - barH;
        const isFocused = hoverIdx === i;
        const isDimmed = hoverIdx !== null && !isFocused;

        if (isZero) {
          ctx.fillStyle = isFocused
            ? "rgba(251, 191, 36, 0.5)"
            : "rgba(255, 255, 255, 0.08)";
          ctx.fillRect(x, y, barW, 2);
        } else {
          const grad = ctx.createLinearGradient(0, y, 0, PAD.top + plotH);
          if (isFocused) {
            grad.addColorStop(0, "#fef3c7");
            grad.addColorStop(0.35, "#fbbf24");
            grad.addColorStop(1, "#92400e");
          } else if (isDimmed) {
            grad.addColorStop(0, "rgba(245, 158, 11, 0.3)");
            grad.addColorStop(1, "rgba(120, 53, 15, 0.22)");
          } else {
            grad.addColorStop(0, "#fde68a");
            grad.addColorStop(0.28, "#f59e0b");
            grad.addColorStop(1, "#78350f");
          }
          ctx.fillStyle = grad;
          drawRoundedTopBar(ctx, x, y, barW, barH, 2);
          ctx.fill();

          if (isFocused) {
            ctx.fillStyle = "#fffbeb";
            ctx.fillRect(x, y, barW, Math.min(2.5, barH));
          }
        }
      }

      // X-axis date ticks
      if (curSeries.length > 0) {
        ctx.fillStyle = "#71717a";
        ctx.font = `500 11px ${fontSans}`;
        ctx.textBaseline = "bottom";

        const first = curSeries[0].date.slice(5);
        const mid = curSeries[Math.floor(curSeries.length / 2)].date.slice(5);
        const last = curSeries[curSeries.length - 1].date.slice(5);

        ctx.textAlign = "left";
        ctx.fillText(first, PAD.left, height - 4);

        ctx.textAlign = "center";
        ctx.fillText(mid, PAD.left + plotW / 2, height - 4);

        ctx.textAlign = "right";
        ctx.fillText(last, width - PAD.right, height - 4);
      }

      ctx.restore();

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
  }, [series, maxTokens, size]);

  useEffect(() => {
    triggerDrawRef.current();
  }, [activeIndex, activeAvg]);

  function indexFromClientX(clientX: number): number | null {
    const canvas = canvasRef.current;
    if (!canvas || series.length === 0) return null;
    const rect = canvas.getBoundingClientRect();
    const relX = clientX - rect.left;
    const plotW = Math.max(1, rect.width - PAD.left - PAD.right);
    const clamped = Math.max(0, Math.min(plotW - 0.001, relX - PAD.left));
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
    }
  }

  const activePoint =
    activeIndex !== null && activeIndex >= 0 && activeIndex < series.length
      ? series[activeIndex]
      : null;

  const plotW = Math.max(10, size.width - PAD.left - PAD.right);
  const stepX = plotW / Math.max(1, series.length);
  const tooltipCenter =
    activeIndex !== null ? PAD.left + activeIndex * stepX + stepX / 2 : 0;
  const clampedTooltipX = Math.max(76, Math.min(size.width - 76, tooltipCenter));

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
        </div>
        <div className="chart-meta-right">
          <span className="chart-hover">
            {activePoint
              ? t.chartPointLabel(
                  activePoint.date,
                  formatExactTokens(activePoint.tokens, lang)
                )
              : t.chartHoverHint}
          </span>
          {headerRight}
        </div>
      </div>

      <div className="chart-stage" ref={stageRef}>
        <canvas
          ref={canvasRef}
          className="chart-canvas"
          style={{ width: `${size.width}px`, height: `${size.height}px` }}
          tabIndex={0}
          role="img"
          aria-label={t.chartAriaLabel}
          onPointerMove={handlePointerMove}
          onPointerDown={handlePointerDown}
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
            <span className="chart-tooltip-date">{activePoint.date}</span>
            <span className="chart-tooltip-val">
              {formatExactTokens(activePoint.tokens, lang)}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
