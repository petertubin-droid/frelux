import SpecialistToolPage, {
  bool,
  num,
  req,
  type SpecialistToolConfig,
} from "@/components/tools/specialist/SpecialistToolPage";
import {
  calculateStormwater,
  type StormwaterResult,
} from "@/lib/estimation/specialist/stormwater-engine";
import { parseList } from "@/lib/estimation/specialist/types";

const soak = (v: { scalars: Record<string, string> }) =>
  v.scalars.withSoakaway === "true";

export const STORMWATER_CONFIG: SpecialistToolConfig<StormwaterResult> = {
  route: "/stormwater-soakaway",
  toolName: "Stormwater & Soakaway Calculator",
  fileSlug: "stormwater-soakaway",
  defaults: {
    scalars: {
      rainfallIntensityMmHr: "",
      gradientOneIn: "100",
      manningN: "0.010",
      pipeRunM: "40",
      availableDiametersMm: "",
      catchmentPerGullyM2: "50",
      maxChamberSpacingM: "45",
      trenchWidthM: "0.6",
      trenchDepthM: "0.9",
      beddingDepthMm: "100",
      withSoakaway: "true",
      infiltrationRateMs: "",
      stormDurationMin: "60",
      stormRainfallMm: "",
      effectiveDepthM: "1.5",
      porosity: "0.95",
    },
    rows: {
      surfaces: [
        { label: "Roof", areaM2: "200", runoffCoefficient: "0.95" },
        { label: "Paved yard", areaM2: "100", runoffCoefficient: "0.8" },
      ],
      storms: [],
    },
  },
  groups: [
    {
      key: "surfaces",
      title: "Surfaces that drain here",
      description:
        "Roofs, driveways and paving. Runoff coefficient: roofs ≈ 0.95, asphalt or concrete ≈ 0.8–0.9, gravel ≈ 0.5, lawn ≈ 0.2.",
      repeat: {
        itemLabel: "Surface",
        defaults: { label: "", areaM2: "50", runoffCoefficient: "0.8" },
      },
      fields: [
        { key: "label", label: "Name", kind: "text" },
        { key: "areaM2", label: "Plan area", unit: "m²" },
        { key: "runoffCoefficient", label: "Runoff coefficient C" },
      ],
    },
    {
      key: "pipe",
      title: "Design storm and pipe",
      fields: [
        {
          key: "rainfallIntensityMmHr",
          label: "Design rainfall intensity",
          unit: "mm/h",
          help: "From your local intensity, duration and frequency data for the return period your authority sets. There is no global default.",
          placeholder: "From local IDF data",
          siteData: true,
        },
        { key: "gradientOneIn", label: "Pipe gradient, 1 in" },
        {
          key: "manningN",
          label: "Manning n",
          help: "uPVC ≈ 0.010, clay ≈ 0.012, concrete ≈ 0.013",
        },
        { key: "pipeRunM", label: "Pipe run length", unit: "m" },
        {
          key: "availableDiametersMm",
          label: "Bores you can buy (optional)",
          unit: "mm",
          kind: "text",
          help: "Comma separated, e.g. 110, 160, 200, 250. Blank uses 100 to 1200 mm.",
        },
      ],
    },
    {
      key: "layout",
      title: "Gullies, chambers and trench",
      fields: [
        { key: "catchmentPerGullyM2", label: "Area per gully", unit: "m²" },
        { key: "maxChamberSpacingM", label: "Max chamber spacing", unit: "m" },
        { key: "trenchWidthM", label: "Trench width", unit: "m" },
        { key: "trenchDepthM", label: "Average trench depth", unit: "m" },
        { key: "beddingDepthMm", label: "Bed and surround", unit: "mm" },
      ],
    },
    {
      key: "soakaway",
      title: "Soakaway",
      fields: [
        {
          key: "withSoakaway",
          label: "Discharge to a soakaway",
          kind: "checkbox",
        },
        {
          key: "infiltrationRateMs",
          label: "Infiltration rate",
          unit: "m/s",
          help: "Measured by a BRE 365 or percolation test at the soakaway depth.",
          placeholder: "From your soakaway test",
          siteData: true,
          when: soak,
        },
        {
          key: "stormDurationMin",
          label: "Storm duration",
          unit: "min",
          when: soak,
        },
        {
          key: "stormRainfallMm",
          label: "Rainfall depth for that storm",
          unit: "mm",
          help: "From local rainfall data for the same return period.",
          placeholder: "From local rainfall data",
          siteData: true,
          when: soak,
        },
        {
          key: "effectiveDepthM",
          label: "Effective depth below inlet",
          unit: "m",
          when: soak,
        },
        {
          key: "porosity",
          label: "Fill porosity",
          help: "Plastic crates ≈ 0.95, clean rubble ≈ 0.3",
          when: soak,
        },
      ],
    },
    {
      key: "storms",
      title: "Other storms (BRE 365 critical duration)",
      description:
        "BRE 365 sizes the pit for the worst of several storms of the same return period. Add each duration with its rainfall depth from your local data; the page keeps the largest pit.",
      when: soak,
      repeat: {
        itemLabel: "Storm",
        min: 0,
        defaults: { durationMin: "120", rainfallMm: "" },
      },
      fields: [
        { key: "durationMin", label: "Duration", unit: "min" },
        {
          key: "rainfallMm",
          label: "Rainfall depth",
          unit: "mm",
          placeholder: "From local rainfall data",
          siteData: true,
        },
      ],
    },
  ],
  compute: (v) => {
    const s = v.scalars;
    return calculateStormwater({
      surfaces: (v.rows.surfaces ?? []).map((r) => ({
        label: r.label,
        areaM2: req(r.areaM2),
        runoffCoefficient: req(r.runoffCoefficient),
      })),
      rainfallIntensityMmHr: req(s.rainfallIntensityMmHr),
      gradientOneIn: req(s.gradientOneIn),
      manningN: req(s.manningN),
      pipeRunM: req(s.pipeRunM),
      availableDiametersMm: s.availableDiametersMm?.trim()
        ? parseList(s.availableDiametersMm, [])
        : undefined,
      catchmentPerGullyM2: num(s.catchmentPerGullyM2),
      maxChamberSpacingM: num(s.maxChamberSpacingM),
      trenchWidthM: num(s.trenchWidthM),
      trenchDepthM: num(s.trenchDepthM),
      beddingDepthMm: num(s.beddingDepthMm),
      soakaway: bool(s.withSoakaway)
        ? {
            infiltrationRateMs: req(s.infiltrationRateMs),
            stormDurationMin: req(s.stormDurationMin),
            stormRainfallMm: req(s.stormRainfallMm),
            effectiveDepthM: req(s.effectiveDepthM),
            porosity: req(s.porosity),
            otherStorms: (v.rows.storms ?? []).map((r) => ({
              durationMin: req(r.durationMin),
              rainfallMm: req(r.rainfallMm),
            })),
          }
        : undefined,
    });
  },
  disclaimer:
    "Preliminary drainage sizing from the rainfall and infiltration figures you enter. Your drainage authority's method, return period and climate allowance govern the final design.",
  method:
    "Peak runoff from the rational method, Q = C i A, using the rainfall intensity and runoff coefficients you enter for each surface. The pipe is sized by Manning's equation running full and checked for self-cleansing and scour velocity. The soakaway is sized by the BRE Digest 365 storage balance against your measured infiltration rate and checked to half empty within 24 hours. Trench, bedding, backfill, gullies and chambers follow from the pipe run.",
  scopeNote:
    "Rational method and full-bore Manning sizing for small sites. Larger catchments, attenuation with a controlled outfall, and sewer connections need a drainage engineer.",
};

/**
 * Figures for tests and worked examples only. They are not a design basis
 * anywhere and are never loaded into the form.
 */
export const STORMWATER_EXAMPLE_SITE_DATA = {
  rainfallIntensityMmHr: "75",
  infiltrationRateMs: "0.00001",
  stormRainfallMm: "40",
} as const;

export default function StormwaterSoakaway() {
  return <SpecialistToolPage config={STORMWATER_CONFIG} />;
}
