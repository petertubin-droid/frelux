/**
 * Emits the prerender payload for the building type library: the hub and one
 * page per building type. Runs before vite build, so the payload is committed
 * to scripts/generated/building-types.mjs and imported by prerender.mjs.
 *
 * Run: npm run buildings:prerender
 */

import { trackMyBuildHtml } from "./lib/track-my-build-links.mjs";
import { RESIDENTIAL_QUANTITY_GUIDES } from "@/config/building-type-guides";
import { mkdirSync, writeFileSync } from "fs";
import { join, dirname } from "path";
import {
  BUILDING_TYPE_CATALOGUE,
  BUILDING_CATEGORY_LABELS,
  buildingTypeFloorAreaM2,
  buildingTypeProgrammeSummary,
  buildingTypeWallAreaM2,
} from "../src/lib/measurement/building-type-catalogue";
import { SITE_URL } from "./lib/site-url.mjs";
import { buildPlanSpecifications } from "../src/lib/plans/plan-presets";
import { planSvg } from "../src/lib/plans/plan-svg";
import { planPrices } from "../src/lib/plans/plan-pricing";
import { planCostRange } from "../src/lib/plans/plan-cost-range";

const round = (value: number, digits = 1) =>
  Number.isFinite(value) ? value.toFixed(digits) : "0";

const roomRows = (type: (typeof BUILDING_TYPE_CATALOGUE)[number]): string =>
  type.rooms
    .map((room) => {
      const count = Math.max(1, room.quantity ?? 1);
      const floor = room.l * room.w * count;
      const wall = 2 * (room.l + room.w) * type.wallHeightM * count;
      return (
        "<tr>" +
        `<td>${room.label}</td>` +
        `<td>${round(room.l)}</td>` +
        `<td>${round(room.w)}</td>` +
        `<td>${round(type.wallHeightM)}</td>` +
        `<td>${count}</td>` +
        `<td>${round(floor)}</td>` +
        `<td>${round(wall)}</td>` +
        "</tr>"
      );
    })
    .join("");

const calculatorLinks = [
  ["Paint calculator", "/paint-calculator"],
  ["Screeding calculator", "/screeding-calculator"],
  ["Tile calculator", "/tile-calculator"],
  ["POP ceiling calculator", "/pop-ceiling-calculator"],
  ["Finish estimator", "/finish-estimator"],
]
  .map(([label, path]) => `<li><a href="${path}">${label}</a></li>`)
  .join("");

const quantityGuideLinks = RESIDENTIAL_QUANTITY_GUIDES.map(
  (guide) =>
    `<li><a href="${guide.path}">${guide.label}</a>: ${guide.answers}</li>`,
).join("");

/**
 * The six design plans, written as plain HTML so a crawler reads the same house
 * a visitor sees: the drawing, the schedule behind it and the price the
 * estimator returns for it.
 */
function plansSection(type: (typeof BUILDING_TYPE_CATALOGUE)[number]): string {
  const plans = buildPlanSpecifications(type);
  // planPrices returns one entry per plan, in plan order, with a null price
  // when a market cannot cost that plan.
  const priced = new Map(
    planPrices(plans, "NG").map((entry) => [entry.plan.id, entry.price]),
  );
  const cards = plans
    .map((plan) => {
      const price = priced.get(plan.id) ?? null;
      const floorName = ["ground floor", "first floor", "second floor"];
      const rooms = plan.rooms
        .map(
          (room) =>
            `${room.name} ${room.lengthM} x ${room.widthM} m` +
            ((plan.geometry.storeys ?? 1) > 1
              ? ` (${floorName[room.floor ?? 0] ?? `floor ${room.floor}`})`
              : ""),
        )
        .join(", ");
      const openings = plan.openings
        .map(
          (o) =>
            `${o.code} ${o.label} ${o.widthMm} x ${o.heightMm} mm x ${o.quantity}`,
        )
        .join("; ");
      const openingCount = plan.openings.reduce((n, o) => n + o.quantity, 0);
      return (
        `<article id="plan-${plan.id}">` +
        `<h3>${plan.name}</h3>` +
        `<p>${plan.summary}</p>` +
        planSvg(plan.geometry, {
          title: plan.name,
          subtitle: plan.typeLabel,
          widthM: plan.footprint.lengthM,
          depthM: plan.footprint.widthM,
          totalAreaM2: plan.floorAreaM2,
        }) +
        `<p>${plan.floorAreaM2} m² of floor` +
        ((plan.geometry.storeys ?? 1) > 1
          ? ` over ${plan.geometry.storeys} storeys`
          : "") +
        `, ${plan.rooms.length} spaces, ` +
        `${plan.walls.find((w) => w.kind === "external")?.lengthM ?? 0} m external wall and ` +
        `${plan.walls.find((w) => w.kind === "internal")?.lengthM ?? 0} m of partitions, ` +
        `${openingCount} openings.</p>` +
        (price
          ? `<p>Whole building, priced stage by stage: ${price.symbol}${Math.round(price.total).toLocaleString("en-NG")}.</p>`
          : "") +
        `<p>Rooms: ${rooms}.</p>` +
        `<p>Openings: ${openings}.</p>` +
        `</article>`
      );
    })
    .join("");
  return (
    `<h2>Six design plans for a ${type.label.toLowerCase()}</h2>` +
    `<p>Two economy, two standard and two luxury layouts, each a full room schedule that feeds every FRELUX calculator at once. ` +
    `The prices are the whole building in Nigeria, priced stage by stage from the same engines as the estimators.</p>` +
    cards
  );
}

/**
 * What the plans cost in Nigeria, the market the page is priced for, so the
 * answer to "cost of building a 3 bedroom bungalow in Nigeria" sits in the
 * first paragraph rather than six plans down.
 */
function nigeriaCostRange(
  type: (typeof BUILDING_TYPE_CATALOGUE)[number],
): string {
  const range = planCostRange(planPrices(buildPlanSpecifications(type), "NG"));
  return range ? `<p>${range.sentence("Nigeria")}</p>` : "";
}

function typeContent(type: (typeof BUILDING_TYPE_CATALOGUE)[number]): string {
  const floorArea = buildingTypeFloorAreaM2(type);
  const wallArea = buildingTypeWallAreaM2(type);
  const spaces = type.rooms.reduce(
    (total, room) => total + Math.max(1, room.quantity ?? 1),
    0,
  );
  const faqs = [
    {
      q: `How big is a ${type.label.toLowerCase()}?`,
      a: `About ${Math.round(floorArea)} m² of floor across ${spaces} spaces with a ${round(type.wallHeightM)} m wall height. That is the reference layout; your market profile scales each space family and every room stays editable in the calculator.`,
    },
    {
      q: `How much wall area does a ${type.label.toLowerCase()} have?`,
      a: `About ${Math.round(wallArea)} m² of gross wall area before doors and windows are deducted. The paint and screeding calculators deduct the openings you enter room by room.`,
    },
    {
      q: "Do I have to use these sizes exactly?",
      a: "No. Load the type, then change any room's length, width, height or count, and add or remove rooms. The estimate follows your measurements.",
    },
  ];

  return (
    (type.residential
      ? `<h1>Cost of building a ${type.label}: plans and stage costs</h1>` +
        nigeriaCostRange(type)
      : `<h1>${type.label} room sizes, floor area and wall area</h1>`) +
    `<p>${type.description}. ${BUILDING_CATEGORY_LABELS[type.category]} building type with a full room schedule: length, width and height for every space, about ${Math.round(floorArea)} m² of floor and ${Math.round(wallArea)} m² of wall.</p>` +
    `<h2>Room schedule</h2>` +
    `<table><thead><tr><th>Room</th><th>Length (m)</th><th>Width (m)</th><th>Height (m)</th><th>Count</th><th>Floor (m²)</th><th>Wall (m²)</th></tr></thead><tbody>${roomRows(type)}</tbody></table>` +
    `<h2>Estimate a ${type.label.toLowerCase()}</h2>` +
    `<p>Choose a calculator and select ${type.label} as the building type. The schedule loads as editable rooms and the deterministic engine produces quantities, coverage, waste and current market prices.</p>` +
    `<ul>${calculatorLinks}</ul>` +
    (type.residential
      ? `<h2>Work out the materials, trade by trade</h2>` +
        `<p>Each guide shows how to measure one trade of a ${type.label.toLowerCase()} from its drawings, so the quantities can be checked before they are priced.</p>` +
        `<ul>${quantityGuideLinks}</ul>`
      : "") +
    `<h2>${type.label} questions</h2>` +
    faqs.map((faq) => `<h3>${faq.q}</h3><p>${faq.a}</p>`).join("") +
    (type.residential
      ? trackMyBuildHtml(`/building-types/${type.key}`, type.label)
      : "") +
    `<p><a href="/building-types">All building types</a></p>`
  );
}

export const buildingTypeRoutes = [
  {
    path: "/building-types",
    title: "Building Types: Room Schedules & Floor Areas | FRELUX",
    description:
      "Explore every building type supported by FRELUX calculators, from bungalows to hospitals, with room schedules, dimensions, floor areas and wall areas.",
    priority: "0.9",
    changefreq: "monthly",
    content:
      `<h1>Building types</h1>` +
      `<p>${BUILDING_TYPE_CATALOGUE.length} building types with full room schedules for residential, commercial, hospitality, institutional and industrial buildings. Each type carries length, width and height for every room, so the calculators measure walls and floors the way the building is laid out. Sizes scale to the market you select. Every type carries six design plans, two economy, two standard and two luxury, each with its own floor plan drawing and a whole-building price.</p>` +
      BUILDING_TYPE_CATALOGUE.map(
        (type) =>
          `<h2>${BUILDING_CATEGORY_LABELS[type.category]}</h2>` +
          `<h3><a href="/building-types/${type.key}">${type.label}</a></h3>` +
          `<p>${type.description}. ${type.rooms.length} room types, about ${Math.round(
            buildingTypeFloorAreaM2(type),
          )} m² of floor.</p>`,
      ).join(""),
    structuredData: [
      {
        "@context": "https://schema.org",
        "@type": "ItemList",
        name: "FRELUX building types",
        numberOfItems: BUILDING_TYPE_CATALOGUE.length,
        itemListElement: BUILDING_TYPE_CATALOGUE.map((type, index) => ({
          "@type": "ListItem",
          position: index + 1,
          name: type.label,
          url: `${SITE_URL}/building-types/${type.key}/`,
        })),
      },
    ],
  },
  {
    path: "/design-plans",
    title:
      "Building Design Plans: 6 Layouts per Type | FRELUX",
    description:
      "Six design plans per building type (economy, standard and luxury) with floor plans, room and opening schedules, and whole-building cost estimates.",
    priority: "0.9",
    changefreq: "monthly",
    keywords:
      "building design plans, floor plan presets, economy standard luxury house plans, room schedule, door and window schedule, building plan cost",
    content:
      `<h1>Building design plans</h1>` +
      `<p>${BUILDING_TYPE_CATALOGUE.length} building types, ${BUILDING_TYPE_CATALOGUE.length * 6} plans. Every plan is a real room schedule with its walls, doors and windows measured, so one click hydrates the blockwork, roof, plastering, tiling, POP, paint, electrical and plumbing engines together.</p>` +
      BUILDING_TYPE_CATALOGUE.map((type) => {
        const plans = buildPlanSpecifications(type);
        return (
          `<h2><a href="/building-types/${type.key}">${type.label}</a></h2>` +
          `<ul>` +
          plans
            .map(
              (plan) =>
                `<li><a href="/building-types/${type.key}#plan-${plan.id}">${plan.name}</a>: ${Math.round(
                  plan.floorAreaM2,
                )} m², ${plan.rooms.length} spaces, ${plan.openings.reduce(
                  (n, opening) => n + opening.quantity,
                  0,
                )} openings, ${plan.footprint.lengthM} × ${plan.footprint.widthM} m.</li>`,
            )
            .join("") +
          `</ul>`
        );
      }).join(""),
    structuredData: [
      {
        "@context": "https://schema.org",
        "@type": "ItemList",
        name: "FRELUX building design plans",
        numberOfItems: BUILDING_TYPE_CATALOGUE.length * 6,
        itemListElement: BUILDING_TYPE_CATALOGUE.flatMap((type) =>
          buildPlanSpecifications(type).map((plan) => ({
            "@type": "ListItem",
            name: `${type.label}: ${plan.name}`,
            url: `${SITE_URL}/building-types/${type.key}/#plan-${plan.id}`,
          })),
        ).map((item, index) => ({ ...item, position: index + 1 })),
      },
    ],
  },
  ...BUILDING_TYPE_CATALOGUE.map((type) => {
    const floorArea = buildingTypeFloorAreaM2(type);
    const wallArea = buildingTypeWallAreaM2(type);
    const summary = buildingTypeProgrammeSummary(type.key);
    return {
      path: `/building-types/${type.key}`,
      title: summary?.title ?? `${type.label} | FRELUX`,
      // The plans lead the description: a search result is clamped to one
      // sentence or two, and the six layouts are what this page adds.
      description: `${type.label} design plans: six layouts, two economy, two standard and two luxury, from ${Math.round(
        Math.min(...buildPlanSpecifications(type).map((p) => p.floorAreaM2)),
      )} to ${Math.round(
        Math.max(...buildPlanSpecifications(type).map((p) => p.floorAreaM2)),
      )} m², each priced stage by stage.`,
      priority: "0.8",
      changefreq: "monthly",
      keywords: [
        `${type.label.toLowerCase()} design plans`,
        `${type.label.toLowerCase()} floor plan`,
        `${type.label.toLowerCase()} cost`,
        `${type.label.toLowerCase()} bill of quantities`,
        "building plan presets",
        "room by room estimate",
      ].join(", "),
      content: typeContent(type) + plansSection(type),
      structuredData: [
        {
          "@context": "https://schema.org",
          "@type": "Service",
          name: `${type.label} construction estimation`,
          serviceType: `${type.label} material and cost estimation`,
          description: `${type.label} room schedule and areas, used by the FRELUX calculators to estimate paint, screeding, tiles, POP ceiling and finishing materials.`,
          provider: { "@type": "Organization", name: "FRELUX", url: SITE_URL },
          areaServed: "Worldwide",
          url: `${SITE_URL}/building-types/${type.key}/`,
        },
        {
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: [
            {
              "@type": "Question",
              name: `How big is a ${type.label.toLowerCase()}?`,
              acceptedAnswer: {
                "@type": "Answer",
                text: `About ${Math.round(floorArea)} m² of floor with a ${round(
                  type.wallHeightM,
                )} m wall height in the reference layout.`,
              },
            },
            {
              "@type": "Question",
              name: `How much wall area does a ${type.label.toLowerCase()} have?`,
              acceptedAnswer: {
                "@type": "Answer",
                text: `About ${Math.round(
                  wallArea,
                )} m² of gross wall area before doors and windows are deducted.`,
              },
            },
          ],
        },
      ],
    };
  }),
];

const outPath = join("scripts", "generated", "building-types.mjs");
mkdirSync(dirname(outPath), { recursive: true });
const payload =
  `// GENERATED FILE - do not edit. Regenerate with: npm run buildings:prerender\n` +
  `export const buildingTypeRoutes = ${JSON.stringify(buildingTypeRoutes, null, 2)};\n`;
writeFileSync(outPath, payload);
console.log(
  `building-types prerender: ${buildingTypeRoutes.length} routes -> ${outPath}`,
);
