import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";

export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export type SpringOptions = {
  stiffness?: number;
  damping?: number;
  mass?: number;
  steps?: number;
};

/**
 * Generates sampled spring keyframes from `from` to `to` using semi-implicit Euler integration.
 */
export function springKeyframes(
  from: number,
  to: number,
  opts: SpringOptions = {}
): number[] {
  if (!Number.isFinite(from) || !Number.isFinite(to)) {
    return [0];
  }
  if (from === to) {
    return [to];
  }

  const stiffness = opts.stiffness ?? 290;
  const damping = opts.damping ?? 24;
  const mass = opts.mass ?? 1;
  const steps = Math.max(2, Math.trunc(opts.steps ?? 32));
  const dt = 1 / 60;

  const frames: number[] = [from];
  let x = from;
  let v = 0;

  for (let i = 1; i < steps - 1; i++) {
    const force = -stiffness * (x - to) - damping * v;
    const accel = force / mass;
    v += accel * dt;
    x += v * dt;
    frames.push(Number(x.toFixed(4)));
  }

  frames.push(to);
  return frames;
}

type DocWithViewTransition = Document & {
  startViewTransition?: (callback: () => void) => { ready?: Promise<void>; finished?: Promise<void> };
};

/**
 * Runs a React state update inside `document.startViewTransition` when supported and allowed.
 */
export function startViewTransitionSafe(update: () => void): void {
  if (typeof document === "undefined" || prefersReducedMotion()) {
    update();
    return;
  }

  const doc = document as DocWithViewTransition;
  if (typeof doc.startViewTransition !== "function") {
    update();
    return;
  }

  try {
    const transition = doc.startViewTransition(() => {
      flushSync(update);
    });
    // A skipped transition (e.g. tab hidden) still runs the update but rejects `ready`; nothing to handle.
    transition.ready?.catch(() => {});
  } catch {
    update();
  }
}

/**
 * Smoothly rolls a displayed integer toward `target` with exponential ease-out.
 */
export function useAnimatedNumber(target: number, durationMs = 440): number {
  const safeTarget = Number.isFinite(target) ? Math.round(target) : 0;
  const [display, setDisplay] = useState<number>(safeTarget);
  const currentRef = useRef<number>(safeTarget);

  useEffect(() => {
    if (prefersReducedMotion() || durationMs <= 0 || currentRef.current === safeTarget) {
      currentRef.current = safeTarget;
      setDisplay(safeTarget);
      return;
    }

    const startValue = currentRef.current;
    const delta = safeTarget - startValue;
    let rafId = 0;
    const startTime = performance.now();

    function tick(now: number) {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      const eased = progress === 1 ? 1 : 1 - Math.pow(2, -10 * progress);
      const next = Math.round(startValue + delta * eased);

      currentRef.current = next;
      setDisplay(next);

      if (progress < 1) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        currentRef.current = safeTarget;
        setDisplay(safeTarget);
      }
    }

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [safeTarget, durationMs]);

  return display;
}
