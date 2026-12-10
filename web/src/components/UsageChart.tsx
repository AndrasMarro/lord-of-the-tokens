import { useState } from "react";
import { numberLocale, translations, type Lang } from "../i18n";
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

export function UsageBarChart({
  series,
  lang,
}: {
  series: SeriesPoint[];
  lang: Lang;
}) {
  const [hovered, setHovered] = useState<SeriesPoint | null>(null);
  const t = translations[lang];

  const width = 800;
  const height = 250;
  const pad = { top: 16, right: 12, bottom: 30, left: 46 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const maxTokens = Math.max(1, ...series.map((p) => p.tokens));
  const stepX = plotW / Math.max(1, series.length);
  const barW = Math.max(8, stepX - 7);
  const yTicks = [0, 0.25, 0.5, 0.75, 1];

  const firstDate = series[0]?.date ?? "";
  const midDate = series[Math.floor(series.length / 2)]?.date ?? "";
  const lastDate = series[series.length - 1]?.date ?? "";

  return (
    <div className="chart-wrap">
      <div className="chart-header">
        <span className="chart-title">{t.chartTitle}</span>
        <span className="chart-hover">
          {hovered
            ? t.chartPointLabel(hovered.date, formatExactTokens(hovered.tokens, lang))
            : t.chartHoverHint}
        </span>
      </div>
      <svg
        className="chart-svg"
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={t.chartAriaLabel}
      >
        <defs>
          <linearGradient id="lottBarGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#818cf8" />
            <stop offset="100%" stopColor="#4f46e5" />
          </linearGradient>
          <linearGradient id="lottBarHoverGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#a5b4fc" />
            <stop offset="100%" stopColor="#6366f1" />
          </linearGradient>
        </defs>

        {yTicks.map((ratio) => {
          const y = pad.top + plotH * (1 - ratio);
          const labelVal = Math.round(maxTokens * ratio);
          return (
            <g key={ratio}>
              <line
                x1={pad.left}
                x2={width - pad.right}
                y1={y}
                y2={y}
                className="chart-grid"
              />
              <text
                x={pad.left - 10}
                y={y + 4}
                textAnchor="end"
                className="chart-axis-label"
              >
                {formatCompactTokens(labelVal)}
              </text>
            </g>
          );
        })}

        {series.map((point, index) => {
          const barH =
            point.tokens > 0
              ? Math.max(4, (point.tokens / maxTokens) * plotH)
              : 0;
          const x = pad.left + index * stepX + (stepX - barW) / 2;
          const y = pad.top + plotH - barH;
          const isActive = hovered?.date === point.date;

          return (
            <g
              key={point.date}
              onMouseEnter={() => setHovered(point)}
              onMouseLeave={() => setHovered(null)}
            >
              <rect
                x={pad.left + index * stepX}
                y={pad.top}
                width={stepX}
                height={plotH}
                fill="transparent"
              />
              <rect
                x={x}
                y={point.tokens > 0 ? y : pad.top + plotH - 2}
                width={barW}
                height={point.tokens > 0 ? barH : 2}
                rx={4}
                fill={
                  point.tokens === 0
                    ? "rgba(255, 255, 255, 0.08)"
                    : isActive
                      ? "url(#lottBarHoverGrad)"
                      : "url(#lottBarGrad)"
                }
              >
                <title>
                  {t.chartPointLabel(point.date, formatExactTokens(point.tokens, lang))}
                </title>
              </rect>
            </g>
          );
        })}

        <text
          x={pad.left}
          y={height - 6}
          textAnchor="start"
          className="chart-axis-label"
        >
          {firstDate.slice(5)}
        </text>
        <text
          x={pad.left + plotW / 2}
          y={height - 6}
          textAnchor="middle"
          className="chart-axis-label"
        >
          {midDate.slice(5)}
        </text>
        <text
          x={width - pad.right}
          y={height - 6}
          textAnchor="end"
          className="chart-axis-label"
        >
          {lastDate.slice(5)}
        </text>
      </svg>
    </div>
  );
}
