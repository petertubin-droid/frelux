/**
 * The six design plans for a building type.
 *
 * Each card is a house, not a price: the drawing comes from the same room
 * rectangles the engines measure, the schedule underneath names every space,
 * and the figure is what the estimator returns when the plan is opened. A
 * visitor who has no drawings yet can pick a size and see the cost of it before
 * spending anything.
 */

import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  BedDouble,
  DoorOpen,
  Ruler,
  SquareStack,
} from "lucide-react";

import { formatByCode } from "@/lib/international/currency-format";
import { useMarket } from "@/lib/international/market-context";
import {
  PLAN_LAYOUT_LABELS,
  PLAN_ROOF_LABELS,
  PLAN_TIER_LABELS,
  type PlanSpecification,
  type PlanTier,
} from "@/lib/plans/plan-presets";
import { planPrices } from "@/lib/plans/plan-pricing";
import { marketSampleResolver } from "@/lib/home/market-sample-rates";
import type { SampleRateResolver } from "@/lib/home/bungalow-sample";
import { planSvg } from "@/lib/plans/plan-svg";
import {
  CONVERSIONS,
  formatArea,
  formatLength,
  getStoredUnitSystem,
} from "@/lib/international/units-display";
import PlanEditor from "./PlanEditor";

const TIER_STYLE: Record<PlanTier, string> = {
  economy:
    "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  standard: "border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300",
  luxury:
    "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300",
};

interface Props {
  plans: PlanSpecification[];
  /** The building type page this gallery sits on. */
  typeKey: string;
}

export default function PlanGallery({ plans, typeKey }: Props) {
  const { marketCode } = useMarket();
  // Sizes follow the visitor's measurement setting, the same one the plan
  // editor and Plan Studio read. Plans are stored in metres; an imperial
  // visitor reads feet and square feet.
  const system = getStoredUnitSystem();
  const area = (m2: number) => formatArea(m2, system);
  const length = (m: number) => formatLength(m, system);
  // The market's recorded prices, read once per market. Until they arrive the
  // bundled book answers, which is what the prerendered HTML carries.
  const [rates, setRates] = useState<SampleRateResolver | null>(null);
  useEffect(() => {
    let alive = true;
    setRates(null);
    marketSampleResolver(marketCode).then((resolver) => {
      if (alive) setRates(() => resolver);
    });
    return () => {
      alive = false;
    };
  }, [marketCode]);
  const priced = useMemo(
    () => planPrices(plans, marketCode, { rates }),
    [plans, marketCode, rates],
  );
  const [open, setOpen] = useState<string | null>(plans[0]?.id ?? null);

  return (
    <section
      id="design-plans"
      aria-labelledby="design-plans-heading"
      className="mt-16"
    >
      <div className="mx-auto max-w-6xl">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-purple">
          Six plans, one building type
        </p>
        <h2
          id="design-plans-heading"
          className="mt-2 font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl"
        >
          Choose the layout you want to build
        </h2>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-muted-foreground">
          Two economy layouts, two standard and two luxury. Every plan carries
          its own room sizes, wall runs and door and window schedule, and every
          price is the takeoff the estimator produces for that plan in your
          market, not a rounded guess.
        </p>

        <div className="mt-8 grid gap-5 lg:grid-cols-2">
          {priced.map(({ plan, price }) => {
            const isOpen = open === plan.id;
            const doors = plan.openings
              .filter((opening) => opening.kind === "door")
              .reduce((total, opening) => total + opening.quantity, 0);
            const windows = plan.openings
              .filter((opening) => opening.kind === "window")
              .reduce((total, opening) => total + opening.quantity, 0);
            return (
              <article
                key={plan.id}
                id={plan.id}
                className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm transition-shadow hover:shadow-md dark:border-white/10"
              >
                <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4 dark:border-white/10">
                  <div>
                    <span
                      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-[0.1em] ${TIER_STYLE[plan.tier]}`}
                    >
                      {PLAN_TIER_LABELS[plan.tier]}
                    </span>
                    {plan.source === "published" && (
                      <span className="ml-2 inline-flex items-center rounded-full border border-brand-purple/30 bg-brand-purple/10 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-brand-purple">
                        From architect's drawing
                      </span>
                    )}
                    <h3 className="mt-2 font-display text-lg font-bold text-foreground">
                      {plan.name}
                    </h3>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {plan.summary}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-display text-xl font-bold tabular-nums text-foreground">
                      {price
                        ? formatByCode(price.total, price.currency)
                        : "Pricing pending"}
                    </p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      {price
                        ? system === "imperial"
                          ? `${formatByCode(price.perM2 / CONVERSIONS.M2_TO_FT2, price.currency)} per ft²`
                          : `${formatByCode(price.perM2, price.currency)} per m²`
                        : "this market has no book yet"}
                    </p>
                  </div>
                </div>

                <div
                  className="bg-muted/30 [&>svg]:block [&>svg]:h-auto [&>svg]:w-full"
                  dangerouslySetInnerHTML={{
                    __html: planSvg(plan.geometry, {
                      title: plan.name,
                      subtitle: plan.typeLabel,
                      widthM: plan.footprint.lengthM,
                      depthM: plan.footprint.widthM,
                      totalAreaM2: plan.floorAreaM2,
                      units: system,
                    }),
                  }}
                />

                {plan.source === "published" && plan.imageUrl && (
                  <figure className="border-t border-border bg-card px-5 py-3 dark:border-white/10">
                    <img
                      src={plan.imageUrl}
                      alt={`Architectural drawing for ${plan.name}`}
                      loading="lazy"
                      className="mx-auto max-h-72 w-auto rounded-md border border-border/60 object-contain"
                    />
                    <figcaption className="mt-1.5 text-center text-[11px] text-muted-foreground">
                      The drawing this plan was read from. The FRELUX plan above is drawn from its verified room schedule.
                    </figcaption>
                  </figure>
                )}

                <dl className="grid grid-cols-2 gap-px border-y border-border bg-border text-sm sm:grid-cols-4 dark:border-white/10">
                  {[
                    {
                      icon: SquareStack,
                      label: "Floor",
                      value: area(plan.floorAreaM2),
                    },
                    {
                      icon: Ruler,
                      label: "Footprint",
                      value: `${length(plan.footprint.lengthM)} × ${length(plan.footprint.widthM)}`,
                    },
                    {
                      icon: BedDouble,
                      label: "Rooms",
                      value: `${plan.roomCount} + ${area(plan.circulationAreaM2)} circulation`,
                    },
                    {
                      icon: DoorOpen,
                      label: "Openings",
                      value: `${doors} doors, ${windows} windows`,
                    },
                  ].map(({ icon: Icon, label, value }) => (
                    <div key={label} className="bg-card px-4 py-3">
                      <dt className="flex items-center gap-1.5 text-[11px] uppercase tracking-[0.1em] text-muted-foreground">
                        <Icon className="h-3.5 w-3.5" aria-hidden />
                        {label}
                      </dt>
                      <dd className="mt-1 font-semibold tabular-nums text-foreground">
                        {value}
                      </dd>
                    </div>
                  ))}
                </dl>

                <div className="px-5 py-4">
                  <button
                    type="button"
                    onClick={() => setOpen(isOpen ? null : plan.id)}
                    aria-expanded={isOpen}
                    aria-controls={`${plan.id}-schedule`}
                    className="text-xs font-semibold uppercase tracking-[0.1em] text-brand-purple hover:underline"
                  >
                    {isOpen
                      ? "Hide the schedule"
                      : "Room, wall and opening schedule"}
                  </button>

                  {isOpen ? (
                    <div
                      id={`${plan.id}-schedule`}
                      className="mt-4 space-y-4 text-sm"
                    >
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                          Rooms
                        </p>
                        <ul className="mt-2 divide-y divide-border dark:divide-white/10">
                          {plan.rooms.map((room) => (
                            <li
                              key={room.name}
                              className="flex items-baseline justify-between gap-3 py-1.5"
                            >
                              <span className="text-foreground">
                                {room.name}
                                {room.quantity > 1 ? ` × ${room.quantity}` : ""}
                              </span>
                              <span className="tabular-nums text-muted-foreground">
                                {length(room.lengthM)} × {length(room.widthM)} ·{" "}
                                {area(room.areaM2)}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div>
                          <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                            Walls
                          </p>
                          {plan.walls.map((wall) => (
                            <p
                              key={wall.kind}
                              className="mt-1 text-muted-foreground"
                            >
                              {length(wall.lengthM)} {wall.kind},{" "}
                              {wall.material}
                            </p>
                          ))}
                        </div>
                        <div>
                          <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                            Openings
                          </p>
                          {plan.openings.map((opening) => (
                            <p
                              key={opening.code}
                              className="mt-1 text-muted-foreground"
                            >
                              {opening.code} {opening.label},{" "}
                              {system === "imperial"
                                ? `${Math.round((opening.widthMm / 25.4) * 10) / 10} × ${Math.round((opening.heightMm / 25.4) * 10) / 10} in`
                                : `${opening.widthMm} × ${opening.heightMm} mm`}{" "}
                              × {opening.quantity}
                            </p>
                          ))}
                        </div>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {PLAN_LAYOUT_LABELS[plan.layout]} ·{" "}
                        {PLAN_ROOF_LABELS[plan.roofStyle]} ·{" "}
                        {plan.rooms[0]?.floorFinish} ·{" "}
                        {plan.rooms[0]?.ceilingFinish}
                      </p>
                    </div>
                  ) : null}

                  {isOpen ? (
                    <PlanEditor plan={plan} marketCode={marketCode} />
                  ) : null}

                  <div className="mt-4 flex flex-wrap items-center gap-3">
                    <Link
                      to={`/build-to-roof-estimator?plan=${plan.id}&type=${typeKey}`}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-brand-purple px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-brand-purple/90"
                    >
                      Estimate this plan
                      <ArrowRight className="h-4 w-4" aria-hidden />
                    </Link>
                    {/* The editor opens this exact plan, not an empty board:
                        the same id the estimator receives, resolved against the
                        visitor's market. */}
                    <Link
                      to={`/plan-studio?plan=${plan.id}&type=${typeKey}`}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-border px-4 py-2 text-sm font-semibold text-foreground transition-colors hover:bg-muted"
                    >
                      Edit this plan
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        <p className="mt-6 text-xs leading-relaxed text-muted-foreground">
          Plans are derived from the building type's own room schedule, so the
          drawing, the schedule and the price all describe the same house. Sizes
          are a starting point: change any room in the estimator and the takeoff
          follows. Need stamped architectural and structural drawings for the
          plan you pick? Post the job to a verified architect.
        </p>
      </div>
    </section>
  );
}
