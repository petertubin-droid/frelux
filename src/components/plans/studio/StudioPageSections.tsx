/**
 * The fixed parts of the Plan Studio page around the editor: highlights,
 * how it works, About This Tool, FAQs and related tools. Uses the shared
 * FRELUX page utilities (AboutThisToolSection, FaqItemsWithSchema, RelatedTools,
 * EstimateDisclaimer) so Plan Studio matches every other tool page on the site.
 */
import { Coins, DoorOpen, LandPlot, PencilRuler } from "lucide-react";
import AboutThisToolSection from "@/components/calculators/AboutThisToolSection";
import { FaqItemsWithSchema } from "@/components/seo/ToolFaqs";
import { RelatedTools } from "@/components/seo/SeoSections";
import EstimateDisclaimer from "@/components/calculators/EstimateDisclaimer";
import {
  PLAN_STUDIO_ABOUT,
  PLAN_STUDIO_FAQS,
  PLAN_STUDIO_RELATED_LINKS,
} from "@/content/plan-studio";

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
      className="grid grid-cols-1 divide-y divide-border/70 overflow-hidden rounded-xl border border-border/80 bg-card sm:grid-cols-2 sm:divide-y-0 xl:grid-cols-4 xl:divide-x"
    >
      {STUDIO_HIGHLIGHTS.map((item) => (
        <li
          key={item.title}
          className="flex gap-3 px-4 py-3.5 sm:border-b sm:border-border/70 sm:odd:border-r xl:border-b-0 xl:odd:border-r-0"
        >
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-600/10 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300">
            <item.icon className="h-4 w-4" aria-hidden />
          </span>
          <div className="min-w-0">
            <p className="text-[13px] font-semibold tracking-tight text-foreground">
              {item.title}
            </p>
            <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
              {item.body}
            </p>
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
      className="mx-auto max-w-7xl scroll-mt-24 px-4 pt-8 sm:px-6 lg:px-8"
    >
      <h2
        id="studio-how-heading"
        className="text-2xl font-bold tracking-tight text-foreground dark:text-primary-foreground"
      >
        How it works
      </h2>
      <ol className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {STUDIO_STEPS.map((step, index) => (
          <li
            key={step.title}
            className="relative rounded-xl border border-border/60 bg-card p-5"
          >
            <span
              aria-hidden="true"
              className="faq-marker inline-flex text-xs font-bold"
            >
              {String(index + 1).padStart(2, "0")}
            </span>
            <h3 className="mt-2 text-base font-semibold text-foreground">
              {step.title}
            </h3>
            <p className="mt-1.5 text-sm leading-6 text-muted-foreground">
              {step.body}
            </p>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Shared About This Tool & Methodology section for Plan Studio. */
export function StudioAboutThisTool() {
  return (
    <AboutThisToolSection
      id="studio-about"
      config={PLAN_STUDIO_ABOUT}
      relatedLinks={[]}
      showFaq={false}
    />
  );
}

/**
 * The page's questions rendered through the shared FaqSection accordion and
 * emitting matching FAQPage structured data from the exact same strings.
 */
export function StudioFaq() {
  return (
    <div id="studio-faq" className="scroll-mt-24">
      <FaqItemsWithSchema
        faqs={PLAN_STUDIO_FAQS}
        title="Plan Studio: frequently asked questions"
      />
    </div>
  );
}

/** Where to take the plan next, and what the numbers are not. */
export function StudioRelatedAndDisclaimer() {
  return (
    <>
      <RelatedTools
        title="Measure and price the plan you draw"
        links={PLAN_STUDIO_RELATED_LINKS}
      />
      <EstimateDisclaimer text="Plan Studio measures the rooms you draw and prices them with reference rates where your market has them. It is not an architectural or structural design: have a qualified professional check the plan, the setbacks and the quantities before you build, order or quote." />
    </>
  );
}
