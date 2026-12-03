import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import Container from "@/components/ui/Container";
import SectionHeading from "@/components/ui/SectionHeading";
import { useScrollReveal } from "@/hooks/useScrollReveal";
import { useLanguage } from "@/lib/i18n";
import {
  CONSTRUCTION_TOOLS,
  TOOL_AUDIENCES,
  toolsOfferedInMarket,
} from "@/config/construction-tools";
import { sortByBuildStage } from "@/config/tool-stages";
import { useMarket } from "@/lib/international/market-context";

// Registry-driven preview of the complete FRELUX tool library, grouped the
// way the library is: by who the tool is for (Builders & Contractors, Home
// Owners, Civil Engineers & QS), each with its own sub heading, its most used
// tools in build order and a count badge.
const AUDIENCE_TOP_TOOLS = 6;

/**
 * Audience preview built for one market: a Nigerian visitor sees POP and
 * Tyrolene, a US visitor sees the same audiences without the regional trades
 * whose vocabulary they do not use.
 */
function buildAudienceCards(marketCode: string) {
  return TOOL_AUDIENCES.map((audience) => {
    const tools = toolsOfferedInMarket(
      CONSTRUCTION_TOOLS.filter((t) => t.audience === audience.id),
      marketCode,
    );
    // Featured tools first, then build order.
    const ordered = sortByBuildStage(tools);
    const top = [...ordered].sort(
      (a, b) => Number(b.featured ?? false) - Number(a.featured ?? false),
    );
    return {
      ...audience,
      count: tools.length,
      tools: top.slice(0, AUDIENCE_TOP_TOOLS),
    };
  }).filter((card) => card.count > 0);
}

export default function ToolsSection() {
  const { t } = useLanguage();
  const { marketCode } = useMarket();
  const audienceCards = buildAudienceCards(marketCode);
  const { ref, isVisible } = useScrollReveal<HTMLDivElement>();

  return (
    <section
      data-tour="calculators"
      className="relative overflow-hidden bg-card py-20 sm:py-24 dark:bg-background bg-noise"
    >
      <div
        className="pointer-events-none absolute inset-0 bg-dots opacity-20"
        aria-hidden="true"
      />

      <SectionHeading
        label="The complete tool library"
        title={t("Every trade, one platform")}
        subtitle="Material calculators, cost estimators, project tools and AI assistants: all using market-localized coverage rates and verified prices."
        align="center"
      />

      <Container className="relative mt-14">
        <div ref={ref} className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {audienceCards.map((audience, i) => (
            <div
              key={audience.id}
              className="group relative flex flex-col rounded-2xl border border-border/60 bg-card p-6 transition-all duration-300 hover:border-brand-purple/20 hover:shadow-premium dark:border-white/5 dark:bg-card dark:hover:border-brand-purple/30"
              style={{
                opacity: isVisible ? 1 : 0,
                transform: isVisible ? "translateY(0)" : "translateY(20px)",
                transitionProperty: "opacity, transform",
                transitionDuration: "600ms",
                transitionTimingFunction: "cubic-bezier(0.16, 1, 0.3, 1)",
                transitionDelay: `${i * 60}ms`,
              }}
            >
              <div className="flex items-start justify-between gap-2">
                <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-brand-purple dark:text-brand-purple-lighter">
                  {t(audience.eyebrow)}
                </p>
                <span className="inline-flex shrink-0 items-center rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-brand-purple dark:text-brand-purple-lighter">
                  {audience.count} tools
                </span>
              </div>
              <h3 className="mt-2 font-display text-lg font-bold text-foreground dark:text-primary-foreground">
                {t(audience.subheading)}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground dark:text-muted-foreground">
                {t(audience.blurb)}
              </p>

              <ul className="mt-4 flex flex-col gap-1.5">
                {audience.tools.map((tool) => (
                  <li key={tool.slug}>
                    <Link
                      to={tool.to}
                      className="inline-flex min-h-8 items-center gap-1.5 text-sm text-card-foreground transition-colors hover:text-brand-purple dark:text-muted-foreground dark:hover:text-brand-purple-lighter"
                    >
                      <ArrowRight
                        aria-hidden="true"
                        className="h-3.5 w-3.5 text-brand-purple/60 transition-all group-hover:text-brand-purple dark:text-brand-purple-lighter/60"
                      />
                      {tool.title}
                    </Link>
                  </li>
                ))}
              </ul>
              <Link
                to={`/construction-tools?audience=${audience.id}`}
                className="mt-4 inline-flex min-h-8 items-center gap-1.5 text-sm font-semibold text-brand-purple dark:text-brand-purple-lighter"
              >
                {t("See all")} {audience.count} {t("tools")}
                <ArrowRight aria-hidden="true" className="h-4 w-4" />
              </Link>
            </div>
          ))}

          {/* CTA card: the full library lives on /construction-tools */}
          <Link
            to="/construction-tools"
            className="group relative flex flex-col justify-between rounded-2xl border border-brand-purple/30 bg-primary/5 p-6 transition-all duration-300 hover:border-brand-purple/60 hover:shadow-premium dark:border-brand-purple-lighter/30 dark:bg-brand-purple/10 dark:hover:border-brand-purple-lighter/60"
          >
            <div>
              <h3 className="font-display text-base font-bold text-foreground dark:text-primary-foreground">
                {t("Explore all tools")}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground dark:text-muted-foreground">
                The full library with search, grouped by who it is for and by
                build stage: free to use, no sign-up required.
              </p>
            </div>
            <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-purple transition-all group-hover:gap-2.5 dark:text-brand-purple-lighter">
              {t("Open the tool library")}
              <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </span>
          </Link>
        </div>
      </Container>
    </section>
  );
}
