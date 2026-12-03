import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import Container from "@/components/ui/Container";
import SectionHeading from "@/components/ui/SectionHeading";
import { useLanguage } from "@/lib/i18n";
import { CONSTRUCTION_TOOLS } from "@/config/construction-tools";
import { buildStageCards } from "@/config/home-showcase";
import { useMarket } from "@/lib/international/market-context";

/**
 * The tool directory in the order a building is built: from pricing the
 * whole project, through structure, roof and services, to finishes and the
 * site works around it. The full searchable library stays one click away.
 */
export default function BuildStageDirectory() {
  const { t } = useLanguage();
  const { marketCode } = useMarket();
  const stages = buildStageCards(marketCode);

  return (
    <section
      id="build-stages"
      data-tour="calculators"
      className="relative overflow-hidden bg-card py-20 sm:py-24 dark:bg-background"
    >
      <SectionHeading
        label="Tools in build order"
        title={t("From ground to handover")}
        subtitle="Every stage of a building project, in the order the work happens, with the tools each stage needs."
        align="center"
      />

      <Container className="relative mt-12">
        <ol className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {stages.map((stage, i) => (
            <li
              key={stage.id}
              data-testid={`stage-${stage.id}`}
              className="flex flex-col rounded-2xl border border-border/60 bg-card p-6 transition-colors hover:border-brand-purple/30 dark:border-white/5"
            >
              <div className="flex items-center gap-3">
                <span
                  aria-hidden="true"
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 font-mono text-sm font-bold text-brand-purple dark:text-brand-purple-lighter"
                >
                  {i + 1}
                </span>
                <h3 className="font-display text-base font-bold text-foreground dark:text-primary-foreground">
                  <span className="sr-only">{`${i + 1}. `}</span>
                  {t(stage.label)}
                </h3>
              </div>
              <p className="mt-2 text-sm text-muted-foreground">
                {t(stage.blurb)}
              </p>
              <ul className="mt-4 flex flex-col gap-1">
                {stage.resolvedTools.map((tool) => (
                  <li key={tool.slug}>
                    <Link
                      to={tool.to}
                      className="inline-flex min-h-8 items-center gap-1.5 text-sm text-card-foreground transition-colors hover:text-brand-purple dark:text-muted-foreground dark:hover:text-brand-purple-lighter"
                    >
                      <ArrowRight
                        aria-hidden="true"
                        className="h-3.5 w-3.5 text-brand-purple/60 dark:text-brand-purple-lighter/60"
                      />
                      {tool.title}
                    </Link>
                  </li>
                ))}
                {stage.extras?.map((extra) => (
                  <li key={extra.to}>
                    <Link
                      to={extra.to}
                      className="inline-flex min-h-8 items-center gap-1.5 text-sm font-medium text-brand-purple dark:text-brand-purple-lighter"
                    >
                      <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
                      {t(extra.label)}
                    </Link>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>

        <div className="mt-8 text-center">
          <Link
            to="/construction-tools"
            className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-brand-purple/30 px-5 py-2.5 text-sm font-semibold text-brand-purple transition-colors hover:border-brand-purple hover:bg-primary/5 dark:text-brand-purple-lighter"
          >
            {t("Explore all")} {CONSTRUCTION_TOOLS.length} {t("tools")}
            <ArrowRight aria-hidden="true" className="h-4 w-4" />
          </Link>
        </div>
      </Container>
    </section>
  );
}
