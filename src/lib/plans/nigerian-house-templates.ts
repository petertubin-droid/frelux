/**
 * Pre-loaded starter house templates modelled on common Nigerian residential
 * layouts. Each entry builds its geometry, walls, openings, and area straight
 * from the canonical BUILDING_TYPE_CATALOGUE + buildPlanSpecifications +
 * documentFromPlan pipeline so every template is measured and costed by the
 * exact same engine path as published plans.
 */

import { BUILDING_TYPE_CATALOGUE } from "@/lib/measurement/building-type-catalogue";
import { buildPlanSpecifications, type PlanSpecification } from "./plan-presets";
import { documentFromPlan, type PresetDocument } from "./preset-document";

export interface NigerianHouseTemplateDef {
  id: string;
  typeKey: string;
  label: string;
  globalLabel: string;
  summary: string;
  bedrooms: number;
  storeys: number;
  /** True when the layout represents a multi-room family home expected to carry an ensuite master bedroom. */
  requiresEnsuite: boolean;
}

export const NIGERIAN_HOUSE_TEMPLATES: readonly NigerianHouseTemplateDef[] = [
  {
    id: "ng-2br-bungalow",
    typeKey: "2br-bungalow",
    label: "2BR Bungalow",
    globalLabel: "2BR Bungalow",
    summary: "Compact starter bungalow for small plots",
    bedrooms: 2,
    storeys: 1,
    requiresEnsuite: true,
  },
  {
    id: "ng-3br-bungalow",
    typeKey: "3br-bungalow",
    label: "3BR Bungalow",
    globalLabel: "3BR Bungalow",
    summary: "Family bungalow with dining and ensuite master",
    bedrooms: 3,
    storeys: 1,
    requiresEnsuite: true,
  },
  {
    id: "ng-4br-bungalow",
    typeKey: "4br-bungalow",
    label: "4BR Bungalow",
    globalLabel: "4BR Bungalow",
    summary: "Wide family bungalow on a standard plot",
    bedrooms: 4,
    storeys: 1,
    requiresEnsuite: true,
  },
  {
    id: "ng-3br-duplex",
    typeKey: "3br-duplex",
    label: "3BR Duplex",
    globalLabel: "3BR Two-Storey House",
    summary: "Two-floor home with family lounge",
    bedrooms: 3,
    storeys: 2,
    requiresEnsuite: true,
  },
  {
    id: "ng-4br-duplex",
    typeKey: "4br-duplex",
    label: "4BR Duplex",
    globalLabel: "4BR Two-Storey House",
    summary: "Detached family duplex over two floors",
    bedrooms: 4,
    storeys: 2,
    requiresEnsuite: true,
  },
  {
    id: "ng-5br-duplex",
    typeKey: "5br-duplex",
    label: "5BR Duplex",
    globalLabel: "5BR Two-Storey House",
    summary: "Executive duplex with spacious living areas",
    bedrooms: 5,
    storeys: 2,
    requiresEnsuite: true,
  },
  {
    id: "ng-2br-flat",
    typeKey: "2br-apartment",
    label: "2BR Flat",
    globalLabel: "2BR Apartment",
    summary: "Rental flat layout with balcony",
    bedrooms: 2,
    storeys: 1,
    requiresEnsuite: true,
  },
  {
    id: "ng-bq-self-contain",
    typeKey: "studio",
    label: "Self-Contained / BQ",
    globalLabel: "Studio Unit",
    summary: "Single-room self-contained or boys' quarters",
    bedrooms: 1,
    storeys: 1,
    requiresEnsuite: false,
  },
];

export interface NigerianHouseTemplateSummary extends NigerianHouseTemplateDef {
  floorAreaM2: number;
  roomCount: number;
  displayLabel: string;
}

export function buildNigerianTemplatePlan(
  typeKey: string,
  marketCode = "NG",
): PlanSpecification | null {
  const programme = BUILDING_TYPE_CATALOGUE.find(
    (entry) => entry.key === typeKey,
  );
  if (!programme) return null;
  const plans = buildPlanSpecifications(programme, marketCode);
  return plans[0] ?? null;
}

export function buildNigerianTemplateDocument(
  typeKey: string,
  marketCode = "NG",
): PresetDocument | null {
  const plan = buildNigerianTemplatePlan(typeKey, marketCode);
  if (!plan) return null;
  const def = NIGERIAN_HOUSE_TEMPLATES.find((entry) => entry.typeKey === typeKey);
  const doc = documentFromPlan(plan);
  if (def && marketCode === "NG") {
    return {
      ...doc,
      name: `${def.label} (Starter)`,
    };
  }
  return doc;
}

export function listNigerianTemplateSummaries(
  marketCode = "NG",
): NigerianHouseTemplateSummary[] {
  const isNigeria = marketCode === "NG";
  return NIGERIAN_HOUSE_TEMPLATES.flatMap((def) => {
    const plan = buildNigerianTemplatePlan(def.typeKey, marketCode);
    if (!plan) return [];
    const doc = documentFromPlan(plan);
    return [
      {
        ...def,
        floorAreaM2: plan.floorAreaM2,
        roomCount: doc.rooms.length,
        displayLabel: isNigeria ? def.label : def.globalLabel,
      },
    ];
  });
}
