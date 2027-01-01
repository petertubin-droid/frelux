/**
 * Which calculators read the shared templates, and which still do not.
 *
 * Two calculators load and save through the shared loader today; the rest keep
 * private forms, which is the gap this file makes visible. The test beside it
 * fails when a calculator page exists on disk without an entry here, so a new
 * tool has to be wired or explicitly exempted before it can land.
 *
 * Wiring recipe, in docs/CHAIN.md: import LoadTemplateButton and
 * useTemplateLoader, map the template payload onto the form state, and add the
 * calculator type to CalculatorType when it needs its own template family.
 */

export type TemplateStatus = "wired" | "planned" | "exempt";

export interface TemplateConsumer {
  /** Page file, relative to the repo root. */
  page: string;
  /** Component name, used in reports. */
  name: string;
  status: TemplateStatus;
  reason: string;
  /**
   * File that actually holds the wiring when the page is a thin wrapper around
   * a shared component (the concrete page renders ConcreteTakeoffCalculator
   * from StructuralCalculator.tsx).
   */
  wiredIn?: string;
}

export const TEMPLATE_CONSUMERS: TemplateConsumer[] = [
  {
    page: "src/pages/SteelFramingCalculator.tsx",
    name: "SteelFramingCalculator",
    status: "wired",
    reason:
      "Loads and saves its wall runs, sections and options through the shared loader (steel_framing template family).",
  },
  {
    page: "src/pages/BoreholeWaterSystemEstimator.tsx",
    name: "BoreholeWaterSystemEstimator",
    status: "planned",
    reason:
      "Has its own dimension form. Migrate it to the shared loader so a saved building template refills every field.",
  },
  {
    page: "src/pages/BuildToRoofEstimator.tsx",
    name: "BuildToRoofEstimator",
    status: "planned",
    reason:
      "Has its own dimension form. Migrate it to the shared loader so a saved building template refills every field.",
  },
  {
    page: "src/pages/ConcreteTakeoffPage.tsx",
    name: "ConcreteTakeoffPage",
    status: "wired",
    reason:
      "The concrete calculator inside it loads and saves through the shared loader (concrete template family).",
    wiredIn: "src/pages/StructuralCalculator.tsx",
  },
  {
    page: "src/pages/ConduitWiringEstimator.tsx",
    name: "ConduitWiringEstimator",
    status: "planned",
    reason:
      "Has its own dimension form. Migrate it to the shared loader so a saved building template refills every field.",
  },
  {
    page: "src/pages/ConfigurableFinishCalculator.tsx",
    name: "ConfigurableFinishCalculator",
    status: "planned",
    reason:
      "Has its own dimension form. Migrate it to the shared loader so a saved building template refills every field.",
  },
  {
    page: "src/pages/ConversationalEstimator.tsx",
    name: "ConversationalEstimator",
    status: "planned",
    reason:
      "Has its own dimension form. Migrate it to the shared loader so a saved building template refills every field.",
  },
  {
    page: "src/pages/CostEstimator.tsx",
    name: "CostEstimator",
    status: "planned",
    reason:
      "Has its own dimension form. Migrate it to the shared loader so a saved building template refills every field.",
  },
  {
    page: "src/pages/DefsCalculator.tsx",
    name: "DefsCalculator",
    status: "planned",
    reason:
      "Has its own dimension form. Migrate it to the shared loader so a saved building template refills every field.",
  },
  {
    page: "src/pages/DoorsWindowsEstimator.tsx",
    name: "DoorsWindowsEstimator",
    status: "planned",
    reason:
      "Has its own dimension form. Migrate it to the shared loader so a saved building template refills every field.",
  },
  {
    page: "src/pages/EarthworksEstimator.tsx",
    name: "EarthworksEstimator",
    status: "planned",
    reason:
      "Has its own dimension form. Migrate it to the shared loader so a saved building template refills every field.",
  },
  {
    page: "src/pages/EifsWallEstimator.tsx",
    name: "EifsWallEstimator",
    status: "planned",
    reason:
      "Has its own dimension form. Migrate it to the shared loader so a saved building template refills every field.",
  },
  {
    page: "src/pages/ElectricalEstimator.tsx",
    name: "ElectricalEstimator",
    status: "planned",
    reason:
      "Has its own dimension form. Migrate it to the shared loader so a saved building template refills every field.",
  },
  {
    page: "src/pages/EmbedCalculator.tsx",
    name: "EmbedCalculator",
    status: "exempt",
    reason:
      "A publisher page that builds an embed snippet; the calculators it embeds run in their own frame, so there is no form here for a building template to refill.",
  },
  {
    page: "src/pages/ExternalScaffoldingEstimator.tsx",
    name: "ExternalScaffoldingEstimator",
    status: "planned",
    reason:
      "Has its own dimension form. Migrate it to the shared loader so a saved building template refills every field.",
  },
  {
    page: "src/pages/FenceBlockCalculator.tsx",
    name: "FenceBlockCalculator",
    status: "planned",
    reason:
      "Has its own dimension form. Migrate it to the shared loader so a saved building template refills every field.",
  },
  {
    page: "src/pages/FinishEstimator.tsx",
    name: "FinishEstimator",
    status: "planned",
    reason:
      "Has its own dimension form. Migrate it to the shared loader so a saved building template refills every field.",
  },
  {
    page: "src/pages/FlooringEstimator.tsx",
    name: "FlooringEstimator",
    status: "planned",
    reason:
      "Has its own dimension form. Migrate it to the shared loader so a saved building template refills every field.",
  },
  {
    page: "src/pages/FoundationCalculator.tsx",
    name: "FoundationCalculator",
    status: "planned",
    reason:
      "Has its own dimension form. Migrate it to the shared loader so a saved building template refills every field.",
  },
  {
    page: "src/pages/FoundationEstimator.tsx",
    name: "FoundationEstimator",
    status: "planned",
    reason:
      "Has its own dimension form. Migrate it to the shared loader so a saved building template refills every field.",
  },
  {
    page: "src/pages/GeneratorEstimator.tsx",
    name: "GeneratorEstimator",
    status: "planned",
    reason:
      "Has its own dimension form. Migrate it to the shared loader so a saved building template refills every field.",
  },
  {
    page: "src/pages/GermanFloorCalculator.tsx",
    name: "GermanFloorCalculator",
    status: "planned",
    reason:
      "Has its own dimension form. Migrate it to the shared loader so a saved building template refills every field.",
  },
  {
    page: "src/pages/GlobalSiteSafetyEstimator.tsx",
    name: "GlobalSiteSafetyEstimator",
    status: "planned",
    reason:
      "Has its own dimension form. Migrate it to the shared loader so a saved building template refills every field.",
  },
  {
    page: "src/pages/IcfWallEstimator.tsx",
    name: "IcfWallEstimator",
    status: "planned",
    reason:
      "Has its own dimension form. Migrate it to the shared loader so a saved building template refills every field.",
  },
  {
    page: "src/pages/ImageEstimator.tsx",
    name: "ImageEstimator",
    status: "planned",
    reason:
      "Has its own dimension form. Migrate it to the shared loader so a saved building template refills every field.",
  },
  {
    page: "src/pages/IncreteFlooringEstimator.tsx",
    name: "IncreteFlooringEstimator",
    status: "planned",
    reason:
      "Has its own dimension form. Migrate it to the shared loader so a saved building template refills every field.",
  },
  {
    page: "src/pages/JoineryMetalworkEstimator.tsx",
    name: "JoineryMetalworkEstimator",
    status: "planned",
    reason:
      "Has its own dimension form. Migrate it to the shared loader so a saved building template refills every field.",
  },
  {
    page: "src/pages/LabourEstimator.tsx",
    name: "LabourEstimator",
    status: "planned",
    reason:
      "Has its own dimension form. Migrate it to the shared loader so a saved building template refills every field.",
  },
  {
    page: "src/pages/LiftTrafficCalculator.tsx",
    name: "LiftTrafficCalculator",
    status: "planned",
    reason:
      "Has its own traffic and handling form. Migrate it to the shared loader so a saved building template refills every field.",
  },
  {
    page: "src/pages/MarginCalculator.tsx",
    name: "MarginCalculator",
    status: "exempt",
    reason:
      "No measured geometry, so a building template has nothing to refill.",
  },
  {
    page: "src/pages/MineralStoneCalculator.tsx",
    name: "MineralStoneCalculator",
    status: "planned",
    reason:
      "Has its own dimension form. Migrate it to the shared loader so a saved building template refills every field.",
  },
  {
    page: "src/pages/PaintCalculator.tsx",
    name: "PaintCalculator",
    status: "planned",
    reason:
      "Has its own dimension form. Migrate it to the shared loader so a saved building template refills every field.",
  },
  {
    page: "src/pages/PaintingEstimator.tsx",
    name: "PaintingEstimator",
    status: "planned",
    reason:
      "Has its own dimension form. Migrate it to the shared loader so a saved building template refills every field.",
  },
  {
    page: "src/pages/ParapetFasciaCalculator.tsx",
    name: "ParapetFasciaCalculator",
    status: "planned",
    reason:
      "Has its own dimension form. Migrate it to the shared loader so a saved building template refills every field.",
  },
  {
    page: "src/pages/PlasterRenderCalculator.tsx",
    name: "PlasterRenderCalculator",
    status: "wired",
    reason:
      "Loads and saves plaster jobs through the shared loader (plaster template family).",
  },
  {
    page: "src/pages/PlumbingEstimator.tsx",
    name: "PlumbingEstimator",
    status: "planned",
    reason:
      "Has its own dimension form. Migrate it to the shared loader so a saved building template refills every field.",
  },
  {
    page: "src/pages/PopCeilingCalculator.tsx",
    name: "PopCeilingCalculator",
    status: "wired",
    reason: "Loads and saves through the shared template loader.",
  },
  {
    page: "src/pages/PopCeilingCostEstimator.tsx",
    name: "PopCeilingCostEstimator",
    status: "planned",
    reason:
      "Has its own dimension form. Migrate it to the shared loader so a saved building template refills every field.",
  },
  {
    page: "src/pages/ReinforcementEstimator.tsx",
    name: "ReinforcementEstimator",
    status: "planned",
    reason:
      "Has its own dimension form. Migrate it to the shared loader so a saved building template refills every field.",
  },
  {
    page: "src/pages/RenovationEstimator.tsx",
    name: "RenovationEstimator",
    status: "planned",
    reason:
      "Has its own dimension form. Migrate it to the shared loader so a saved building template refills every field.",
  },
  {
    page: "src/pages/RetainingWallEstimator.tsx",
    name: "RetainingWallEstimator",
    status: "planned",
    reason:
      "Has its own dimension form. Migrate it to the shared loader so a saved building template refills every field.",
  },
  {
    page: "src/pages/RoofCoveringCalculator.tsx",
    name: "RoofCoveringCalculator",
    status: "planned",
    reason:
      "Has its own dimension form. Migrate it to the shared loader so a saved building template refills every field.",
  },
  {
    page: "src/pages/RoofFramingEstimator.tsx",
    name: "RoofFramingEstimator",
    status: "planned",
    reason:
      "Has its own dimension form. Migrate it to the shared loader so a saved building template refills every field.",
  },
  {
    page: "src/pages/ScreedingCalculator.tsx",
    name: "ScreedingCalculator",
    status: "planned",
    reason:
      "Has its own dimension form. Migrate it to the shared loader so a saved building template refills every field.",
  },
  {
    page: "src/pages/ScreedingCostEstimator.tsx",
    name: "ScreedingCostEstimator",
    status: "planned",
    reason:
      "Has its own dimension form. Migrate it to the shared loader so a saved building template refills every field.",
  },
  {
    page: "src/pages/SlabPropFormworkCalculator.tsx",
    name: "SlabPropFormworkCalculator",
    status: "planned",
    reason:
      "Has its own dimension form. Migrate it to the shared loader so a saved building template refills every field.",
  },
  {
    page: "src/pages/SmartCalculator.tsx",
    name: "SmartCalculator",
    status: "planned",
    reason:
      "Has its own dimension form. Migrate it to the shared loader so a saved building template refills every field.",
  },
  {
    page: "src/pages/SoffitGutterEstimator.tsx",
    name: "SoffitGutterEstimator",
    status: "planned",
    reason:
      "Has its own dimension form. Migrate it to the shared loader so a saved building template refills every field.",
  },
  {
    page: "src/pages/SolarPvEstimator.tsx",
    name: "SolarPvEstimator",
    status: "planned",
    reason:
      "Has its own dimension form. Migrate it to the shared loader so a saved building template refills every field.",
  },
  {
    page: "src/pages/StairCalculator.tsx",
    name: "StairCalculator",
    status: "planned",
    reason:
      "Has its own stair form on the shared specialist page. Migrate it to the shared loader so a saved building template refills the storey height and stair sizes.",
  },
  {
    page: "src/pages/StandaloneTakeoffPage.tsx",
    name: "StandaloneTakeoffPage",
    status: "planned",
    reason:
      "Has its own dimension form. Migrate it to the shared loader so a saved building template refills every field.",
  },
  {
    page: "src/pages/SteelBeamEstimator.tsx",
    name: "SteelBeamEstimator",
    status: "planned",
    reason:
      "Has its own dimension form. Migrate it to the shared loader so a saved building template refills every field.",
  },
  {
    page: "src/pages/StructuralCalculator.tsx",
    name: "StructuralCalculator",
    status: "planned",
    reason:
      "Has its own dimension form. Migrate it to the shared loader so a saved building template refills every field.",
  },
  {
    page: "src/pages/StuccoCalculator.tsx",
    name: "StuccoCalculator",
    status: "planned",
    reason:
      "Has its own dimension form. Migrate it to the shared loader so a saved building template refills every field.",
  },
  {
    page: "src/pages/SuspendedSlabStairCalculator.tsx",
    name: "SuspendedSlabStairCalculator",
    status: "planned",
    reason:
      "Has its own dimension form. Migrate it to the shared loader so a saved building template refills every field.",
  },
  {
    page: "src/pages/SwimmingPoolCalculator.tsx",
    name: "SwimmingPoolCalculator",
    status: "planned",
    reason:
      "Has its own pool shell and plant form. Migrate it to the shared loader so a saved building template refills every field.",
  },
  {
    page: "src/pages/TallBuildingCalculator.tsx",
    name: "TallBuildingCalculator",
    status: "planned",
    reason:
      "Has its own dimension form. Migrate it to the shared loader so a saved building template refills every field.",
  },
  {
    page: "src/pages/TileCalculator.tsx",
    name: "TileCalculator",
    status: "wired",
    reason: "Loads and saves through the shared template loader.",
  },
  {
    page: "src/pages/TileCostEstimator.tsx",
    name: "TileCostEstimator",
    status: "planned",
    reason:
      "Has its own dimension form. Migrate it to the shared loader so a saved building template refills every field.",
  },
  {
    page: "src/pages/TimberFrameEstimator.tsx",
    name: "TimberFrameEstimator",
    status: "planned",
    reason:
      "Has its own dimension form. Migrate it to the shared loader so a saved building template refills every field.",
  },
  {
    page: "src/pages/TvConsoleCalculator.tsx",
    name: "TvConsoleCalculator",
    status: "planned",
    reason:
      "Has its own dimension form. Migrate it to the shared loader so a saved building template refills every field.",
  },
  {
    page: "src/pages/TyroleneEstimator.tsx",
    name: "TyroleneEstimator",
    status: "planned",
    reason:
      "Has its own dimension form. Migrate it to the shared loader so a saved building template refills every field.",
  },
  {
    page: "src/pages/VisualFinishingEstimator.tsx",
    name: "VisualFinishingEstimator",
    status: "planned",
    reason:
      "Has its own dimension form. Migrate it to the shared loader so a saved building template refills every field.",
  },
  {
    page: "src/pages/WallFinishEstimator.tsx",
    name: "WallFinishEstimator",
    status: "planned",
    reason:
      "Has its own dimension form. Migrate it to the shared loader so a saved building template refills every field.",
  },
  {
    page: "src/pages/WallpaperCalculator.tsx",
    name: "WallpaperCalculator",
    status: "planned",
    reason:
      "Has its own dimension form. Migrate it to the shared loader so a saved building template refills every field.",
  },
  {
    page: "src/pages/WaterTowerEstimator.tsx",
    name: "WaterTowerEstimator",
    status: "planned",
    reason:
      "Has its own dimension form. Migrate it to the shared loader so a saved building template refills every field.",
  },
  {
    page: "src/pages/WaterproofingEstimator.tsx",
    name: "WaterproofingEstimator",
    status: "planned",
    reason:
      "Has its own dimension form. Migrate it to the shared loader so a saved building template refills every field.",
  },
  {
    page: "src/pages/WindowBlindsEstimator.tsx",
    name: "WindowBlindsEstimator",
    status: "planned",
    reason:
      "Has its own dimension form. Migrate it to the shared loader so a saved building template refills every field.",
  },
];

export interface TemplateCoverage {
  wired: number;
  planned: number;
  exempt: number;
  total: number;
}

export function templateCoverage(): TemplateCoverage {
  return {
    wired: TEMPLATE_CONSUMERS.filter((c) => c.status === "wired").length,
    planned: TEMPLATE_CONSUMERS.filter((c) => c.status === "planned").length,
    exempt: TEMPLATE_CONSUMERS.filter((c) => c.status === "exempt").length,
    total: TEMPLATE_CONSUMERS.length,
  };
}

/** Calculators that still keep a private dimension form. */
export function unwiredConsumers(): TemplateConsumer[] {
  return TEMPLATE_CONSUMERS.filter((c) => c.status === "planned");
}
