import SpecialistToolPage, {
  num,
  req,
  type FormValues,
  type SpecialistToolConfig,
} from "@/components/tools/specialist/SpecialistToolPage";
import {
  calculateSoilCapacity,
  type PileLayer,
  type SoilResult,
} from "@/lib/estimation/specialist/soil-capacity-engine";
import SoilProfile from "@/components/tools/specialist/visuals/SoilProfile";

const showFooting = (v: FormValues) => v.scalars.mode !== "pile";
const showPile = (v: FormValues) => v.scalars.mode !== "footing";
const isClay = (row: Record<string, string>) => row.type !== "sand";
const isSand = (row: Record<string, string>) => row.type === "sand";

/**
 * Whether the pile toe sits in sand, from the layer log as entered. Only then
 * does the page ask for the sand base factor and its limit; a toe exactly on
 * a boundary bears on the layer below, as in the engine.
 */
export function sandToe(v: FormValues): boolean {
  const L = Number(v.scalars.pLengthM);
  const rows = v.rows.layers ?? [];
  if (!rows.length || !Number.isFinite(L)) return false;
  let top = 0;
  for (const r of rows) {
    const th = Number(r.thicknessM);
    if (!(th > 0)) return false;
    if (top <= L && L < top + th) return r.type === "sand";
    top += th;
  }
  return rows[rows.length - 1].type === "sand";
}

export const SOIL_CAPACITY_CONFIG: SpecialistToolConfig<SoilResult> = {
  route: "/soil-bearing-pile-capacity",
  toolName: "Soil Bearing and Pile Capacity",
  fileSlug: "soil-bearing-pile-capacity",
  defaults: {
    scalars: {
      mode: "both",
      fWidthM: "2",
      fLengthM: "2",
      fDepthM: "1.5",
      fCohesionKPa: "",
      fPhiDeg: "",
      fGammaKNm3: "",
      fWaterTableM: "",
      fFos: "",
      fLoadKN: "1200",
      pDiameterM: "0.6",
      pLengthM: "15",
      pWaterTableM: "",
      pFos: "",
      pBaseNq: "",
      pMaxBaseKPa: "",
      pMaxShaftKPa: "",
      pWorkingLoadKN: "800",
    },
    rows: {
      layers: [
        { thicknessM: "", type: "clay", unitWeightKNm3: "", cuKPa: "", alpha: "", phiDeg: "", beta: "" },
        { thicknessM: "", type: "sand", unitWeightKNm3: "", cuKPa: "", alpha: "", phiDeg: "", beta: "" },
      ],
    },
  },
  groups: [
    {
      key: "mode",
      title: "What to check",
      description:
        "Every soil value comes from your site investigation report. This tool does not estimate the ground for you.",
      fields: [
        {
          key: "mode",
          label: "Check",
          kind: "select",
          options: [
            { value: "both", label: "Footing and pile" },
            { value: "footing", label: "Footing only" },
            { value: "pile", label: "Pile only" },
          ],
        },
      ],
    },
    {
      key: "footing",
      title: "Pad or strip footing",
      description: "Soil values for the founding stratum, from the soil report.",
      when: showFooting,
      fields: [
        { key: "fWidthM", label: "Footing width B", unit: "m" },
        { key: "fLengthM", label: "Footing length L", unit: "m", help: "The longer side. Use a large length for a strip footing." },
        { key: "fDepthM", label: "Founding depth", unit: "m" },
        { key: "fCohesionKPa", label: "Effective cohesion c'", unit: "kPa", siteData: true, placeholder: "0 for sand" },
        { key: "fPhiDeg", label: "Effective friction angle φ'", unit: "°", siteData: true, help: "Use 0 with the undrained strength as c' for a short term check in clay." },
        { key: "fGammaKNm3", label: "Soil unit weight", unit: "kN/m³", siteData: true, placeholder: "16 to 21" },
        { key: "fWaterTableM", label: "Water table depth at the footing (optional)", unit: "m", help: "Blank if the borehole found no water within one footing width below the base." },
        { key: "fFos", label: "Footing factor of safety", unit: "", siteData: true, help: "Set by your code or geotechnical engineer, commonly 2.5 to 3.", placeholder: "2.5 to 3" },
        { key: "fLoadKN", label: "Column load to check (optional)", unit: "kN" },
      ],
    },
    {
      key: "pile",
      title: "Bored pile",
      when: showPile,
      fields: [
        { key: "pDiameterM", label: "Pile diameter", unit: "m" },
        { key: "pLengthM", label: "Pile length", unit: "m" },
        { key: "pWaterTableM", label: "Water table depth at the pile (optional)", unit: "m", help: "Where the borehole struck water. Blank means dry ground, and the page warns you." },
        { key: "pFos", label: "Pile factor of safety", unit: "", siteData: true, help: "Commonly 2 to 3, lower only with load testing.", placeholder: "2 to 3" },
        { key: "pBaseNq", label: "Base bearing factor Nq (sand toe)", unit: "", siteData: true, when: sandToe, help: "For a bored pile toe in sand, from the soil report. Deep bored pile bases mobilise far less than the shallow footing Nq." },
        { key: "pMaxBaseKPa", label: "Base resistance limit (sand toe)", unit: "kPa", siteData: true, when: sandToe, help: "The ceiling on base resistance your geotechnical engineer sets for the toe stratum." },
        { key: "pMaxShaftKPa", label: "Shaft friction limit (optional)", unit: "kPa", help: "A ceiling on unit shaft friction from the soil report. Blank applies none." },
        { key: "pWorkingLoadKN", label: "Working load to check (optional)", unit: "kN" },
      ],
    },
    {
      key: "layers",
      title: "Soil layers from the borehole log",
      description: "From ground level down, reaching below the pile toe. Each layer asks only for the values its soil type uses.",
      when: showPile,
      repeat: {
        itemLabel: "Layer",
        min: 1,
        defaults: { thicknessM: "", type: "clay", unitWeightKNm3: "", cuKPa: "", alpha: "", phiDeg: "", beta: "" },
      },
      fields: [
        { key: "thicknessM", label: "Thickness", unit: "m", siteData: true },
        {
          key: "type",
          label: "Soil",
          kind: "select",
          options: [
            { value: "clay", label: "Clay (undrained)" },
            { value: "sand", label: "Sand or gravel (drained)" },
          ],
        },
        { key: "unitWeightKNm3", label: "Unit weight", unit: "kN/m³", siteData: true },
        { key: "cuKPa", label: "Undrained strength cu", unit: "kPa", siteData: true, rowWhen: isClay },
        { key: "alpha", label: "Adhesion factor α", unit: "", siteData: true, rowWhen: isClay, help: "Often 0.4 to 0.6 for bored piles." },
        { key: "phiDeg", label: "Friction angle φ'", unit: "°", siteData: true, rowWhen: isSand },
        { key: "beta", label: "Shaft coefficient β", unit: "", siteData: true, rowWhen: isSand, help: "K tan δ, often 0.25 to 0.5 for bored piles." },
      ],
    },
  ],
  compute: (v) => {
    const s = v.scalars;
    const layers: PileLayer[] = (v.rows.layers ?? []).map((r) => ({
      thicknessM: req(r.thicknessM),
      type: r.type === "sand" ? "sand" : "clay",
      unitWeightKNm3: req(r.unitWeightKNm3),
      cuKPa: num(r.cuKPa),
      alpha: num(r.alpha),
      phiDeg: num(r.phiDeg),
      beta: num(r.beta),
    }));
    return calculateSoilCapacity({
      footing: showFooting(v)
        ? {
            widthM: req(s.fWidthM),
            lengthM: req(s.fLengthM),
            depthM: req(s.fDepthM),
            cohesionKPa: req(s.fCohesionKPa),
            frictionAngleDeg: req(s.fPhiDeg),
            unitWeightKNm3: req(s.fGammaKNm3),
            waterTableM: num(s.fWaterTableM),
            factorOfSafety: req(s.fFos),
            appliedLoadKN: num(s.fLoadKN),
          }
        : undefined,
      pile: showPile(v)
        ? {
            diameterM: req(s.pDiameterM),
            lengthM: req(s.pLengthM),
            layers,
            waterTableM: num(s.pWaterTableM),
            factorOfSafety: req(s.pFos),
            baseNq: num(s.pBaseNq),
            maxBaseKPa: num(s.pMaxBaseKPa),
            maxShaftKPa: num(s.pMaxShaftKPa),
            workingLoadKN: num(s.pWorkingLoadKN),
          }
        : undefined,
    });
  },
  renderVisual: (v, result) => (
    <SoilProfile
      layers={showPile(v)
        ? (v.rows.layers ?? []).map((r) => ({
            thicknessM: Number(r.thicknessM),
            type: r.type === "sand" ? "sand" : "clay",
          }))
        : []}
      waterTableM={num(showPile(v) ? v.scalars.pWaterTableM : v.scalars.fWaterTableM)}
      footing={showFooting(v)
        ? {
            widthM: Number(v.scalars.fWidthM),
            depthM: Number(v.scalars.fDepthM),
            allowableKPa: result?.footing?.allowableNetKPa ?? null,
          }
        : undefined}
      pile={showPile(v)
        ? {
            lengthM: Number(v.scalars.pLengthM),
            shaftKN: result?.pile?.shaftKN ?? null,
            baseKN: result?.pile?.baseKN ?? null,
            allowableKN: result?.pile?.allowableKN ?? null,
          }
        : undefined}
    />
  ),
  disclaimer:
    "Capacity arithmetic from the soil values you enter. It is not a geotechnical design: a geotechnical engineer sets the design soil values, checks settlement and applies the factors your code requires, and piles are proved by load testing.",
  method:
    "Footing: the general bearing capacity equation with Vesić bearing factors, De Beer shape factors and Hansen depth factors on effective stresses, with the width term reduced for a high water table. The allowable net pressure is the ultimate less the overburden, divided by the factor of safety. Pile: shaft friction is α cu in clay and β times the layer's average σ'v in sand (split at the water table), each capped at the shaft limit; the base is 9 cu in clay or Nq σ'v in sand capped at the base limit you enter, with Nq for a sand toe taken from the soil report. Allowable load is shaft plus base divided by the factor of safety.",
  scopeNote:
    "Vertical, centric load on level ground. Inclined or eccentric loads, slopes, layered soil under footings, settlement, pile groups, negative skin friction and driven piles are outside this check.",
};

export default function SoilBearingPileCapacity() {
  return <SpecialistToolPage config={SOIL_CAPACITY_CONFIG} />;
}
