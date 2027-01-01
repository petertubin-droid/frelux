/**
 * One building type: the room schedule, the floor and wall area it produces,
 * and the calculators that accept it. Written as a static, prerendered page so
 * a search engine and an AI agent can read the same thing a contractor reads.
 */

import TrackMyBuildLink from "@/components/build-tracker/TrackMyBuildLink";
import { RESIDENTIAL_QUANTITY_GUIDES } from "@/config/building-type-guides";
import { Link, useParams } from "react-router-dom";
import PageHeader from "@/components/ui/PageHeader";
import { useSeo, useBreadcrumbJsonLd, SITE_URL } from "@/lib/seo";
import {
  BUILDING_CATEGORY_LABELS,
  buildingTypeFloorAreaM2,
  buildingTypeProgrammeSummary,
  buildingTypeWallAreaM2,
  findBuildingTypeProgramme,
} from "@/lib/measurement/building-type-catalogue";
import AdSlot from "@/components/ui/AdSlot";
import { jsonLdScript } from "@/lib/structured-data";
import PlanGallery from "@/components/plans/PlanGallery";
import { useMarket } from "@/lib/international/market-context";
import { plansForProgramme } from "@/lib/plans/published-presets";
import { usePublishedPlanPresets } from "@/hooks/usePublishedPlanPresets";
import {
  areaUnitLabel,
  squareMetresToArea,
  useMarketAreaUnit,
} from "@/lib/use-length-unit";

const CALCULATORS = [
  { to: "/build-to-roof-estimator", label: "Build-to-Roof" },
  { to: "/tools/plan-elevation", label: "Plan Elevation" },
  { to: "/finish-estimator", label: "Finishes" },
  { to: "/paint-calculator", label: "Paint" },
  { to: "/screeding-calculator", label: "Screeding" },
  { to: "/tile-calculator", label: "Tiles" },
  { to: "/pop-ceiling-calculator", label: "POP ceiling" },
  { to: "/wallpaper-calculator", label: "Wallpaper" },
  { to: "/flooring-calculator", label: "Flooring" },
  { to: "/foundation-calculator", label: "Foundation" },
  { to: "/roof-framing-estimator", label: "Roof Framing" },
];

const PLAN_COUNT_WORDS: Record<number, string> = {
  1: "One",
  2: "Two",
  3: "Three",
  4: "Four",
  5: "Five",
  6: "Six",
  7: "Seven",
  8: "Eight",
};

function round(value: number, digits = 1): string {
  return value.toFixed(digits);
}

export default function BuildingTypeDetail() {
  // Areas read in the market's unit; the schedule is computed in square metres.
  // The page has no unit switch, so it follows the market directly: seeding
  // local state from it kept the first market's unit after a market change.
  const marketAreaUnit = useMarketAreaUnit();
  const areaLabel = areaUnitLabel(marketAreaUnit);
  const areaFigure = (m2: number) =>
    squareMetresToArea(m2, marketAreaUnit).toLocaleString(undefined, {
      maximumFractionDigits: marketAreaUnit === "sqft" ? 0 : 1,
    });
  const area = (m2: number) => `${areaFigure(m2)} ${areaLabel}`;
  // Table cells: one decimal in square metres (as the static page prints
  // them), whole square feet.
  const cellArea = (m2: number) =>
    marketAreaUnit === "sqft" ? areaFigure(m2) : round(m2);
  // The plan is specified in the visitor's own wall methodology, so the page
  // reads the market the way every calculator does.
  const { market } = useMarket();
  const marketCode = market?.marketCode ?? "NG";
  const { slug } = useParams<{ slug: string }>();
  const type = slug ? findBuildingTypeProgramme(slug) : undefined;

  useBreadcrumbJsonLd(
    type
      ? [
          { name: "Building types", path: "/building-types" },
          { name: type.label, path: `/building-types/${type.key}` },
        ]
      : [],
  );

  const floorArea = type ? buildingTypeFloorAreaM2(type) : 0;
  const wallArea = type ? buildingTypeWallAreaM2(type) : 0;

  const summary = type ? buildingTypeProgrammeSummary(type.key) : null;

  // Re-read when admin-published plans arrive, so a new plan shows without a deploy.
  usePublishedPlanPresets();
  const plans = type ? plansForProgramme(type, marketCode) : [];
  // Smallest to largest: an admin-published plan is listed after the built-in
  // six, so first and last in the list are not the range.
  const planSizes = plans.map((plan) => Math.round(plan.floorAreaM2));
  const planAreas = [Math.min(...planSizes), Math.max(...planSizes)].map(
    (size) => `${size} m²`,
  );

  useSeo(
    type && summary
      ? {
          title: summary.title,
          // A type with no plans for this market must not read "undefined to
          // undefined", and the count is the number of plans actually listed.
          description:
            plans.length > 0
              ? `${summary.description} ${PLAN_COUNT_WORDS[plans.length] ?? plans.length} design plan${plans.length === 1 ? "" : "s"}, ${planAreas[0]} to ${planAreas[1]}, each priced stage by stage.`
              : summary.description,
          keywords: [
            `${type.label.toLowerCase()} design plans`,
            `${type.label.toLowerCase()} floor plan`,
            `${type.label.toLowerCase()} cost`,
            `${type.label.toLowerCase()} bill of quantities`,
            "building plan presets",
            "room by room estimate",
          ].join(", "),
          canonicalPath: `/building-types/${type.key}`,
        }
      : {
          title: "Building type not found | FRELUX",
          description:
            "The building type you asked for is not in the FRELUX library.",
          canonicalPath: "/building-types",
        },
  );

  if (!type) {
    return (
      <PageHeader
        eyebrow="Building library"
        title="Building type not found"
        subtitle="That building type is not in the library."
        backTo="/building-types"
        backLabel="All building types"
      />
    );
  }

  const structuredData = {
    "@context": "https://schema.org",
    "@type": "Service",
    name: `${type.label} construction estimation`,
    serviceType: `${type.label} material and cost estimation`,
    description: `${type.label} room schedule and areas, used by the FRELUX calculators to estimate paint, screeding, tiles, POP ceiling and finishing materials.`,
    provider: { "@id": `${SITE_URL}/#organization` },
    areaServed: "Worldwide",
    url: `${SITE_URL}/building-types/${type.key}/`,
  };

  const faqs = [
    {
      q: `How big is a ${type.label.toLowerCase()}?`,
      a: `This schedule works out to about ${area(floorArea)} of floor across ${type.rooms.reduce(
        (total, room) => total + Math.max(1, room.quantity ?? 1),
        0,
      )} spaces, with a ${round(type.wallHeightM)} m wall height. That is the reference layout: your market profile scales each space family, and you can edit every room in the calculator before estimating.`,
    },
    {
      q: `How much wall area does a ${type.label.toLowerCase()} have?`,
      a: `About ${area(wallArea)} of gross wall area, before doors and windows are deducted. The paint and screeding calculators deduct the openings you enter room by room and apply the coverage rate for the product you select.`,
    },
    {
      q: "Do I have to use these sizes exactly?",
      a: "No. The schedule is a starting point. Load the type, then change any room's length, width, height or count, and add or remove rooms. The estimate follows your measurements.",
    },
  ];

  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: faq.q,
      acceptedAnswer: { "@type": "Answer", text: faq.a },
    })),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdScript(structuredData) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdScript(faqSchema) }}
      />
      <PageHeader
        eyebrow={BUILDING_CATEGORY_LABELS[type.category]}
        title={type.residential ? `Cost of building a ${type.label}` : type.label}
        subtitle={
          type.residential
            ? `${type.description}. Six plans priced stage by stage for your market, with the room schedule and the floor and wall area behind each price.`
            : `${type.description}. Room schedule with length, width and height, and the floor and wall area the building produces.`
        }
        breadcrumbs={[
          { label: "Home", path: "/" },
          { label: "Building types", path: "/building-types" },
          { label: type.label, path: `/building-types/${type.key}` },
        ]}
      />

      <div className="mx-auto max-w-6xl px-4 py-8">
        <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: "Floor area", value: `${area(floorArea)}` },
            { label: "Gross wall area", value: `${area(wallArea)}` },
            { label: "Wall height", value: `${round(type.wallHeightM)} m` },
            {
              label: "Room types",
              value: `${type.rooms.length}`,
            },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-xl border border-border bg-card p-4"
            >
              <dt className="text-xs uppercase tracking-wide text-muted-foreground">
                {stat.label}
              </dt>
              <dd className="mt-1 text-2xl font-semibold text-foreground">
                {stat.value}
              </dd>
            </div>
          ))}
        </dl>

        <section className="mt-10">
          <h2 className="text-xl font-semibold text-foreground">
            Room schedule
          </h2>
          <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
            Reference dimensions in metres. Identical rooms are grouped, and
            every figure can be edited once the type is loaded into a
            calculator.
          </p>
          <div className="mt-4 overflow-x-auto rounded-xl border border-border">
            <table className="w-full min-w-[640px] border-collapse text-sm">
              <thead className="bg-muted/50 text-left">
                <tr>
                  <th className="px-3 py-2 font-medium">Room</th>
                  <th className="px-3 py-2 font-medium">Length (m)</th>
                  <th className="px-3 py-2 font-medium">Width (m)</th>
                  <th className="px-3 py-2 font-medium">Height (m)</th>
                  <th className="px-3 py-2 font-medium">Count</th>
                  <th className="px-3 py-2 font-medium">{`Floor (${areaLabel})`}</th>
                  <th className="px-3 py-2 font-medium">{`Wall (${areaLabel})`}</th>
                </tr>
              </thead>
              <tbody>
                {type.rooms.map((room, index) => {
                  const count = Math.max(1, room.quantity ?? 1);
                  return (
                    <tr
                      key={`${room.label}-${index}`}
                      className="border-t border-border"
                    >
                      <td className="px-3 py-2 text-foreground">
                        {room.label}
                      </td>
                      <td className="px-3 py-2 text-muted-foreground">
                        {round(room.l)}
                      </td>
                      <td className="px-3 py-2 text-muted-foreground">
                        {round(room.w)}
                      </td>
                      <td className="px-3 py-2 text-muted-foreground">
                        {round(type.wallHeightM)}
                      </td>
                      <td className="px-3 py-2 text-muted-foreground">
                        {count}
                      </td>
                      <td className="px-3 py-2 text-muted-foreground">
                        {cellArea(room.l * room.w * count)}
                      </td>
                      <td className="px-3 py-2 text-muted-foreground">
                        {cellArea(
                          2 * (room.l + room.w) * type.wallHeightM * count,
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section className="mt-10">
          <h2 className="text-xl font-semibold text-foreground">
            Estimate a {type.label.toLowerCase()}
          </h2>
          <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
            Pick a calculator, then select {type.label} as the building type.
            The schedule above loads as editable rooms, and the deterministic
            engine does the rest: quantities, coverage, waste and current market
            prices.
          </p>
          <div className="mt-3 flex flex-wrap gap-3 text-sm">
            {CALCULATORS.map((calc) => (
              <Link
                key={calc.to}
                to={calc.to}
                state={type ? { buildingPresetId: type.key } : undefined}
                className="rounded-lg border border-border px-3 py-1.5 text-foreground hover:bg-muted"
              >
                {calc.label}
              </Link>
            ))}
          </div>
        </section>

        {type.residential && (
          <section className="mt-10">
            <h2 className="text-xl font-semibold text-foreground">
              Work out the materials, trade by trade
            </h2>
            <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
              Each guide shows how to measure one trade of a{" "}
              {type.label.toLowerCase()} from its drawings, so the quantities
              can be checked before they are priced.
            </p>
            <ul className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
              {RESIDENTIAL_QUANTITY_GUIDES.map((guide) => (
                <li key={guide.path}>
                  <Link
                    to={guide.path}
                    className="font-medium text-foreground underline underline-offset-2"
                  >
                    {guide.label}
                  </Link>
                  <span className="text-muted-foreground">
                    : {guide.answers}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {type.residential && (
          <TrackMyBuildLink
            className="mt-10"
            path={`/building-types/${type.key}`}
            buildingTypeLabel={type.label}
          />
        )}

        <PlanGallery plans={plans} typeKey={type.key} />

        <section className="mt-10">
          <h2 className="text-xl font-semibold text-foreground">
            {type.label} questions
          </h2>
          <dl className="mt-4 space-y-4">
            {faqs.map((faq) => (
              <div key={faq.q}>
                <dt className="font-medium text-foreground">{faq.q}</dt>
                <dd className="mt-1 text-sm text-muted-foreground">{faq.a}</dd>
              </div>
            ))}
          </dl>
        </section>

        <nav aria-label="Building types" className="mt-10 text-sm">
          <Link
            to="/building-types"
            className="text-foreground underline underline-offset-2"
          >
            All building types
          </Link>
        </nav>
        <AdSlot slotKey="learn_category_mid" className="mt-8" />
      </div>
    </>
  );
}
