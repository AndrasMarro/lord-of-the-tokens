import { describe, expect, it } from "vitest";
import { cursorSpot, placeCard, TOUR_STEPS } from "./tour";

const vp = { w: 1280, h: 800 };
const card = { w: 360, h: 200 };

describe("placeCard", () => {
  it("goes below the element, centred on it", () => {
    expect(placeCard({ top: 100, left: 500, width: 200, height: 40 }, card, vp)).toEqual({ top: 154, left: 420 });
  });
  it("goes above when there is no room below", () => {
    expect(placeCard({ top: 700, left: 500, width: 200, height: 40 }, card, vp)).toEqual({ top: 700 - 14 - 200, left: 420 });
  });
  it("stays inside the screen horizontally", () => {
    expect(placeCard({ top: 100, left: 0, width: 40, height: 40 }, card, vp).left).toBe(12);
    expect(placeCard({ top: 100, left: 1260, width: 20, height: 40 }, card, vp).left).toBe(1280 - 360 - 12);
  });
  it("is centred without an element or when it fits nowhere", () => {
    expect(placeCard(null, card, vp)).toEqual({ top: 300, left: 460 });
    expect(placeCard({ top: 150, left: 500, width: 200, height: 600 }, card, vp)).toEqual({ top: 300, left: 460 });
  });
  it("is a bottom sheet on narrow screens", () => {
    expect(placeCard({ top: 100, left: 20, width: 100, height: 40 }, { w: 366, h: 220 }, { w: 390, h: 800 })).toEqual({ top: 568, left: 12 });
  });
});

describe("TOUR_STEPS", () => {
  it("has unique ids", () => {
    expect(new Set(TOUR_STEPS.map((s) => s.id)).size).toBe(TOUR_STEPS.length);
  });
  it("plays every step for a while, except the closing card that waits", () => {
    for (const s of TOUR_STEPS.slice(0, -1)) expect(s.ms).toBeGreaterThan(0);
    const last = TOUR_STEPS[TOUR_STEPS.length - 1];
    expect(last.id).toBe("done");
    expect(last.ms).toBe(0);
  });
  it("only asks for the two pages the app has", () => {
    expect(new Set(TOUR_STEPS.map((s) => s.route))).toEqual(new Set(["overview", "leaderboard"]));
  });
});

describe("cursorSpot", () => {
  it("points near the top left of a big element and at the middle of a small one", () => {
    expect(cursorSpot({ top: 100, left: 50, width: 900, height: 500 })).toEqual({ left: 170, top: 136 });
    expect(cursorSpot({ top: 10, left: 10, width: 40, height: 20 })).toEqual({ left: 30, top: 20 });
  });
});
