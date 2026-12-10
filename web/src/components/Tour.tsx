import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { translations, type Lang } from "../i18n";
import type { OS } from "../os";
import { placeCard, TOUR_STEPS, type Rect, type StepId } from "../tour";
import { OsDialog } from "./OsDialog";
import "../tour.css";

type Props = {
  lang: Lang;
  open: boolean;
  os: OS;
  onChangeOs: (os: OS) => void;
  /** Lets the page prepare itself for a step, e.g. open the upload card. */
  onStep: (id: StepId) => void;
  onClose: () => void;
};

const find = (target: string | null) =>
  target ? document.querySelector<HTMLElement>(`[data-tour="${target}"]`) : null;

/** Guided walk over the real page: dims everything, rings one element and explains it. */
export function Tour({ lang, open, os, onChangeOs, onStep, onClose }: Props) {
  const t = translations[lang];
  const [i, setI] = useState(0);
  const [rect, setRect] = useState<Rect | null>(null);
  const [pos, setPos] = useState({ top: 0, left: 0 });
  const cardRef = useRef<HTMLDivElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const step = TOUR_STEPS[i];
  const last = i === TOUR_STEPS.length - 1;

  useEffect(() => {
    if (open) setI(0);
  }, [open]);

  // Let the page react first (the upload card opens with an animation), then find, scroll to and measure the element.
  useEffect(() => {
    if (!open) return;
    onStep(step.id);
    const measure = () => {
      const el = find(step.target);
      if (!el) return setRect(null);
      const r = el.getBoundingClientRect();
      setRect({ top: r.top, left: r.left, width: r.width, height: r.height });
    };
    const timer = window.setTimeout(() => {
      find(step.target)?.scrollIntoView({ block: "center", behavior: "auto" });
      measure();
    }, 450);
    setRect(null);
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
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
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, i, onClose]);

  if (!open) return null;
  const s = t.tour.steps[step.id];
  const pad = 8;

  return (
    <div className="tour" role="dialog" aria-modal="true" aria-label={s.title}>
      <div className="tour-shield" />
      {rect && (
        <div className="tour-spot" style={{ top: rect.top - pad, left: rect.left - pad, width: rect.width + 2 * pad, height: rect.height + 2 * pad }} />
      )}
      <div className={`tour-card ${step.id === "dialog" ? "tour-card-wide" : ""}`} ref={cardRef} style={{ top: pos.top, left: pos.left }}>
        <p className="muted tour-count">{t.tutorial.stepOf(i + 1, TOUR_STEPS.length)}</p>
        <h3 className="tour-title">{s.title}</h3>
        <p className="tour-text">{s.text}</p>
        {step.id === "dialog" && <OsDialog lang={lang} os={os} onChangeOs={onChangeOs} />}
        <div className="tour-nav">
          {!last && <button type="button" className="btn btn-ghost" onClick={onClose}>{t.tutorial.skip}</button>}
          <span className="tour-spacer" />
          {i > 0 && <button type="button" className="btn btn-secondary" onClick={() => setI(i - 1)}>{t.tutorial.back}</button>}
          <button type="button" ref={nextRef} className="btn btn-primary" onClick={() => (last ? onClose() : setI(i + 1))}>
            {last ? t.tutorial.done : t.tutorial.next}
          </button>
        </div>
      </div>
    </div>
  );
}
