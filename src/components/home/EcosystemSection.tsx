import { Link } from "react-router-dom";
import { ArrowRight, Gavel, Users } from "lucide-react";
import Container from "@/components/ui/Container";
import { useLanguage } from "@/lib/i18n";
import { ECOSYSTEM_CARDS, type EcosystemCard } from "@/config/home-showcase";

const ICONS: Record<EcosystemCard["id"], typeof Gavel> = {
  bids: Gavel,
  pros: Users,
};

/**
 * What happens after the estimate: put the material list out for bids, or
 * find the professional to build it. Sits directly under the tool directory
 * so the workflow reads estimate → tender → hire.
 */
export default function EcosystemSection() {
  const { t } = useLanguage();
  return (
    <section
      aria-labelledby="ecosystem-heading"
      className="bg-muted/50 py-16 dark:bg-card sm:py-20"
    >
      <Container>
        <div className="mx-auto mb-8 max-w-2xl text-center">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-brand-purple dark:text-brand-purple-lighter">
            {t("After the estimate")}
          </p>
          <h2
            id="ecosystem-heading"
            className="mt-2 font-display text-2xl font-bold text-foreground sm:text-3xl dark:text-primary-foreground"
          >
            {t("Tender it, then hire for it")}
          </h2>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {ECOSYSTEM_CARDS.map((card) => {
            const Icon = ICONS[card.id];
            return (
              <article
                key={card.id}
                data-testid={`ecosystem-${card.id}`}
                className="flex flex-col rounded-2xl border border-border/60 bg-card p-6 shadow-sm dark:border-white/5 dark:bg-background"
              >
                <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-brand-purple dark:text-brand-purple-lighter">
                  <Icon aria-hidden="true" className="h-5 w-5" />
                </span>
                <h3 className="mt-4 font-display text-lg font-bold text-foreground dark:text-primary-foreground">
                  {t(card.title)}
                </h3>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">
                  {t(card.description)}
                </p>
                <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
                  <Link
                    to={card.to}
                    className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
                  >
                    {t(card.cta)}
                    <ArrowRight aria-hidden="true" className="h-4 w-4" />
                  </Link>
                  {card.secondary && (
                    <Link
                      to={card.secondary.to}
                      className="inline-flex min-h-10 items-center justify-center text-sm font-semibold text-brand-purple underline-offset-4 hover:underline dark:text-brand-purple-lighter"
                    >
                      {t(card.secondary.label)}
                    </Link>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </Container>
    </section>
  );
}
