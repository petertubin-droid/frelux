import { Link } from "react-router-dom";
import { ArrowRight, ChevronDown } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/shadcn/button";

// ── FAQ Section ────────────────────────────────────────────────────

interface FaqItem {
  question: string;
  answer: ReactNode;
}

export function FaqSection({
  title = "Frequently Asked Questions",
  faqs,
}: {
  title?: string;
  faqs: FaqItem[];
}) {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <section
      className="mx-auto max-w-3xl px-4 py-12 sm:px-6"
      aria-label={title}
    >
      <h2 className="text-2xl font-bold tracking-tight text-foreground dark:text-primary-foreground">
        {title}
      </h2>
      <div className="mt-6 space-y-3">
        {faqs.map((faq, i) => (
          <div
            key={i}
            className="overflow-hidden rounded-xl border border-border/60 bg-card dark:border-white/8 dark:bg-card"
          >
            <Button
              variant="ghost"
              type="button"
              onClick={() => setOpenIndex(openIndex === i ? null : i)}
              className="flex h-auto w-full items-start justify-between gap-3 rounded-xl px-4 py-4 text-left sm:px-5"
              aria-expanded={openIndex === i}
            >
              <span className="flex min-w-0 flex-1 items-baseline gap-3">
                <span aria-hidden="true" className="faq-marker shrink-0">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span className="faq-question min-w-0 break-words">
                  {faq.question}
                </span>
              </span>
              <ChevronDown
                className={`mt-1 h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200 ${
                  openIndex === i ? "rotate-180" : ""
                }`}
              />
            </Button>
            {openIndex === i && (
              <div className="px-4 pb-5 sm:px-5 sm:pl-[3.35rem]">
                <div className="faq-answer max-w-[68ch] break-words">
                  {faq.answer}
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

// ── Related Calculators ─────────────────────────────────────────────

export interface RelatedLink {
  label: string;
  path: string;
  description?: string;
}

export function RelatedTools({
  title = "Related calculators & tools",
  links,
}: {
  title?: string;
  links: RelatedLink[];
}) {
  // Pages build this list by hand and several repeated an entry, which showed
  // the visitor the same tool twice. Keep the first link for each path.
  const seen = new Set<string>();
  const unique = links.filter((link) =>
    seen.has(link.path) ? false : (seen.add(link.path), true),
  );
  return (
    <section
      className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8"
      aria-label={title}
    >
      <h2 className="text-xl font-bold tracking-tight text-foreground dark:text-primary-foreground">
        {title}
      </h2>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {unique.map((link) => (
          <Link
            key={link.path}
            to={link.path}
            className="group flex items-center justify-between gap-3 rounded-xl border border-border/60 bg-card px-5 py-4 transition-all hover:border-brand-purple/30 hover:bg-primary/5 hover:-translate-y-0.5 dark:border-white/8 dark:bg-card dark:hover:border-brand-purple/30 dark:hover:bg-white/5"
          >
            <div>
              <p className="text-sm font-semibold text-foreground dark:text-primary-foreground">
                {link.label}
              </p>
              {link.description && (
                <p className="mt-0.5 text-xs text-muted-foreground dark:text-muted-foreground">
                  {link.description}
                </p>
              )}
            </div>
            <ArrowRight className="h-4 w-4 shrink-0 text-brand-purple opacity-0 transition-all group-hover:opacity-100 group-hover:translate-x-0.5" />
          </Link>
        ))}
      </div>
    </section>
  );
}

// ── SEO Content Section ─────────────────────────────────────────────

export function SeoContent({ children }: { children: ReactNode }) {
  return (
    <section className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <div className="space-y-4 text-sm leading-relaxed text-muted-foreground dark:text-muted-foreground">
        {children}
      </div>
    </section>
  );
}

// ── Standard related calculator groups ──────────────────────────────

const CALC_LINKS = {
  // Painting routes, differentiated
  paintBuckets: {
    label: "Paint Calculator",
    path: "/paint-calculator",
    description: "How many paint buckets do I need?",
  },
  // /cost-estimator and /painting-estimator are aliases: they render the paint
  // calculator and canonicalise to /paint-calculator/, so every internal link
  // to them handed its credit to a page that refuses to be indexed. The mode
  // parameter carries the same intent on the canonical URL.
  paintCost: {
    label: "Paint Cost Estimator",
    path: "/paint-calculator?mode=cost",
    description: "How much will my paint materials cost?",
  },
  paintingEstimator: {
    label: "Painting Estimator",
    path: "/paint-calculator",
    description: "Complete painting project estimate & summary",
  },
  // Legacy alias (backward compat)
  paintCalculator: {
    label: "Painting Calculator",
    path: "/paint-calculator",
    description: "Paint buckets, cost & room estimate",
  },
  // Screeding routes
  screedingCalc: {
    label: "Screeding Calculator",
    path: "/screeding-calculator",
    description: "Screeding quantity (m²) & cost",
  },
  screedingCost: {
    label: "Screeding Cost Estimator",
    path: "/screeding-calculator?mode=cost",
    description: "Screeding project cost estimate",
  },
  // POP routes
  popCeilingCalc: {
    label: "POP Ceiling Calculator",
    path: "/pop-ceiling-calculator",
    description: "POP material quantity & cost",
  },
  // Tile routes
  tileCalc: {
    label: "Tile Calculator",
    path: "/tile-calculator",
    description: "Tile quantity, boxes & cost",
  },
  tileCost: {
    label: "Tile Cost Estimator",
    path: "/tile-calculator?mode=cost",
    description: "Tile installation cost breakdown",
  },
  // Finishing
  finishEstimator: {
    label: "Finish Estimator",
    path: "/finish-estimator",
    description: "Compare paint, Tyrolene & Grafitex finishes",
  },
  tyrolene: {
    label: "Tyrolene Estimator",
    path: "/finish-estimator?mode=tyrolene",
    description: "Tyrolene putty estimator",
  },
  // Colors
  aiColor: {
    label: "Smart Color Assistant",
    path: "/ai-color-assistant",
    description: "AI color recommendations",
  },
  colors: {
    label: "Color Library",
    path: "/colors",
    description: "Browse paint colors with HEX, RGB & HSL",
  },
  compareColors: {
    label: "Compare Colors",
    path: "/colors/compare",
    description: "Side-by-side color comparison",
  },
  // Construction
  buildToRoof: {
    label: "Build-to-Roof Estimator",
    path: "/build-to-roof-estimator",
    description: "Foundation to roof construction estimate",
  },
  imageEstimator: {
    label: "AI Photo Estimator",
    path: "/image-estimator",
    description: "AI-assisted photo-based estimate",
  },
  smartCalc: {
    label: "Smart Calculator",
    path: "/smart-calculator",
    description: "AI-powered estimation for any project",
  },
  structuralCalc: {
    label: "Structural Calculator",
    path: "/structural-calculator",
    description: "Preliminary beam, column & slab sizing",
  },
  foundationCalc: {
    label: "Foundation Calculator",
    path: "/foundation-calculator",
    description: "Preliminary foundation sizing by soil type",
  },
  constructionSeq: {
    label: "Construction Sequence",
    path: "/construction-sequence",
    description: "Correct build order with quality gates",
  },
  projectTimeline: {
    label: "Project Timeline",
    path: "/project-timeline",
    description: "Stage-by-stage construction schedule",
  },
  siteSafety: {
    label: "Site Safety & PPE Estimator",
    path: "/global-site-safety-estimator",
    description: "Plan site PPE, signs & safety controls",
  },
  // Templates
  templates: {
    label: "Calculator Templates",
    path: "/templates",
    description: "Pre-set calculator scenarios",
  },
};

export { CALC_LINKS };
