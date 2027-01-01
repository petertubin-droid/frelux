import { Link } from "react-router-dom";
import { ArrowRight, Code2 } from "lucide-react";
import Container from "@/components/ui/Container";
import { useLanguage } from "@/lib/i18n";

/**
 * The embeddable calculator, offered to site owners near the foot of the
 * homepage. It is a pointer to /embed-calculator, not a calculator: the
 * preview is a static picture of the frame with no inputs and no iframe, so
 * a visitor who wants a quantity is sent to the full calculators instead of
 * doing a smaller version of the job here. Nothing loads from the embed
 * bundle, which keeps the homepage as light as it was.
 *
 * The four entries mirror EMBED_CALCULATORS in src/embed/embed-config.ts
 * (a test keeps them in step); they are copied so this chunk does not pull in
 * the masonry engine that the config imports.
 */
export const EMBED_PROMO_CALCULATORS = [
  { key: "blocks", label: "Blocks", title: "Block and cement calculator", path: "/masonry-calculator" },
  { key: "concrete", label: "Concrete", title: "Concrete calculator", path: "/concrete-takeoff-calculator" },
  { key: "plaster", label: "Plaster", title: "Plaster and render calculator", path: "/plastering-calculator" },
  { key: "paving", label: "Paving", title: "Paving calculator", path: "/paving-calculator" },
] as const;

export const EMBED_PROMO_PAGE_PATH = "/embed-calculator";

const FACTS = [
  "One copy-and-paste snippet",
  "Free, with no ads or sign-up for your readers",
  "Fits phones and sizes itself to your page",
] as const;

export default function EmbedPromo() {
  const { t } = useLanguage();
  return (
    <section
      aria-labelledby="embed-promo-heading"
      data-testid="embed-promo"
      className="py-12 sm:py-16"
    >
      <Container>
        <div className="grid items-center gap-8 rounded-2xl border border-border/60 bg-card p-6 shadow-sm dark:border-white/5 dark:bg-background sm:p-8 md:grid-cols-[1.2fr_1fr]">
          <div>
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-brand-purple dark:text-brand-purple-lighter">
              {t("For site owners")}
            </p>
            <h2
              id="embed-promo-heading"
              className="mt-2 font-display text-xl font-bold text-foreground sm:text-2xl dark:text-primary-foreground"
            >
              {t("Put FRELUX calculators on your website")}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {t(
                "Run a building blog, supplier or trade site? Give your readers block, concrete, plaster and paving calculators in one frame.",
              )}
            </p>
            <ul className="mt-4 space-y-1.5 text-sm text-foreground dark:text-primary-foreground">
              {FACTS.map((fact) => (
                <li key={fact} className="flex gap-2">
                  <span aria-hidden="true" className="text-brand-purple dark:text-brand-purple-lighter">
                    ✓
                  </span>
                  {t(fact)}
                </li>
              ))}
            </ul>
            <Link
              to={EMBED_PROMO_PAGE_PATH}
              className="mt-5 inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
            >
              <Code2 aria-hidden="true" className="h-4 w-4" />
              {t("Get the embed code")}
              <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </Link>
            <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
              {t("Working out your own build? The full calculators do more:")}{" "}
              {EMBED_PROMO_CALCULATORS.map((calc, i) => (
                <span key={calc.key}>
                  <Link
                    to={calc.path}
                    className="inline-flex min-h-6 items-center font-semibold text-brand-purple underline-offset-4 hover:underline dark:text-brand-purple-lighter"
                  >
                    {t(calc.title)}
                  </Link>
                  {i < EMBED_PROMO_CALCULATORS.length - 1 ? ", " : "."}
                </span>
              ))}
            </p>
          </div>

          {/* A picture of the frame a reader sees, not a working calculator. */}
          <div
            aria-hidden="true"
            data-testid="embed-promo-preview"
            className="pointer-events-none select-none rounded-xl border border-border/70 bg-background p-4 shadow-inner dark:border-white/10 dark:bg-card"
          >
            <div className="mb-3 flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-muted-foreground/30" />
              <span className="h-2 w-2 rounded-full bg-muted-foreground/30" />
              <span className="h-2 w-2 rounded-full bg-muted-foreground/30" />
              <span className="ml-2 h-2 flex-1 rounded-full bg-muted" />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {EMBED_PROMO_CALCULATORS.map((calc, i) => (
                <span
                  key={calc.key}
                  className={
                    i === 0
                      ? "rounded-md bg-primary px-2.5 py-1 text-[11px] font-semibold text-primary-foreground"
                      : "rounded-md border border-border px-2.5 py-1 text-[11px] font-semibold text-muted-foreground"
                  }
                >
                  {t(calc.label)}
                </span>
              ))}
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2">
              {[0, 1, 2, 3].map((n) => (
                <div key={n} className="space-y-1">
                  <div className="h-1.5 w-1/2 rounded-full bg-muted" />
                  <div className="h-7 rounded-md border border-border/70 bg-muted/40" />
                </div>
              ))}
            </div>
            <div className="mt-4 h-14 rounded-md bg-primary/10" />
            <div className="mt-3 h-1.5 w-1/3 rounded-full bg-muted" />
          </div>
        </div>
      </Container>
    </section>
  );
}
