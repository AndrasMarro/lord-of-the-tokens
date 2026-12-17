export type StepId = "folder" | "dialog" | "chart" | "tools" | "streak" | "coach" | "leaderboard" | "titles" | "account" | "done";

export type TourStep = {
  id: StepId;
  /** Value of the `data-tour` attribute of the element to highlight; null = centred card. */
  target: string | null;
  /** The page this step is shown on; the tour switches to it before the step starts. */
  route: "overview" | "leaderboard";
  /** How long the step plays on its own, in ms. 0 = it stays until the viewer moves on. */
  ms: number;
  /** The cursor clicks the element at the end of its way there. */
  click?: boolean;
};

/** The tour plays like a short video: every step runs for `ms`, then the next one starts. */
export const TOUR_STEPS: TourStep[] = [
  { id: "folder", target: "folder", route: "overview", ms: 6500, click: true },
  { id: "dialog", target: null, route: "overview", ms: 10000 },
  { id: "chart", target: "chart", route: "overview", ms: 6500 },
  { id: "tools", target: "tools", route: "overview", ms: 5500, click: true },
  { id: "streak", target: "streak", route: "overview", ms: 6000 },
  { id: "coach", target: "coach", route: "overview", ms: 6500 },
  { id: "leaderboard", target: "nav-leaderboard", route: "overview", ms: 5500, click: true },
  { id: "titles", target: "lords", route: "leaderboard", ms: 7500 },
  { id: "account", target: "account", route: "leaderboard", ms: 6000, click: true },
  { id: "done", target: null, route: "leaderboard", ms: 0 },
];

/** Where the cursor's tip points: inside the element, near its top left so it never covers the middle. */
export function cursorSpot(rect: Rect): { top: number; left: number } {
  return { left: rect.left + Math.min(rect.width / 2, 120), top: rect.top + Math.min(rect.height / 2, 36) };
}

export type Rect = { top: number; left: number; width: number; height: number };

/**
 * Where the explanation card goes: below the highlighted element, else above it, else centred.
 * No element: centred. Narrow screens: pinned to the bottom edge like a sheet.
 */
const CARD_GAP = 14;
const CARD_MARGIN = 12;

export function placeCard(
  rect: Rect | null,
  card: { w: number; h: number },
  vp: { w: number; h: number },
): { top: number; left: number } {
  const clampX = (x: number) => Math.max(CARD_MARGIN, Math.min(x, vp.w - card.w - CARD_MARGIN));
  const centred = { top: Math.max(CARD_MARGIN, (vp.h - card.h) / 2), left: clampX((vp.w - card.w) / 2) };
  if (vp.w < 720) return { top: Math.max(CARD_MARGIN, vp.h - card.h - CARD_MARGIN), left: clampX((vp.w - card.w) / 2) };
  if (!rect) return centred;
  const below = rect.top + rect.height + CARD_GAP;
  if (below + card.h <= vp.h - CARD_MARGIN) return { top: below, left: clampX(rect.left + rect.width / 2 - card.w / 2) };
  const above = rect.top - CARD_GAP - card.h;
  if (above >= CARD_MARGIN) return { top: above, left: clampX(rect.left + rect.width / 2 - card.w / 2) };
  return centred;
}
