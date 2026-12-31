/**
 * Every design plan on the site, in one place.
 *
 * The six plans per building type were only reachable from a type's own page, so
 * a visitor had no way to compare a 2 bedroom bungalow against a 3 bedroom
 * duplex before opening either. This page lists them together, priced from the
 * same engines the calculators run, and links every plan to the estimator with
 * the plan already loaded.
 */

import TrackMyBuildLink from "@/components/build-tracker/TrackMyBuildLink";
import { useMemo } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, BedDouble, DoorOpen, Ruler } from "lucide-react";

import PageHeader from "@/components/ui/PageHeader";
import Container from "@/components/ui/Container";
import { useSeo, useBreadcrumbJsonLd } from "@/lib/seo";
import {
  BUILDING_TYPE_CATALOGUE,
  BUILDING_CATEGORY_LABELS,
  buildingTypeFloorAreaM2,
} from "@/lib/measurement/building-type-catalogue";
import {
  PLAN_TIER_LABELS,
} from "@/lib/plans/plan-presets";
import { useMarket } from "@/lib/international/market-context";
import { plansForProgramme } from "@/lib/plans/published-presets";
import { usePublishedPlanPresets } from "@/hooks/usePublishedPlanPresets";

const TIER_ORDER = ["economy", "standard", "luxury"] as const;

export default function DesignPlans() {
  const { marketCode } = useMarket();
  usePublishedPlanPresets();

  const groups = useMemo(() => {
    const byCategory = new Map<
      string,
      { key: string; label: string; types: typeof BUILDING_TYPE_CATALOGUE }
    >();
    for (const type of BUILDING_TYPE_CATALOGUE) {
      const key = type.category;
      const bucket = byCategory.get(key) ?? {
        key,
        label: BUILDING_CATEGORY_LABELS[key],
        types: [] as unknown as typeof BUILDING_TYPE_CATALOGUE,
      };
      (bucket.types as unknown as Array<typeof type>).push(type);
      byCategory.set(key, bucket);
    }
    return [...byCategory.values()];
  }, []);

  useSeo({
    title:
      "Building design plans: six layouts for every building type | FRELUX",
    description:
      "Six design plans for every building type, two economy, two standard and two luxury, each with a floor plan, room schedule, door and window schedule and a price from the same engines the calculators run.",
    canonicalPath: "/design-plans",
    keywords:
      "building design plans, floor plan presets, economy standard luxury house plans, room schedule, bill of quantities, building plan cost",
  });
  useBreadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: "Design plans", path: "/design-plans" },
  ]);

  return (
    <div className="min-h-screen bg-background pb-16">
      <PageHeader
        title="Building design plans"
        subtitle="Six layouts for every building type, two economy, two standard and two luxury, each drawn with its rooms, walls, doors and windows and priced stage by stage in your market."
        backTo="/"
        backLabel="Home"
      />
      <Container as="main" className="space-y-10 py-8">
        <p className="max-w-3xl text-sm text-muted-foreground">
          {BUILDING_TYPE_CATALOGUE.length} building types,{" "}
          {BUILDING_TYPE_CATALOGUE.length * 6} plans. Every plan is a real room
          schedule: pick one and the blockwork, roof, plastering, tiling, POP,
          paint, electrical and plumbing engines measure it together, in{" "}
          {marketCode || "your market"}.
        </p>

        {groups.map((group) => (
          <section key={group.key} className="space-y-6">
            <h2 className="text-xl font-semibold text-foreground">
              {group.label}
            </h2>
            <div className="grid gap-6 lg:grid-cols-2">
              {(group.types as unknown as typeof BUILDING_TYPE_CATALOGUE).map(
                (type) => {
                  const plans = plansForProgramme(type, marketCode);
                  return (
                    <article
                      key={type.key}
                      className="rounded-xl border border-border bg-card p-4"
                    >
                      <header className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                        <h3 className="text-base font-semibold text-foreground">
                          <Link
                            to={`/building-types/${type.key}`}
                            className="hover:text-primary"
                          >
                            {type.label}
                          </Link>
                        </h3>
                        <span className="text-xs text-muted-foreground">
                          {Math.round(buildingTypeFloorAreaM2(type))} m²
                          reference floor
                        </span>
                      </header>
                      <ul className="divide-y divide-border/60">
                        {TIER_ORDER.flatMap((tier) =>
                          plans
                            .filter((plan) => plan.tier === tier)
                            .map((plan) => (
                              <li key={plan.id} className="py-2">
                                <div className="flex flex-wrap items-baseline justify-between gap-2">
                                  <Link
                                    to={`/build-to-roof-estimator?plan=${plan.id}&type=${type.key}`}
                                    className="group flex items-baseline gap-2 text-sm font-medium text-foreground hover:text-primary"
                                  >
                                    <span className="rounded border border-border px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-muted-foreground">
                                      {PLAN_TIER_LABELS[tier]}
                                    </span>
                                    {plan.name.replace(
                                      `${PLAN_TIER_LABELS[tier]} `,
                                      "",
                                    )}
                                    <ArrowRight className="h-3.5 w-3.5 opacity-0 transition-opacity group-hover:opacity-100" />
                                  </Link>
                                  <span className="text-xs text-muted-foreground">
                                    {Math.round(plan.floorAreaM2)} m²
                                  </span>
                                </div>
                                <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
                                  <span className="flex items-center gap-1">
                                    <BedDouble className="h-3 w-3" />
                                    {plan.rooms.length} spaces
                                  </span>
                                  <span className="flex items-center gap-1">
                                    <DoorOpen className="h-3 w-3" />
                                    {plan.openings.reduce(
                                      (n, opening) => n + opening.quantity,
                                      0,
                                    )}{" "}
                                    openings
                                  </span>
                                  <span className="flex items-center gap-1">
                                    <Ruler className="h-3 w-3" />
                                    {plan.footprint.lengthM} ×{" "}
                                    {plan.footprint.widthM} m
                                  </span>
                                </p>
                              </li>
                            )),
                        )}
                      </ul>
                      <Link
                        to={`/building-types/${type.key}`}
                        className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                      >
                        See the six drawings
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </article>
                  );
                },
              )}
            </div>
          </section>
        ))}
        <TrackMyBuildLink
          className="mt-10"
          path="/design-plans"
        />
      </Container>
    </div>
  );
}
