import type { ReactNode } from "react";
import { GitHubIcon } from "./GitHubIcon";

// Simple shapes of our own, one colour per tip or tool (as in brands.ts: no logos). They make the cards tell apart at a glance.
const s = { fill: "none", stroke: "currentColor", strokeWidth: 1.7, strokeLinecap: "round", strokeLinejoin: "round" } as const;

const ICONS: Record<string, ReactNode> = {
  // numbers
  mix: <path d="M8 2l6 3-6 3-6-3 6-3zM2 8l6 3 6-3M2 11l6 3 6-3" {...s} />,
  whatIf: <path d="M8 2.5v10M3.8 8.7L8 12.9l4.2-4.2" {...s} strokeWidth={2} />,
  sub: <><rect x="2" y="3.5" width="12" height="9" rx="1.6" {...s} /><path d="M2 7h12M4.5 10h2.5" {...s} /></>,
  outlier: <path d="M2.5 13h11M5 13V9M8 13V3M11 13V7" {...s} strokeWidth={2.2} />,
  night: <path d="M11.6 10.6A5.2 5.2 0 0 1 5.4 4.4a5.5 5.5 0 1 0 6.2 6.2z" {...s} />,
  step: <path d="M2.5 13h3.2V9.8h3.2V6.6h3.2V3.4h1.4" {...s} strokeWidth={2} />,
  // account settings
  acctProfile: <><circle cx="8" cy="5.5" r="2.6" {...s} /><path d="M2.8 14c.4-2.8 2.6-4.4 5.2-4.4s4.8 1.6 5.2 4.4" {...s} /></>,
  acctVisibility: <><path d="M1.5 8S4 3.8 8 3.8 14.5 8 14.5 8 12 12.2 8 12.2 1.5 8 1.5 8z" {...s} /><circle cx="8" cy="8" r="1.8" {...s} /></>,
  acctAis: <><rect x="2" y="2" width="5" height="5" rx="1.2" {...s} /><rect x="9" y="2" width="5" height="5" rx="1.2" {...s} /><rect x="2" y="9" width="5" height="5" rx="1.2" {...s} /><rect x="9" y="9" width="5" height="5" rx="1.2" {...s} /></>,
  acctExport: <path d="M8 2.5v8M4.8 7.6L8 10.8l3.2-3.2M3 13.5h10" {...s} strokeWidth={2} />,
  acctDanger: <path d="M3 5h10M6 5V3.4h4V5M4.4 5l.7 8.2h5.8l.7-8.2" {...s} />,
  // tips
  model: <path d="M8 2l6 3-6 3-6-3 6-3zM2 8l6 3 6-3M2 11l6 3 6-3" {...s} />,
  effort: <><path d="M2.5 11.5a5.5 5.5 0 1 1 11 0" {...s} /><path d="M8 11.5l2.6-3.4" {...s} /><circle cx="8" cy="11.5" r="1" fill="currentColor" /></>,
  clear: <path d="M3 5h10M6 5V3.4h4V5M4.4 5l.7 8.2h5.8l.7-8.2" {...s} />,
  claudemd: <><path d="M4 1.8h5.5L12.5 5v9.2H4z" {...s} /><path d="M9.5 1.8V5h3M6 8.2h4.5M6 10.8h4.5" {...s} /></>,
  mcp: <><path d="M6 2v3M10 2v3M4.5 5h7v2.4a3.5 3.5 0 0 1-7 0z" {...s} /><path d="M8 11v3" {...s} /></>,
  plan: <path d="M2 4.2l1.2 1.2L5.2 3M2 9l1.2 1.2L5.2 7.8M7.5 4.5h6M7.5 9.3h6M7.5 13.5h6" {...s} />,
  script: <><rect x="2" y="3" width="12" height="10" rx="1.6" {...s} /><path d="M5 6.4l2 1.7-2 1.7M8.6 10.4H11" {...s} /></>,
  batch: <><circle cx="8" cy="8" r="5.6" {...s} /><path d="M8 4.8V8l2.2 1.4" {...s} /></>,
  measure: <path d="M3 13V8.5M8 13V3.5M13 13V6" {...s} strokeWidth={2.4} />,
  local: <><rect x="2.2" y="3" width="11.6" height="8" rx="1.4" {...s} /><path d="M1.5 13h13" {...s} /></>,
  toolFirst: <><rect x="2.2" y="2.2" width="5" height="5" rx="1" {...s} /><rect x="8.8" y="8.8" width="5" height="5" rx="1" {...s} /><path d="M7.2 4.7h4.1v4.1M8.8 11.3H4.7V7.2" {...s} /></>,
  // tools
  ponytail: <><circle cx="5" cy="4" r="1.7" fill="currentColor" /><path d="M6.4 5.2c3.4.4 6 2.4 6.4 5.2.2 1.4-.4 2.6-1.4 3.3 0-2-1.4-3.2-3.2-3.8" {...s} /></>,
  superpowers: <path d="M9.2 1.6L3.6 9h4l-1 5.4L12.4 7h-4z" fill="currentColor" />,
  impeccable: <path d="M8 1.5l1.5 4.5 4.5 1.5-4.5 1.5L8 13.5 6.5 9 2 7.5 6.5 6z" fill="currentColor" />,
  anthropicSkills: <path d="M8 1.5v13M2.4 4.7l11.2 6.6M2.4 11.3l11.2-6.6" {...s} strokeWidth={2} />,
  context7: <path d="M3 2.5h7.5a2 2 0 0 1 2 2V13H5a2 2 0 0 1-2-2zM3 11a2 2 0 0 1 2-2h7.5" {...s} />,
  playwright: <><circle cx="5.6" cy="6.4" r="3.4" {...s} /><circle cx="10.4" cy="9.6" r="3.4" {...s} /></>,
  supabase: <><ellipse cx="8" cy="4" rx="5" ry="2" {...s} /><path d="M3 4v8c0 1.1 2.2 2 5 2s5-.9 5-2V4M3 8c0 1.1 2.2 2 5 2s5-.9 5-2" {...s} /></>,
};

export const COACH_COLORS: Record<string, string> = {
  acctProfile: "#f59e0b", acctVisibility: "#6366f1", acctAis: "#14b8a6", acctExport: "#10a37f", acctDanger: "#ef4444",
  mix: "#d97757", whatIf: "#10a37f", sub: "#4285f4", outlier: "#ef4444", night: "#6366f1", step: "#7c3aed",
  model: "#d97757", effort: "#7c3aed", clear: "#0ea5e9", claudemd: "#10a37f", mcp: "#f59e0b", plan: "#4d6bfe", script: "#76b900", batch: "#ef4444", measure: "#20b8cd", local: "#14b8a6", toolFirst: "#ec4899",
  ponytail: "#f59e0b", superpowers: "#7c3aed", impeccable: "#ec4899", anthropicSkills: "#d97757", context7: "#0ea5e9", github: "#8b949e", playwright: "#2ead33", supabase: "#3ecf8e",
};

/** A rounded tile in the item's colour with its shape; the colour is also set as `--accent` on the card. */
export function CoachIcon({ id, size = 34 }: { id: string; size?: number }) {
  return (
    <span className="coach-icon" style={{ width: size, height: size, color: COACH_COLORS[id] ?? "#8b949e" }} aria-hidden="true">
      {id === "github" ? <GitHubIcon size={size * 0.56} /> : <svg viewBox="0 0 16 16" width={size * 0.58} height={size * 0.58}>{ICONS[id]}</svg>}
    </span>
  );
}

export const accentOf = (id: string) => ({ "--accent": COACH_COLORS[id] ?? "#8b949e" }) as React.CSSProperties;
