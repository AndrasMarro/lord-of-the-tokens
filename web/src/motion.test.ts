import { describe, expect, it } from "vitest";
import { springKeyframes } from "./motion";

describe("springKeyframes", () => {
  it("starts at `from`, ends at `to`, and converges smoothly", () => {
    const frames = springKeyframes(120, 0, { steps: 36 });
    expect(frames.length).toBe(36);
    expect(frames[0]).toBe(120);
    expect(frames[frames.length - 1]).toBe(0);
    for (const value of frames) {
      expect(Number.isFinite(value)).toBe(true);
    }
    expect(Math.abs(frames[frames.length - 2])).toBeLessThan(8);
  });

  it("returns a single settled frame when `from === to`", () => {
    expect(springKeyframes(42, 42)).toEqual([42]);
  });
});
