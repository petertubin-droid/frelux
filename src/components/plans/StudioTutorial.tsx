/**
 * The guided Plan Studio tour.
 *
 * A card that walks the drafting board one control at a time and points at the
 * real control, not a picture of it. It is not modal: the page under it stays
 * live, so a visitor can press Add room while the step about adding rooms is
 * open and see what happens. On a desktop the card sits beside the control; on a
 * phone it is a sheet along the bottom edge, with the control scrolled into the
 * space above it, because a floating card on a 390 px screen covers the very
 * thing it is describing.
 *
 * Desktop and touch read different instructions from the same steps, and the
 * reader can switch between them, which is what an architect showing a client
 * the phone version from a desk needs.
 */
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  GraduationCap,
  Monitor,
  Smartphone,
  X,
} from "lucide-react";

import {
  TUTORIAL_MODE_LABELS,
  tutorialBody,
  tutorialSteps,
  type TutorialMode,
} from "@/content/plan-studio-tutorial";

export interface StudioTutorialProps {
  mode: TutorialMode;
  onModeChange: (mode: TutorialMode) => void;
  /** Index into the steps for `mode` to open on. */
  startAt?: number;
  /** `done` when the last step was finished, `skipped` otherwise. */
  onClose: (reason: "done" | "skipped") => void;
}

import {
  CARD_WIDTH,
  SPOTLIGHT_PAD,
  boxOf,
  findTutorialTarget,
  placeCard,
  prefersReducedMotion,
  type Box,
} from "@/lib/plans/tutorial-placement";

export default function StudioTutorial({
  mode,
  onModeChange,
  startAt = 0,
  onClose,
}: StudioTutorialProps) {
  const steps = tutorialSteps(mode);
  const [index, setIndex] = useState(() =>
    Math.min(Math.max(0, startAt), steps.length - 1),
  );
  const step = steps[Math.min(index, steps.length - 1)];
  const [target, setTarget] = useState<{
    element: HTMLElement | null;
    primary: boolean;
  }>({
    element: null,
    primary: false,
  });
  const [box, setBox] = useState<Box | null>(null);
  const [cardSize, setCardSize] = useState({ width: CARD_WIDTH, height: 260 });
  const cardRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const bodyId = useId();
  const last = index === steps.length - 1;

  // Switching screens keeps the reader on the same step where it exists.
  const switchMode = (next: TutorialMode) => {
    if (next === mode) return;
    const nextSteps = tutorialSteps(next);
    const same = nextSteps.findIndex((candidate) => candidate.id === step.id);
    setIndex(same >= 0 ? same : Math.min(index, nextSteps.length - 1));
    onModeChange(next);
  };

  // Find the control, and bring it into view.
  useEffect(() => {
    const found = findTutorialTarget(step);
    setTarget(found);
    const element = found.element;
    if (!element) return;
    const previousMargin = element.style.scrollMarginTop;
    // Clear the sticky site header; on a phone, also leave the control at the
    // top so the sheet along the bottom does not cover it.
    element.style.scrollMarginTop = mode === "touch" ? "140px" : "120px";
    element.scrollIntoView?.({
      behavior: prefersReducedMotion() ? "auto" : "smooth",
      block: mode === "touch" ? "start" : "center",
      inline: "nearest",
    });
    return () => {
      element.style.scrollMarginTop = previousMargin;
    };
  }, [step, mode]);

  // Follow the control while the page scrolls or the window changes size.
  useEffect(() => {
    let frame = 0;
    const measure = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => setBox(boxOf(target.element)));
    };
    measure();
    window.addEventListener("scroll", measure, {
      passive: true,
      capture: true,
    });
    window.addEventListener("resize", measure);
    // Smooth scrolling moves the control after the first measure.
    const settle = window.setTimeout(measure, 450);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(settle);
      window.removeEventListener("scroll", measure, { capture: true });
      window.removeEventListener("resize", measure);
    };
  }, [target]);

  // The card's own size decides where it fits, and it changes with every step
  // and with the window, so it is watched rather than measured once.
  useLayoutEffect(() => {
    const card = cardRef.current;
    if (!card) return;
    const measure = () => {
      const rect = card.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      setCardSize((current) =>
        current.width === rect.width && current.height === rect.height
          ? current
          : { width: rect.width, height: rect.height },
      );
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(card);
    return () => observer.disconnect();
  }, [mode]);

  // The card takes focus as it opens and on each step, so a screen reader
  // reads the new step and the keyboard is where the buttons are.
  useEffect(() => {
    cardRef.current?.focus({ preventScroll: true });
  }, [step.id]);

  const close = useCallback(
    (reason: "done" | "skipped") => onClose(reason),
    [onClose],
  );
  const next = () => (last ? close("done") : setIndex((value) => value + 1));
  const back = () => setIndex((value) => Math.max(0, value - 1));

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      // The tour is not modal, and Escape already means something on the page:
      // it lets go of a room on the board and stops drawing a wall. So Escape
      // closes the tour only from the tour itself or from nowhere in
      // particular, never from the board or a field the reader is using.
      const target = event.target;
      const fromPage =
        target instanceof Element &&
        target !== document.body &&
        target !== document.documentElement &&
        !cardRef.current?.contains(target);
      if (fromPage) return;
      event.preventDefault();
      close("skipped");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [close]);

  const onCardKeyDown = (event: React.KeyboardEvent) => {
    const tag = (event.target as HTMLElement).tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    if (event.key === "ArrowRight") {
      event.preventDefault();
      next();
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      back();
    }
  };

  const touch = mode === "touch";
  const viewport =
    typeof window === "undefined"
      ? { width: 1280, height: 800 }
      : { width: window.innerWidth, height: window.innerHeight };
  const place = touch ? null : placeCard(box, cardSize, viewport);

  // Portalled to the body: a transformed or filtered ancestor (the site's
  // layout has both) turns position: fixed into position: absolute, and the
  // card and ring then land wherever that ancestor is, not on the screen.
  return createPortal(
    <>
      {/* The spotlight: a ring around the control and a dimmed page around
          it. It takes no pointer events, so the control can still be used. */}
      {box ? (
        <div
          aria-hidden
          data-tutorial-spotlight
          className="pointer-events-none fixed z-[95] rounded-xl ring-2 ring-primary ring-offset-2 ring-offset-background transition-all duration-200 motion-reduce:transition-none"
          style={{
            top: box.top - SPOTLIGHT_PAD,
            left: box.left - SPOTLIGHT_PAD,
            width: box.width + SPOTLIGHT_PAD * 2,
            height: box.height + SPOTLIGHT_PAD * 2,
            boxShadow: "0 0 0 9999px rgba(15, 23, 42, 0.38)",
          }}
        />
      ) : (
        <div
          aria-hidden
          className="pointer-events-none fixed inset-0 z-[95] bg-slate-900/40"
        />
      )}

      <div
        ref={cardRef}
        role="dialog"
        aria-modal="false"
        aria-labelledby={titleId}
        aria-describedby={bodyId}
        tabIndex={-1}
        data-tutorial-card={mode}
        onKeyDown={onCardKeyDown}
        className={
          touch
            ? "fixed inset-x-0 bottom-0 z-[100] max-h-[52svh] overflow-y-auto rounded-t-2xl border-t border-border bg-card px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 shadow-2xl outline-none"
            : "fixed z-[100] w-[360px] max-w-[calc(100vw-24px)] rounded-2xl border border-border bg-card p-4 shadow-2xl outline-none transition-[top,left] duration-200 motion-reduce:transition-none"
        }
        style={place ? { top: place.top, left: place.left } : undefined}
      >
        {touch ? (
          <div
            aria-hidden
            className="mx-auto mb-2 h-1 w-10 rounded-full bg-muted-foreground/30"
          />
        ) : null}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <GraduationCap className="h-4 w-4" aria-hidden />
            </span>
            <p
              className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground"
              aria-live="polite"
            >
              Step {index + 1} of {steps.length}
            </p>
          </div>
          <button
            type="button"
            onClick={() => close("skipped")}
            aria-label="Close the tutorial"
            className="-mr-1 -mt-1 rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>

        <h2
          id={titleId}
          className="mt-2 font-display text-lg font-bold leading-snug text-foreground"
        >
          {step.title}
        </h2>
        <p
          id={bodyId}
          className="mt-1.5 text-sm leading-relaxed text-muted-foreground"
        >
          {tutorialBody(step, mode)}
        </p>
        {!target.primary && step.needs ? (
          <p className="mt-2 rounded-lg bg-amber-500/10 px-2.5 py-1.5 text-xs text-amber-800 dark:text-amber-300">
            {step.needs}
          </p>
        ) : null}
        {step.pro ? (
          <p className="mt-2 rounded-lg border border-primary/20 bg-primary/5 px-2.5 py-1.5 text-xs text-foreground">
            <span className="font-semibold text-primary">For architects: </span>
            {step.pro}
          </p>
        ) : null}

        {/* Progress, and a way to jump: a returning reader wants one step. */}
        <div
          className="mt-3 flex flex-wrap gap-1"
          role="group"
          aria-label="Tutorial steps"
        >
          {steps.map((item, position) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setIndex(position)}
              aria-label={`Go to step ${position + 1}`}
              title={item.title}
              aria-current={position === index ? "step" : undefined}
              className={
                "h-1.5 rounded-full transition-all " +
                (position === index
                  ? "w-5 bg-primary"
                  : position < index
                    ? "w-2.5 bg-primary/50"
                    : "w-2.5 bg-muted-foreground/25 hover:bg-muted-foreground/50")
              }
            />
          ))}
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <div
            role="group"
            aria-label="Instructions for"
            className="inline-flex rounded-lg border border-border p-0.5"
          >
            {(["desktop", "touch"] as const).map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={mode === option}
                onClick={() => switchMode(option)}
                className={
                  "inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium " +
                  (mode === option
                    ? "bg-primary/10 text-foreground"
                    : "text-muted-foreground hover:bg-accent")
                }
              >
                {option === "desktop" ? (
                  <Monitor className="h-3 w-3" aria-hidden />
                ) : (
                  <Smartphone className="h-3 w-3" aria-hidden />
                )}
                {TUTORIAL_MODE_LABELS[option]}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={back}
              disabled={index === 0}
              className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 text-sm font-medium hover:bg-accent disabled:opacity-40"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden /> Back
            </button>
            <button
              type="button"
              onClick={next}
              className="inline-flex items-center gap-1 rounded-lg bg-primary px-3 py-1.5 text-sm font-semibold text-primary-foreground hover:opacity-90"
            >
              {last ? (
                <>
                  <Check className="h-3.5 w-3.5" aria-hidden /> Finish
                </>
              ) : (
                <>
                  Next <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </>,
    document.body,
  );
}
