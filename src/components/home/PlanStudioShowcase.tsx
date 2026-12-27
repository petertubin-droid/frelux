import { useMemo } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Camera,
  ChevronDown,
  Coins,
  DoorOpen,
  Layers,
  LandPlot,
  PencilRuler,
} from "lucide-react";

import { useLanguage } from "@/lib/i18n";
import { findBuildingTypeProgramme } from "@/lib/measurement/building-type-catalogue";
import { buildPlanSpecifications } from "@/lib/plans/plan-presets";
import { useMarket } from "@/lib/international/market-context";
import { PLAN_STUDIO_ABOUT, PLAN_STUDIO_PATH } from "@/content/plan-studio";
import { FLOOR_PLAN_OCR_PATH } from "@/content/floor-plan-ocr";

/**
 * Plan Studio, on the homepage.
 *
 * The plans strip above it offers a finished plan; this band offers the board
 * itself: draw your own, fit it to your land, and read what it takes to build.
 * The drawing beside the copy is a picture of the board, not a figure: it
 * carries no prices, so it cannot promise a cost the visitor's market lacks.
 */
const FEATURES = [
  {
    icon: PencilRuler,
    title: "Draw room by room",
    body: "Add, size and move rooms on a 50 mm grid, reshape the outline and draw every floor.",
  },
  {
    icon: DoorOpen,
    title: "Doors and windows on the wall",
    body: "Place standard sizes for your market on the chosen wall in one click.",
  },
  {
    icon: LandPlot,
    title: "Fits your plot",
    body: "Pick a plot in feet or metres, set the setbacks, and see whether the building fits.",
  },
  {
    icon: Coins,
    title: "Quantities and cost as you draw",
    body: "Floor area, wall area and blocks everywhere; cost wherever your market has a price book.",
  },
] as const;

/**
 * The sample plan on the board.
 *
 * This is a real plan from the site, not an illustration of one: the standard
 * two-bedroom bungalow, built by the same catalogue call the plans strip and the
 * estimator use, so the rooms, their names and the footprint are the building a
 * visitor can open and price. It is drawn from the plan's own geometry, and it
 * carries no prices, so it cannot promise a cost a market lacks.
 */
function BoardIllustration({ marketCode }: { marketCode: string }) {
  const plan = useMemo(() => {
    const programme = findBuildingTypeProgramme("2br-bungalow");
    if (!programme) return null;
    const specs = buildPlanSpecifications(programme, marketCode);
    return (
      specs.find((spec) => spec.tier === "standard" && spec.variant === "A") ??
      specs[0] ??
      null
    );
  }, [marketCode]);

  if (!plan) return null;

  const { lengthM, widthM } = plan.footprint;
  const pad = 12;
  const scale = Math.min((340 - pad * 2) / lengthM, (230 - pad * 2) / widthM);
  const ground = plan.geometry.placed.filter(
    (entry) => (entry.floor ?? 0) === 0,
  );

  return (
    <svg
      viewBox="0 0 340 230"
      role="img"
      aria-label={`The standard two-bedroom bungalow plan, ${plan.roomCount} rooms over ${plan.floorAreaM2.toFixed(1)} square metres, drawn on the Plan Studio board`}
      className="h-auto w-full"
    >
      <defs>
        <pattern
          id="plan-studio-grid"
          width="10"
          height="10"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M10 0H0V10"
            fill="none"
            stroke="currentColor"
            strokeWidth="0.4"
            className="text-primary/15"
          />
        </pattern>
      </defs>
      <rect width="340" height="230" fill="url(#plan-studio-grid)" />
      <g
        transform={`translate(${Math.max(pad, (340 - lengthM * scale) / 2)} ${pad})`}
      >
        {ground.map((entry, index) => {
          const w = entry.w * scale;
          const h = entry.h * scale;
          const showLabel = w >= 40 && h >= 20;
          return (
            <g key={`${entry.room.name}-${index}`}>
              <rect
                x={entry.x * scale}
                y={entry.y * scale}
                width={w}
                height={h}
                fill="currentColor"
                className="text-primary/[0.07]"
                stroke="currentColor"
                strokeWidth="1.2"
              />
              {showLabel && (
                <text
                  x={(entry.x + entry.w / 2) * scale}
                  y={(entry.y + entry.h / 2) * scale + 3}
                  textAnchor="middle"
                  fontSize={w < 60 ? 7 : 8.5}
                  className="fill-foreground/70 font-medium"
                >
                  {w < 60 ? entry.room.name.split(" ")[0] : entry.room.name}
                </text>
              )}
            </g>
          );
        })}
        <rect
          width={lengthM * scale}
          height={widthM * scale}
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          className="text-foreground/60"
        />
      </g>
      <text
        x="170"
        y="222"
        textAnchor="middle"
        fontSize="9"
        className="fill-muted-foreground"
      >
        {`Two-bedroom bungalow · ${plan.name} · ${plan.floorAreaM2.toFixed(1)} m²`}
      </text>
    </svg>
  );
}

export default function PlanStudioShowcase() {
  const { t } = useLanguage();
  const { market } = useMarket();

  return (
    <section
      aria-labelledby="home-plan-studio-heading"
      data-testid="home-plan-studio"
      className="relative overflow-hidden py-14 sm:py-16"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-32 top-10 h-72 w-72 rounded-full bg-primary/10 blur-3xl"
      />
      <div className="relative mx-auto grid w-full max-w-6xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-[1.05fr_0.95fr]">
        <div>
          <p className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/5 px-3 py-1 text-xs font-semibold uppercase tracking-widest text-primary">
            <Layers aria-hidden="true" className="h-3.5 w-3.5" />
            {t("Plan Studio")}
          </p>
          <h2
            id="home-plan-studio-heading"
            className="mt-3 font-display text-2xl font-bold text-foreground sm:text-3xl dark:text-primary-foreground"
          >
            {t("Draw your own plan, and see what it takes to build")}
          </h2>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground">
            {t(
              "A free drafting board in your browser. Every figure is measured from the rooms you draw, and the same plan feeds every calculator.",
            )}
          </p>

          <ul className="mt-6 grid gap-4 sm:grid-cols-2">
            {FEATURES.map((feature) => (
              <li key={feature.title} className="flex gap-3">
                <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <feature.icon aria-hidden="true" className="h-4 w-4" />
                </span>
                <div>
                  <h3 className="text-sm font-semibold text-foreground">
                    {t(feature.title)}
                  </h3>
                  <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                    {t(feature.body)}
                  </p>
                </div>
              </li>
            ))}
          </ul>

          <div className="mt-7 flex flex-wrap gap-3">
            <Link
              to={PLAN_STUDIO_PATH}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-sm transition hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
            >
              {t("Open Plan Studio")}
              <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </Link>
            <Link
              to={FLOOR_PLAN_OCR_PATH}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border bg-card px-5 text-sm font-semibold text-foreground transition hover:border-primary/40 hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
            >
              <Camera aria-hidden="true" className="h-4 w-4" />
              {t("Read a plan from a photo")}
            </Link>
          </div>
        </div>

        <div className="relative">
          <div className="rounded-3xl border border-border/70 bg-card p-4 shadow-premium dark:border-white/10">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex gap-1.5" aria-hidden="true">
                <span className="h-2.5 w-2.5 rounded-full bg-destructive/50" />
                <span className="h-2.5 w-2.5 rounded-full bg-accent-orange/60" />
                <span className="h-2.5 w-2.5 rounded-full bg-accent-green/60" />
              </div>
              <span className="text-[11px] font-medium text-muted-foreground">
                {t("Ground floor")}
              </span>
            </div>
            <div className="rounded-2xl border border-border/60 bg-background p-2">
              <BoardIllustration marketCode={market?.marketCode ?? "NG"} />
            </div>
            <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
              {[
                [t("Rooms"), "6"],
                [t("Floors"), "1"],
                [t("Plot fit"), t("Fits")],
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="rounded-xl border border-border/60 bg-muted/30 px-2 py-2"
                >
                  <dt className="text-[10px] uppercase tracking-wide text-muted-foreground">
                    {label}
                  </dt>
                  <dd className="text-sm font-semibold tabular-nums text-foreground">
                    {value}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </div>

      {/* About this tool, from the same copy as the Plan Studio page and the
          homepage's prerendered HTML, so what a crawler reads is what a
          visitor can open here. Closed by default to keep the band short. */}
      <div className="relative mx-auto mt-8 w-full max-w-6xl px-4 sm:px-6">
        <details
          data-testid="home-plan-studio-about"
          className="group rounded-2xl border border-border/60 bg-card open:border-primary/40 open:bg-primary/5"
        >
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 text-sm font-semibold text-foreground [&::-webkit-details-marker]:hidden">
            <span>{t("About Plan Studio: what it covers and how it measures")}</span>
            <ChevronDown
              aria-hidden="true"
              className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180 group-open:text-primary"
            />
          </summary>
          <div className="space-y-3 px-5 pb-5 text-sm leading-relaxed text-muted-foreground">
            <h3 className="text-sm font-semibold text-foreground">
              {t("What it covers")}
            </h3>
            <p>{PLAN_STUDIO_ABOUT.scope}</p>
            <h3 className="text-sm font-semibold text-foreground">
              {PLAN_STUDIO_ABOUT.methodologyHeading}
            </h3>
            <p>{PLAN_STUDIO_ABOUT.methodology}</p>
            <p>
              <Link
                to={`${PLAN_STUDIO_PATH}#studio-about`}
                className="font-semibold text-primary hover:underline"
              >
                {t("Read the full method and assumptions")}
              </Link>
            </p>
          </div>
        </details>
      </div>
    </section>
  );
}
