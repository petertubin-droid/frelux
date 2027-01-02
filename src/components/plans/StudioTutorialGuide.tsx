/**
 * The written Plan Studio tutorial: the same steps as the guided tour, laid out
 * as a list in the shared page section structure so it matches the FAQ
 * accordion, About This Tool and Related Tools sections. Clicking a step opens
 * and highlights it, one at a time, and an open step can start the tour there.
 */
import { memo, useState } from "react";
import {
  ChevronDown,
  Hand,
  Keyboard,
  Monitor,
  PlayCircle,
  Smartphone,
} from "lucide-react";
import {
  PLAN_STUDIO_GESTURES,
  PLAN_STUDIO_SHORTCUTS,
  TUTORIAL_MODE_LABELS,
  tutorialBody,
  tutorialSteps,
  type TutorialMode,
} from "@/content/plan-studio-tutorial";

export interface StudioTutorialGuideProps {
  mode: TutorialMode;
  onModeChange: (mode: TutorialMode) => void;
  /** Open the guided tour at this step of `mode`. */
  onShowStep: (index: number) => void;
}

function StudioTutorialGuide({
  mode,
  onModeChange,
  onShowStep,
}: StudioTutorialGuideProps) {
  const steps = tutorialSteps(mode);
  // The open step. The first is open to begin with; clicking an open step
  // closes it. Switching screens keeps the index, clamped to the new set.
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  const activeIndex =
    openIndex === null ? null : Math.min(openIndex, steps.length - 1);
  const legend =
    mode === "desktop" ? PLAN_STUDIO_SHORTCUTS : PLAN_STUDIO_GESTURES;

  return (
    <section
      id="studio-tutorial"
      aria-labelledby="studio-tutorial-heading"
      className="mx-auto max-w-7xl scroll-mt-24 px-4 py-10 sm:px-6 lg:px-8"
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <h2
            id="studio-tutorial-heading"
            className="text-2xl font-bold tracking-tight text-foreground dark:text-primary-foreground"
          >
            Tutorial: using Plan Studio step by step
          </h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            For homeowners sketching a first plan and for architects drafting to
            a brief. Pick your screen; every step can be shown on the board.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="tablist"
            aria-label="Tutorial for"
            className="inline-flex rounded-xl border border-border/60 bg-card p-1"
          >
            {(["desktop", "touch"] as const).map((option) => (
              <button
                key={option}
                type="button"
                role="tab"
                id={`studio-tutorial-tab-${option}`}
                aria-selected={mode === option}
                aria-controls="studio-tutorial-panel"
                tabIndex={mode === option ? 0 : -1}
                onClick={() => onModeChange(option)}
                onKeyDown={(event) => {
                  // Tabs move with the arrow keys, Home and End, as a screen
                  // reader user expects of a tab list.
                  const keys: Record<string, TutorialMode> = {
                    ArrowLeft: "desktop",
                    ArrowRight: "touch",
                    Home: "desktop",
                    End: "touch",
                  };
                  const next = keys[event.key];
                  if (!next) return;
                  event.preventDefault();
                  onModeChange(next);
                  globalThis.document
                    ?.getElementById(`studio-tutorial-tab-${next}`)
                    ?.focus();
                }}
                className={
                  "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors " +
                  (mode === option
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-accent")
                }
              >
                {option === "desktop" ? (
                  <Monitor className="h-4 w-4" aria-hidden />
                ) : (
                  <Smartphone className="h-4 w-4" aria-hidden />
                )}
                {TUTORIAL_MODE_LABELS[option]}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => onShowStep(0)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-primary/40 bg-primary/5 px-3 py-2 text-sm font-semibold text-primary hover:bg-primary/10"
          >
            <PlayCircle className="h-4 w-4" aria-hidden /> Start the guided tour
          </button>
        </div>
      </div>

      <div
        id="studio-tutorial-panel"
        role="tabpanel"
        aria-labelledby={`studio-tutorial-tab-${mode}`}
        className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]"
      >
        {/* A list, not a grid: one step open at a time, like the FAQ below, so
            the section stays short. Every step's text stays in the page (the
            closed ones are hidden), so crawlers and find-in-page still see it. */}
        <ol className="space-y-3" aria-label="Tutorial steps">
          {steps.map((step, index) => {
            const open = index === activeIndex;
            const headerId = `studio-tutorial-step-${step.id}-header`;
            const bodyId = `studio-tutorial-step-${step.id}-body`;
            return (
              <li
                key={step.id}
                data-tutorial-step={step.id}
                data-active={open ? "true" : undefined}
                className={
                  "overflow-hidden rounded-xl border transition-colors " +
                  (open
                    ? "border-primary/50 bg-primary/5 shadow-sm ring-1 ring-primary/20"
                    : "border-border/60 bg-card hover:border-primary/30")
                }
              >
                {/* The whole row opens the step. Its button is named by the
                    step number, not the title: titles such as "Add rooms and
                    spaces" would otherwise share a name with the board's own
                    Add room button, for voice control and screen readers. */}
                {/* A pointer convenience only: the step's own button below is
                    the keyboard and screen-reader control, so the row stays
                    out of the accessibility tree. */}
                <div
                  role="presentation"
                  onClick={() => setOpenIndex(open ? null : index)}
                  className="flex w-full cursor-pointer items-start justify-between gap-3 px-4 py-4 text-left sm:px-5"
                >
                  <h3
                    id={headerId}
                    className="m-0 flex min-w-0 flex-1 items-baseline gap-3"
                  >
                    <span aria-hidden="true" className="faq-marker shrink-0">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <span
                      className={
                        "faq-question min-w-0 break-words " +
                        (open ? "text-primary dark:text-primary" : "")
                      }
                    >
                      {step.title}
                    </span>
                  </h3>
                  <button
                    type="button"
                    aria-label={`Tutorial step ${index + 1}`}
                    aria-describedby={headerId}
                    aria-expanded={open}
                    aria-controls={bodyId}
                    onClick={(event) => {
                      event.stopPropagation();
                      setOpenIndex(open ? null : index);
                    }}
                    className="-m-1 shrink-0 rounded-md p-1 text-muted-foreground hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
                  >
                    <ChevronDown
                      aria-hidden
                      className={
                        "h-4 w-4 transition-transform duration-200 " +
                        (open ? "rotate-180 text-primary" : "")
                      }
                    />
                  </button>
                </div>
                <div
                  id={bodyId}
                  role="region"
                  aria-labelledby={headerId}
                  hidden={!open}
                  className="px-4 pb-5 sm:px-5 sm:pl-[3.35rem]"
                >
                  <p className="faq-answer max-w-[68ch] break-words">
                    {tutorialBody(step, mode)}
                  </p>
                  {step.pro ? (
                    <p className="mt-3 rounded-lg border border-primary/20 bg-background/60 px-3 py-2 text-xs leading-5">
                      <span className="font-semibold text-primary">
                        For architects:{" "}
                      </span>
                      {step.pro}
                    </p>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => onShowStep(index)}
                    aria-label={`Show me step ${index + 1} on the board`}
                    className="mt-3 inline-flex w-fit items-center gap-1 text-xs font-semibold text-primary hover:underline"
                  >
                    <PlayCircle className="h-3.5 w-3.5" aria-hidden /> Show me
                  </button>
                </div>
              </li>
            );
          })}
        </ol>

        <aside
          aria-labelledby="studio-tutorial-legend"
          className="h-fit rounded-xl border border-border/60 bg-card p-5 lg:sticky lg:top-24"
        >
          <h3
            id="studio-tutorial-legend"
            className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-muted-foreground"
          >
            {mode === "desktop" ? (
              <Keyboard className="h-4 w-4" aria-hidden />
            ) : (
              <Hand className="h-4 w-4" aria-hidden />
            )}
            {mode === "desktop" ? "Keyboard and mouse" : "Touch gestures"}
          </h3>
          <dl className="mt-3 divide-y divide-border/60 text-sm">
            {legend.map((item) => (
              <div
                key={item.keys}
                className="flex items-start justify-between gap-3 py-2"
              >
                <dt>
                  <kbd className="whitespace-nowrap rounded-md border border-border bg-muted px-1.5 py-0.5 font-mono text-[11px] text-foreground">
                    {item.keys}
                  </kbd>
                </dt>
                <dd className="text-right text-xs text-muted-foreground">
                  {item.action}
                </dd>
              </div>
            ))}
          </dl>
          {mode === "desktop" ? (
            <p className="mt-3 text-xs text-muted-foreground">
              On a Mac, use ⌘ for Ctrl.
            </p>
          ) : null}
        </aside>
      </div>
    </section>
  );
}

// Static copy beside a busy editor: skip re-rendering unless the mode changes.
export default memo(StudioTutorialGuide);
