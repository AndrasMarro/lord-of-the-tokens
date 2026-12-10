export type StepId = "folder" | "dialog" | "chart" | "tools" | "leaderboard" | "account" | "done";

/** `target` is the value of the `data-tour` attribute of the element to highlight; null = centred card. */
export const TOUR_STEPS: Array<{ id: StepId; target: string | null }> = [
  { id: "folder", target: "folder" },
  { id: "dialog", target: null },
  { id: "chart", target: "chart" },
  { id: "tools", target: "tools" },
  { id: "leaderboard", target: "nav-leaderboard" },
  { id: "account", target: "account" },
  { id: "done", target: null },
];

export type Rect = { top: number; left: number; width: number; height: number };

/**
 * Where the explanation card goes: below the highlighted element, else above it, else centred.
 * No element: centred. Narrow screens: pinned to the bottom edge like a sheet.
 */
export function placeCard(
  rect: Rect | null,
  card: { w: number; h: number },
  vp: { w: number; h: number },
  gap = 14,
  margin = 12,
): { top: number; left: number } {
  const clampX = (x: number) => Math.max(margin, Math.min(x, vp.w - card.w - margin));
  const centred = { top: Math.max(margin, (vp.h - card.h) / 2), left: clampX((vp.w - card.w) / 2) };
  if (vp.w < 720) return { top: Math.max(margin, vp.h - card.h - margin), left: clampX((vp.w - card.w) / 2) };
  if (!rect) return centred;
  const below = rect.top + rect.height + gap;
  if (below + card.h <= vp.h - margin) return { top: below, left: clampX(rect.left + rect.width / 2 - card.w / 2) };
  const above = rect.top - gap - card.h;
  if (above >= margin) return { top: above, left: clampX(rect.left + rect.width / 2 - card.w / 2) };
  return centred;
}
