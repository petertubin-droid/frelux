/**
 * The fixed parts of the Plan Studio page around the editor: what it does,
 * how it works, questions and related tools. They take no state, so they live
 * apart from the editor. Moved out of src/pages/PlanStudio.tsx unchanged.
 */
import { Coins, DoorOpen, LandPlot, PencilRuler } from "lucide-react";

import { RelatedTools } from "@/components/seo/SeoSections";
import EstimateDisclaimer from "@/components/calculators/EstimateDisclaimer";
import { PLAN_STUDIO_FAQS } from "@/content/plan-studio";
import { FLOOR_PLAN_OCR_PATH } from "@/content/floor-plan-ocr";

/** The four things the studio answers, shown above the board. */
const STUDIO_HIGHLIGHTS = [
  {
    icon: PencilRuler,
    title: "Draw room by room",
    body: "A 50 mm grid, every floor, and the outline reshaped by dragging a wall.",
  },
  {
    icon: DoorOpen,
    title: "Doors and windows",
    body: "Standard sizes for your market, placed on the chosen wall in one click.",
  },
  {
    icon: LandPlot,
    title: "Fit to the plot",
    body: "Plot size and setbacks in your units, with a site plan drawn to scale.",
  },
  {
    icon: Coins,
    title: "Quantities and cost",
    body: "Areas and blocks in every market; cost where the market has reference prices.",
  },
] as const;

/** From a blank board to a priced building. */
const STUDIO_STEPS = [
  {
    title: "Start a plan",
    body: "Open a published plan, read one from a photo, or start with a blank board and add rooms.",
  },
  {
    title: "Draw and place openings",
    body: "Size and move each room, draw the other floors, and hang doors and windows on the walls.",
  },
  {
    title: "Check the plot",
    body: "Choose your plot and setbacks. A building that runs past a setback is flagged and cannot be handed on.",
  },
  {
    title: "Measure and price",
    body: "Read the live quantities, then use the plan in the calculators so every trade measures the same rooms.",
  },
] as const;

/** The four answers a plan owes, above the board. */
export function StudioHighlights() {
  return (
    <ul
      aria-label="What Plan Studio does"
      className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
    >
      {STUDIO_HIGHLIGHTS.map((item) => (
        <li
          key={item.title}
          className="flex gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm"
        >
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <item.icon className="h-4 w-4" aria-hidden />
          </span>
          <div>
            <p className="text-sm font-semibold text-foreground">
              {item.title}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">{item.body}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}

/** From a blank board to a priced building. */
export function StudioHowItWorks() {
  return (
    <section
      id="studio-how"
      aria-labelledby="studio-how-heading"
      className="scroll-mt-24 pt-6"
    >
      <h2
        id="studio-how-heading"
        className="font-display text-2xl font-bold tracking-tight"
      >
        How it works
      </h2>
      <ol className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {STUDIO_STEPS.map((step, index) => (
          <li
            key={step.title}
            className="relative rounded-2xl border border-border bg-card p-5"
          >
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
              {index + 1}
            </span>
            <h3 className="mt-3 font-display text-base font-bold">
              {step.title}
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">{step.body}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** The page's questions, the same ones in its FAQ schema. */
export function StudioFaq() {
  return (
    <section
      id="studio-faq"
      aria-labelledby="studio-faq-heading"
      className="scroll-mt-24"
    >
      <h2
        id="studio-faq-heading"
        className="font-display text-2xl font-bold tracking-tight"
      >
        Questions
      </h2>
      <dl className="mt-4 grid gap-4 md:grid-cols-2">
        {PLAN_STUDIO_FAQS.map((entry) => (
          <div
            key={entry.question}
            className="rounded-2xl border border-border bg-card p-5"
          >
            <dt className="font-semibold text-foreground">{entry.question}</dt>
            <dd className="mt-2 text-sm text-muted-foreground">
              {entry.answer}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/** Where to take the plan next, and what the numbers are not. */
export function StudioRelatedAndDisclaimer() {
  return (
    <>
      <RelatedTools
        title="Measure and price the plan you draw"
        links={[
          {
            label: "Floor plan OCR",
            path: FLOOR_PLAN_OCR_PATH,
            description: "Read rooms and sizes off a photo of a drawing",
          },
          {
            label: "Build-to-Roof Estimator",
            path: "/build-to-roof-estimator",
            description: "Foundation to roof materials and cost",
          },
          {
            label: "Design plans",
            path: "/design-plans",
            description: "Published plans with room and opening schedules",
          },
          {
            label: "Building types",
            path: "/building-types",
            description: "Room schedules for every building type",
          },
        ]}
      />

      <EstimateDisclaimer text="Plan Studio measures the rooms you draw and prices them with reference rates where your market has them. It is not an architectural or structural design: have a qualified professional check the plan, the setbacks and the quantities before you build, order or quote." />
    </>
  );
}
