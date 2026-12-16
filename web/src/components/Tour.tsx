import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { translations, type Lang } from "../i18n";
import type { OS } from "../os";
import { cursorSpot, placeCard, TOUR_STEPS, type Rect, type StepId } from "../tour";
import { OsDialog } from "./OsDialog";
import "../tour.css";

type Props = {
  lang: Lang;
  open: boolean;
  os: OS;
  onChangeOs: (os: OS) => void;
  /** Lets the page prepare itself for a step, e.g. open the upload card or switch to the leaderboard. */
  onStep: (id: StepId) => void;
  onClose: () => void;
};

const find = (target: string | null) =>
  target ? document.querySelector<HTMLElement>(`[data-tour="${target}"]`) : null;

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * The guided tour, played like a short video over the real page: everything dims except one element,
 * a cursor glides there and clicks, and every step moves on by itself. Pause, back, next and skip stay at hand.
 */
export function Tour({ lang, open, os, onChangeOs, onStep, onClose }: Props) {
  const t = translations[lang];
  const [i, setI] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [rect, setRect] = useState<Rect | null>(null);
  const [pos, setPos] = useState({ top: 0, left: 0 });
  // The cursor keeps its last place between steps, so it visibly travels instead of popping up.
  const [cursor, setCursor] = useState(() => ({
    top: (typeof window !== "undefined" ? window.innerHeight : 800) * 0.75,
    left: (typeof window !== "undefined" ? window.innerWidth : 1200) * 0.7,
  }));
  const cardRef = useRef<HTMLDivElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const step = TOUR_STEPS[i];
  const last = i === TOUR_STEPS.length - 1;

  useEffect(() => {
    if (!open) return;
    setI(0);
    // People who asked their system for less motion get the same tour, but step by step.
    setPlaying(!reducedMotion());
  }, [open]);

  // Let the page react first (the upload card opens, the leaderboard loads), then find, scroll to and measure the element.
  useEffect(() => {
    if (!open) return;
    onStep(step.id);
    let alive = true;
    const measure = () => {
      const el = find(step.target);
      if (!el) return false;
      const r = el.getBoundingClientRect();
      const box = { top: r.top, left: r.left, width: r.width, height: r.height };
      setRect(box);
      setCursor(cursorSpot(box));
      return true;
    };
    // The element may only appear a moment later (leaderboard data); look again a few times before giving up.
    const timers = [450, 900, 1600].map((ms, k) =>
      window.setTimeout(() => {
        if (!alive) return;
        if (k === 0) find(step.target)?.scrollIntoView({ block: "center", behavior: "auto" });
        if (!find(step.target)) return setRect(null);
        measure();
      }, ms),
    );
    setRect(null);
    const again = () => measure();
    window.addEventListener("resize", again);
    window.addEventListener("scroll", again, true);
    return () => {
      alive = false;
      timers.forEach(window.clearTimeout);
      window.removeEventListener("resize", again);
      window.removeEventListener("scroll", again, true);
    };
    // onStep is a fresh function on every render of the page; the step is what matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, i]);

  // The card changes height (e.g. other system chosen), so it is measured, not guessed.
  useLayoutEffect(() => {
    const c = cardRef.current;
    if (!open || !c) return;
    const place = () => setPos(placeCard(rect, { w: c.offsetWidth, h: c.offsetHeight }, { w: window.innerWidth, h: window.innerHeight }));
    place();
    const ro = new ResizeObserver(place);
    ro.observe(c);
    return () => ro.disconnect();
  }, [open, rect, i]);

  useEffect(() => {
    if (!open) return;
    nextRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight" && !last) setI((n) => n + 1);
      if (e.key === "ArrowLeft") setI((n) => Math.max(0, n - 1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, i, last, onClose]);

  if (!open) return null;
  const s = t.tour.steps[step.id];
  const pad = 8;
  const goTo = (n: number) => setI(Math.min(Math.max(n, 0), TOUR_STEPS.length - 1));
  // No element to show: the spot closes to a point in the middle like an iris, the page stays dimmed.
  const vw = typeof window !== "undefined" ? window.innerWidth : 1200;
  const vh = typeof window !== "undefined" ? window.innerHeight : 800;
  const spot: CSSProperties = rect
    ? { top: rect.top - pad, left: rect.left - pad, width: rect.width + 2 * pad, height: rect.height + 2 * pad }
    : { top: vh / 2, left: vw / 2, width: 0, height: 0 };

  return (
    <div className={`tour ${playing ? "" : "tour-paused"}`} role="dialog" aria-modal="true" aria-label={s.title}>
      <div className="tour-shield" />
      <div className={`tour-spot ${rect ? "" : "tour-spot-empty"}`} style={spot} />
      {rect && (
        <div
          key={i}
          className={`tour-cursor ${step.click ? "tour-cursor-click" : ""}`}
          style={{ top: cursor.top, left: cursor.left }}
          aria-hidden="true"
        >
          <svg viewBox="0 0 24 24"><path d="M3 2l7.5 19 2.6-7.9L21 10.5z" /></svg>
        </div>
      )}
      <div className={`tour-card ${step.id === "dialog" ? "tour-card-wide" : ""}`} ref={cardRef} style={{ top: pos.top, left: pos.left }}>
        <ol className="tour-progress" aria-label={t.tutorial.stepOf(i + 1, TOUR_STEPS.length)}>
          {TOUR_STEPS.map((st, k) => (
            <li key={st.id} className={k < i ? "tour-seg tour-seg-done" : "tour-seg"}>
              {k === i && st.ms > 0 && (
                <i
                  key={i}
                  className="tour-fill"
                  style={{ animationDuration: `${st.ms}ms` }}
                  onAnimationEnd={() => playing && !last && goTo(i + 1)}
                />
              )}
              {k === i && st.ms === 0 && <i className="tour-fill tour-fill-full" />}
            </li>
          ))}
        </ol>
        <div className="tour-body" onPointerDown={() => setPlaying(false)}>
          <p className="muted tour-count">{t.tutorial.stepOf(i + 1, TOUR_STEPS.length)}</p>
          <h3 className="tour-title">{s.title}</h3>
          <p className="tour-text">{s.text}</p>
          {step.id === "dialog" && <OsDialog lang={lang} os={os} onChangeOs={onChangeOs} />}
        </div>
        <div className="tour-nav">
          {!last && <button type="button" className="btn btn-ghost" onClick={onClose}>{t.tutorial.skip}</button>}
          <span className="tour-spacer" />
          {!last && (
            <button type="button" className="btn btn-secondary tour-play" aria-label={playing ? t.tutorial.pause : t.tutorial.play} title={playing ? t.tutorial.pause : t.tutorial.play} onClick={() => setPlaying((p) => !p)}>
              {playing ? "❚❚" : "▶"}
            </button>
          )}
          {i > 0 && <button type="button" className="btn btn-secondary" onClick={() => goTo(i - 1)}>{t.tutorial.back}</button>}
          {last && <button type="button" className="btn btn-secondary" onClick={() => { setPlaying(true); goTo(0); }}>{t.tutorial.replay}</button>}
          <button type="button" ref={nextRef} className="btn btn-primary" onClick={() => (last ? onClose() : goTo(i + 1))}>
            {last ? t.tutorial.done : t.tutorial.next}
          </button>
        </div>
      </div>
    </div>
  );
}
