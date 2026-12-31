/**
 * The estimate a homeowner holds a contractor's quote, and later the site's
 * spending, up against: the Build-to-Roof (or Plan Studio) estimate, stage by
 * stage, with the unit prices its materials were priced at.
 *
 * Kept in the browser so the Quote Checker and Track My Build can pick up the
 * estimate the visitor just made without an account. Only figures are kept:
 * no plan, no name beyond the one the visitor gave the project.
 */
import type { BuildToRoofResult } from "@/types/build-to-roof";
import {
  BUILD_STAGE_LABELS,
  isBuildStage,
  type BuildStage,
} from "./build-stages";

export interface BaselineStage {
  stage: BuildStage;
  label: string;
  materials: number;
  labour: number;
  total: number;
}

export interface BaselineMaterial {
  label: string;
  unit: string;
  unitPrice: number;
  quantity: number;
}

export interface EstimateBaseline {
  version: 1;
  /** Where the figures came from, for every sentence that quotes them. */
  source: "build-to-roof" | "plan-studio" | "manual";
  projectName: string;
  marketCode: string;
  currencyCode: string;
  createdAt: string;
  floorAreaM2: number | null;
  floors: number | null;
  stages: BaselineStage[];
  materials: BaselineMaterial[];
  /** Measured labour plus day-rate trades, supervision and fees. */
  labourTotal: number;
  materialsTotal: number;
  contingency: number;
  grandTotal: number;
}

export const BASELINE_STORAGE_KEY = "frelux:estimate-baseline:v1";

const finite = (value: unknown): number =>
  typeof value === "number" && Number.isFinite(value) ? value : 0;

export function baselineFromResult(
  result: BuildToRoofResult,
  meta: {
    source: EstimateBaseline["source"];
    marketCode: string;
    currencyCode: string;
    projectName?: string;
    now?: Date;
  },
): EstimateBaseline {
  const stages: BaselineStage[] = result.stages
    .filter((stage) => isBuildStage(stage.stage))
    .map((stage) => ({
      stage: stage.stage as BuildStage,
      label: stage.stage_label || BUILD_STAGE_LABELS[stage.stage as BuildStage],
      materials: finite(stage.materials_total),
      labour: finite(stage.labour_total),
      total: finite(stage.stage_total),
    }));
  // Labour paid on top of the measured stage labour (day-rate trades,
  // supervision, the contractor's fee) is real money in the quote too.
  const stageLabour = stages.reduce((sum, stage) => sum + stage.labour, 0);
  const roleLabour = Math.max(0, finite(result.labour_total) - stageLabour);
  if (roleLabour > 0)
    stages.push({
      stage: "fees_and_overheads",
      label: "Supervision, day-rate trades and fees",
      materials: 0,
      labour: roleLabour,
      total: roleLabour,
    });
  // Wastage is already inside the materials; the contingency is on top.
  const contingency = finite(result.contingency);
  return {
    version: 1,
    source: meta.source,
    projectName: meta.projectName?.trim() || result.project_name || "My build",
    marketCode: meta.marketCode.toUpperCase(),
    currencyCode: meta.currencyCode.toUpperCase(),
    createdAt: (meta.now ?? new Date()).toISOString(),
    floorAreaM2: finite(result.total_floor_area) || null,
    floors: finite(result.number_of_floors) || null,
    stages,
    materials: (result.shopping_list ?? [])
      .filter((item) => finite(item.unit_price) > 0 && item.unit)
      .map((item) => ({
        label: item.label,
        unit: item.unit,
        unitPrice: finite(item.unit_price),
        quantity: finite(item.total_quantity),
      })),
    labourTotal: finite(result.labour_total),
    materialsTotal: finite(result.materials_total),
    contingency,
    grandTotal: finite(result.grand_total),
  };
}

/** Reads a stored baseline, or null when there is none or it is not one. */
export function parseBaseline(value: unknown): EstimateBaseline | null {
  if (!value || typeof value !== "object") return null;
  const data = value as Partial<EstimateBaseline>;
  if (data.version !== 1 || !Array.isArray(data.stages)) return null;
  if (!(finite(data.grandTotal) > 0)) return null;
  const stages = data.stages.filter(
    (stage): stage is BaselineStage =>
      !!stage && isBuildStage(stage.stage) && finite(stage.total) >= 0,
  );
  return {
    version: 1,
    source:
      data.source === "plan-studio" || data.source === "manual"
        ? data.source
        : "build-to-roof",
    projectName: String(data.projectName ?? "My build"),
    marketCode: String(data.marketCode ?? "NG").toUpperCase(),
    currencyCode: String(data.currencyCode ?? "NGN").toUpperCase(),
    createdAt: String(data.createdAt ?? new Date(0).toISOString()),
    floorAreaM2: finite(data.floorAreaM2) || null,
    floors: finite(data.floors) || null,
    stages,
    materials: Array.isArray(data.materials)
      ? data.materials.filter(
          (item): item is BaselineMaterial =>
            !!item &&
            typeof item.label === "string" &&
            finite(item.unitPrice) > 0,
        )
      : [],
    labourTotal: finite(data.labourTotal),
    materialsTotal: finite(data.materialsTotal),
    contingency: finite(data.contingency),
    grandTotal: finite(data.grandTotal),
  };
}

const storage = (): Storage | null => {
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null;
  }
};

export function saveBaseline(baseline: EstimateBaseline): boolean {
  const store = storage();
  if (!store) return false;
  try {
    store.setItem(BASELINE_STORAGE_KEY, JSON.stringify(baseline));
    return true;
  } catch {
    return false;
  }
}

export function loadBaseline(): EstimateBaseline | null {
  const store = storage();
  if (!store) return null;
  try {
    const raw = store.getItem(BASELINE_STORAGE_KEY);
    return raw ? parseBaseline(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

export function clearBaseline(): void {
  storage()?.removeItem(BASELINE_STORAGE_KEY);
}

/**
 * The Plan Studio drawing's live cost as a baseline. The studio keeps stage
 * totals and the grand total, not the shopping list, so a quote is checked
 * against it stage by stage and overall, and line rates against the price book.
 */
export function baselineFromPlanCost(
  cost: {
    priced: boolean;
    grandTotal: number | null;
    materialsTotal: number | null;
    labourTotal: number | null;
    floorAreaM2: number;
    storeys: number;
    stageBreakdown: { stage: string; label: string; total: number }[];
  },
  meta: {
    marketCode: string;
    currencyCode: string;
    projectName?: string;
    now?: Date;
  },
): EstimateBaseline | null {
  if (!cost.priced || !(finite(cost.grandTotal) > 0)) return null;
  const stages: BaselineStage[] = cost.stageBreakdown
    .filter((stage) => isBuildStage(stage.stage) && finite(stage.total) > 0)
    .map((stage) => ({
      stage: stage.stage as BuildStage,
      label: stage.label || BUILD_STAGE_LABELS[stage.stage as BuildStage],
      materials: 0,
      labour: 0,
      total: finite(stage.total),
    }));
  const stageSum = stages.reduce((sum, stage) => sum + stage.total, 0);
  return {
    version: 1,
    source: "plan-studio",
    projectName: meta.projectName?.trim() || "My Plan Studio drawing",
    marketCode: meta.marketCode.toUpperCase(),
    currencyCode: meta.currencyCode.toUpperCase(),
    createdAt: (meta.now ?? new Date()).toISOString(),
    floorAreaM2: finite(cost.floorAreaM2) || null,
    floors: finite(cost.storeys) || null,
    stages,
    materials: [],
    labourTotal: finite(cost.labourTotal),
    materialsTotal: finite(cost.materialsTotal),
    contingency: Math.max(0, finite(cost.grandTotal) - stageSum),
    grandTotal: finite(cost.grandTotal),
  };
}
