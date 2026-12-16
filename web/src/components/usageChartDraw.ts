import type { Lang } from "../i18n";
import type { Granularity, SeriesPoint } from "../series";
import type { Theme } from "../theme";

export type SpringBar = {
  value: number;
  velocity: number;
};

export type SpringCrosshair = {
  x: number;
  vx: number;
  opacity: number;
};

export type ChartPadding = {
  top: number;
  right: number;
  bottom: number;
  left: number;
};

export function chartPad(width: number): ChartPadding {
  const compact = width < 460;
  return {
    top: 30,
    right: compact ? 8 : 14,
    bottom: 32,
    left: compact ? 40 : 50,
  };
}

export function chartHeight(width: number): number {
  return width < 460 ? 228 : 264;
}

const FONT_MONO = '"IBM Plex Mono", ui-monospace, SFMono-Regular, monospace';

const LIGHT_PALETTE = {
  baseline: "rgba(20, 21, 26, 0.2)",
  grid: "rgba(20, 21, 26, 0.08)",
  tickZero: "#525560",
  tick: "#686b77",
  avgLine: "rgba(4, 120, 87, 0.55)",
  colSpotlight: (op: number) => `rgba(180, 83, 9, ${0.075 * op})`,
  crosshair: (op: number) => `rgba(180, 83, 9, ${0.55 * op})`,
  zeroFocused: "rgba(180, 83, 9, 0.55)",
  zeroIdle: "rgba(20, 21, 26, 0.14)",
  barFocusTop: "#f59e0b",
  barFocusMid: "#d97706",
  barFocusBot: "#92400e",
  barDimTop: "rgba(217, 119, 6, 0.25)",
  barDimBot: "rgba(146, 64, 14, 0.2)",
  barTop: "#f59e0b",
  barMid: "#d97706",
  barBot: "#92400e",
  focusCap: "#78350f",
  focusRim: "rgba(120, 53, 15, 0.6)",
  peakCap: "#78350f",
  peakTri: (a: number) => `rgba(180, 83, 9, ${a})`,
  peakText: (a: number) => `rgba(146, 64, 14, ${a})`,
  xNotch: "rgba(20, 21, 26, 0.22)",
  xLatest: "#14151a",
  xDate: "#686b77",
};

const DARK_PALETTE: typeof LIGHT_PALETTE = {
  baseline: "rgba(255, 255, 255, 0.16)",
  grid: "rgba(255, 255, 255, 0.08)",
  tickZero: "#b4b4bd",
  tick: "#8f8f99",
  avgLine: "rgba(52, 211, 153, 0.44)",
  colSpotlight: (op: number) => `rgba(245, 158, 11, ${0.065 * op})`,
  crosshair: (op: number) => `rgba(251, 191, 36, ${0.5 * op})`,
  zeroFocused: "rgba(251, 191, 36, 0.55)",
  zeroIdle: "rgba(255, 255, 255, 0.09)",
  barFocusTop: "#fef3c7",
  barFocusMid: "#fbbf24",
  barFocusBot: "#92400e",
  barDimTop: "rgba(245, 158, 11, 0.28)",
  barDimBot: "rgba(120, 53, 15, 0.2)",
  barTop: "#fde68a",
  barMid: "#f59e0b",
  barBot: "#78350f",
  focusCap: "#fffbeb",
  focusRim: "rgba(254, 243, 199, 0.55)",
  peakCap: "#fef3c7",
  peakTri: (a: number) => `rgba(251, 191, 36, ${a})`,
  peakText: (a: number) => `rgba(254, 243, 199, ${a})`,
  xNotch: "rgba(255, 255, 255, 0.16)",
  xLatest: "#d4d4d8",
  xDate: "#8f8f99",
};

type Palette = typeof LIGHT_PALETTE;

/** Advances a 1D critically/under-damped spring by `dt` seconds. Returns true if still in motion. */
export function stepSpring(
  spring: SpringBar,
  target: number,
  stiffness: number,
  damping: number,
  dt: number,
  valueEps: number,
  clampMinZero = false,
): boolean {
  const force = stiffness * (target - spring.value) - damping * spring.velocity;
  spring.velocity += force * dt;
  const nextVal = spring.value + spring.velocity * dt;
  spring.value = clampMinZero ? Math.max(0, nextVal) : nextVal;
  if (Math.abs(target - spring.value) > valueEps || Math.abs(spring.velocity) > 0.5) {
    return true;
  }
  spring.value = target;
  spring.velocity = 0;
  return false;
}

function drawSharpTopBar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  const r = Math.min(1, w / 2, h);
  ctx.beginPath();
  ctx.moveTo(x, y + h);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h);
  ctx.closePath();
}

function drawGridAndYAxis(
  ctx: CanvasRenderingContext2D,
  palette: Palette,
  pad: ChartPadding,
  width: number,
  plotH: number,
  currentMax: number,
  formatCompact: (v: number) => string,
) {
  const yTicks = [0, 0.25, 0.5, 0.75, 1];
  ctx.font = `500 10.5px ${FONT_MONO}`;
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";

  for (const ratio of yTicks) {
    const y = Math.round(pad.top + plotH * (1 - ratio)) + 0.5;
    ctx.strokeStyle = ratio === 0 ? palette.baseline : palette.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(pad.left, y);
    ctx.lineTo(width - pad.right, y);
    ctx.stroke();

    ctx.fillStyle = ratio === 0 ? palette.tickZero : palette.tick;
    ctx.fillText(formatCompact(Math.round(currentMax * ratio)), pad.left - 8, y);
  }
}

function drawAverageLine(
  ctx: CanvasRenderingContext2D,
  palette: Palette,
  pad: ChartPadding,
  width: number,
  plotH: number,
  avgVal: number,
  currentMax: number,
) {
  if (avgVal <= 0 || avgVal >= currentMax) return;
  const avgY = Math.round(pad.top + plotH * (1 - avgVal / currentMax)) + 0.5;
  ctx.save();
  ctx.setLineDash([3, 4]);
  ctx.strokeStyle = palette.avgLine;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(pad.left, avgY);
  ctx.lineTo(width - pad.right, avgY);
  ctx.stroke();
  ctx.restore();
}

function drawPeakCallout(
  ctx: CanvasRenderingContext2D,
  palette: Palette,
  pad: ChartPadding,
  width: number,
  peak: { cx: number; topY: number; val: number },
  hoverIdx: number | null,
  peakIdx: number,
  formatCompact: (v: number) => string,
) {
  if (hoverIdx === peakIdx) return;
  const peakAlpha = hoverIdx !== null ? 0.28 : 0.96;
  const label = formatCompact(peak.val);
  ctx.save();
  ctx.font = `600 10px ${FONT_MONO}`;
  const labelW = ctx.measureText(label).width;
  const labelX = Math.max(
    pad.left + labelW / 2 + 2,
    Math.min(width - pad.right - labelW / 2 - 2, peak.cx),
  );
  const triTipY = Math.max(13, peak.topY - 3);

  ctx.fillStyle = palette.peakTri(peakAlpha);
  ctx.beginPath();
  ctx.moveTo(peak.cx, triTipY);
  ctx.lineTo(peak.cx - 3.5, triTipY - 4.5);
  ctx.lineTo(peak.cx + 3.5, triTipY - 4.5);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = palette.peakText(peakAlpha);
  ctx.textAlign = "center";
  ctx.textBaseline = "bottom";
  ctx.fillText(label, labelX, triTipY - 6);
  ctx.restore();
}

function drawXAxis(
  ctx: CanvasRenderingContext2D,
  palette: Palette,
  pad: ChartPadding,
  width: number,
  plotH: number,
  stepX: number,
  series: SeriesPoint[],
  unit: Granularity,
  lang: Lang,
  formatBucketLabel: (date: string, unit: Granularity, lang: Lang, long: boolean) => string,
) {
  if (series.length === 0) return;
  ctx.font = `500 10.5px ${FONT_MONO}`;
  ctx.textBaseline = "top";
  const baselineY = Math.round(pad.top + plotH) + 0.5;
  // A Set: with one or two bars the middle tick would repeat the first one's label.
  const indices = Array.from(
    new Set(
      width >= 520 && series.length >= 20
        ? [
            0,
            Math.floor((series.length - 1) * 0.25),
            Math.floor((series.length - 1) * 0.5),
            Math.floor((series.length - 1) * 0.75),
            series.length - 1,
          ]
        : [0, Math.floor((series.length - 1) / 2), series.length - 1],
    ),
  );

  for (let k = 0; k < indices.length; k++) {
    const idx = indices[k];
    const cx = Math.round(pad.left + idx * stepX + stepX / 2) + 0.5;
    ctx.strokeStyle = palette.xNotch;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx, baselineY);
    ctx.lineTo(cx, baselineY + 4);
    ctx.stroke();

    ctx.fillStyle = k === indices.length - 1 ? palette.xLatest : palette.xDate;
    ctx.textAlign = k === 0 ? "left" : k === indices.length - 1 ? "right" : "center";
    const textX = k === 0 ? pad.left : k === indices.length - 1 ? width - pad.right : cx;
    ctx.fillText(formatBucketLabel(series[idx].date, unit, lang, false), textX, baselineY + 7);
  }
}

export type DrawFrameParams = {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  dpr: number;
  series: SeriesPoint[];
  bars: SpringBar[];
  currentMax: number;
  avgVal: number;
  hoverIdx: number | null;
  peakIdx: number;
  crosshair: SpringCrosshair;
  theme: Theme;
  unit: Granularity;
  lang: Lang;
  formatCompact: (v: number) => string;
  formatBucketLabel: (date: string, unit: Granularity, lang: Lang, long: boolean) => string;
};

export function drawUsageChartFrame({
  ctx,
  width,
  height,
  dpr,
  series,
  bars,
  currentMax,
  avgVal,
  hoverIdx,
  peakIdx,
  crosshair,
  theme,
  unit,
  lang,
  formatCompact,
  formatBucketLabel,
}: DrawFrameParams): void {
  const pad = chartPad(width);
  const plotW = Math.max(10, width - pad.left - pad.right);
  const plotH = Math.max(10, height - pad.top - pad.bottom);
  const stepX = plotW / Math.max(1, series.length);
  // Long histories ("All time") get thin bars instead of overlapping ones.
  const barW = Math.max(
    Math.min(4, Math.max(1, Math.floor(stepX))),
    Math.min(unit === "day" ? 18 : 44, Math.floor(stepX - (width < 460 ? 3 : 5))),
  );
  const palette = theme === "light" ? LIGHT_PALETTE : DARK_PALETTE;

  ctx.save();
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, width, height);

  drawGridAndYAxis(ctx, palette, pad, width, plotH, currentMax, formatCompact);
  drawAverageLine(ctx, palette, pad, width, plotH, avgVal, currentMax);

  // Active column spotlight band & hairline crosshair
  if (hoverIdx !== null && hoverIdx >= 0 && hoverIdx < series.length) {
    const colX = Math.round(pad.left + hoverIdx * stepX);
    const colW = Math.max(4, Math.round(stepX));
    ctx.fillStyle = palette.colSpotlight(Math.max(0.25, crosshair.opacity));
    ctx.fillRect(colX, pad.top, colW, plotH);
  }

  if (crosshair.opacity > 0.01) {
    ctx.save();
    ctx.strokeStyle = palette.crosshair(crosshair.opacity);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(Math.round(crosshair.x) + 0.5, pad.top);
    ctx.lineTo(Math.round(crosshair.x) + 0.5, pad.top + plotH);
    ctx.stroke();
    ctx.restore();
  }

  let peakGeometry: { cx: number; topY: number; val: number } | null = null;

  // Crisp pixel-snapped molten-gold bars
  for (let i = 0; i < series.length; i++) {
    const val = bars[i]?.value ?? 0;
    const target = series[i].tokens;
    const rawX = pad.left + i * stepX + (stepX - barW) / 2;
    const x = Math.round(rawX);
    const w = Math.max(4, Math.round(barW));
    const isZero = target === 0 && val < 0.5;
    const barH = isZero ? 2 : Math.max(4, Math.min(plotH, Math.round((val / currentMax) * plotH)));
    const y = Math.round(pad.top + plotH - barH);
    const isFocused = hoverIdx === i;
    const isDimmed = hoverIdx !== null && !isFocused;
    const isPeak = i === peakIdx && target > 0;

    if (isPeak) {
      peakGeometry = { cx: x + w / 2, topY: y, val: target };
    }

    if (isZero) {
      ctx.fillStyle = isFocused ? palette.zeroFocused : palette.zeroIdle;
      ctx.fillRect(x, pad.top + plotH - 2, w, 2);
      continue;
    }

    const grad = ctx.createLinearGradient(0, y, 0, pad.top + plotH);
    if (isFocused) {
      grad.addColorStop(0, palette.barFocusTop);
      grad.addColorStop(0.3, palette.barFocusMid);
      grad.addColorStop(1, palette.barFocusBot);
    } else if (isDimmed) {
      grad.addColorStop(0, palette.barDimTop);
      grad.addColorStop(1, palette.barDimBot);
    } else {
      grad.addColorStop(0, palette.barTop);
      grad.addColorStop(0.24, palette.barMid);
      grad.addColorStop(1, palette.barBot);
    }
    ctx.fillStyle = grad;
    drawSharpTopBar(ctx, x, y, w, barH);
    ctx.fill();

    if (isFocused) {
      ctx.fillStyle = palette.focusCap;
      ctx.fillRect(x, y, w, Math.min(2, barH));
      ctx.strokeStyle = palette.focusRim;
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 0.5, y + 0.5, Math.max(1, w - 1), Math.max(1, barH - 1));
    } else if (isPeak && !isDimmed) {
      ctx.fillStyle = palette.peakCap;
      ctx.fillRect(x, y, w, Math.min(1.5, barH));
    }
  }

  if (peakGeometry) {
    drawPeakCallout(ctx, palette, pad, width, peakGeometry, hoverIdx, peakIdx, formatCompact);
  }
  drawXAxis(ctx, palette, pad, width, plotH, stepX, series, unit, lang, formatBucketLabel);

  ctx.restore();
}
