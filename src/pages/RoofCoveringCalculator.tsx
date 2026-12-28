import { lazy, Suspense } from "react";
import SpecialistToolPage, {
  num,
  req,
  type FormValues,
  type SpecialistToolConfig,
} from "@/components/tools/specialist/SpecialistToolPage";
import {
  calculateRoofCovering,
  COVERING_MATERIAL_LABELS,
  type CoveringMaterial,
  type CoveringRoofType,
  type RoofCoveringResult,
} from "@/lib/estimation/specialist/roof-covering-engine";

const RoofModel3D = lazy(() => import("@/components/roof-view/RoofModel3D"));

const ROOF_TYPES = [
  { value: "gable", label: "Gable (two slopes)" },
  { value: "hip", label: "Hip (four slopes)" },
  { value: "mono_pitch", label: "Mono-pitch (one slope)" },
  { value: "flat", label: "Flat" },
];

const notFlat = (v: FormValues) => v.scalars.roofType !== "flat";

function PlaneTable({ result }: { result: RoofCoveringResult }) {
  return (
    <div className="rounded-2xl border border-border/60 bg-card p-5">
      <h3 className="text-sm font-bold text-foreground">Roof planes</h3>
      <table className="mt-3 w-full text-sm">
        <thead>
          <tr className="text-left text-xs text-muted-foreground">
            <th className="py-1">Plane</th>
            <th className="py-1 text-right">Plan m²</th>
            <th className="py-1 text-right">Sloped m²</th>
          </tr>
        </thead>
        <tbody>
          {result.planes.map((p) => (
            <tr key={p.id} className="border-t border-border/40">
              <td className="py-1">{p.label}</td>
              <td className="py-1 text-right">
                {p.projected_area_m2.toFixed(2)}
              </td>
              <td className="py-1 text-right">{p.sloped_area_m2.toFixed(2)}</td>
            </tr>
          ))}
          <tr className="border-t border-border font-semibold">
            <td className="py-1">Total</td>
            <td className="py-1" />
            <td className="py-1 text-right">{result.roofAreaM2.toFixed(2)}</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

/**
 * The pitch, the three ways a site states it. A roofer measures rise and run
 * with a level and a tape; a drawing gives degrees; a US drawing gives rise per
 * 12. All three are the same angle, so the page prints the one you did not
 * enter.
 */
function PitchReadoutTable({ result }: { result: RoofCoveringResult }) {
  const p = result.pitch;
  const rows: [string, string][] = [
    ["Pitch", `${p.deg}°`],
    ["Rise to run", p.ratio],
    ["Rise per 12 horizontal", `${p.xIn12} in 12`],
    ["Gradient", `${p.percent}%`],
  ];
  return (
    <div className="mt-3 rounded-2xl border border-border/60 bg-card p-5">
      <h3 className="text-sm font-bold text-foreground">Roof pitch</h3>
      <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt className="text-xs text-muted-foreground">{k}</dt>
            <dd className="font-medium text-foreground">{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export const ROOF_COVERING_CONFIG: SpecialistToolConfig<RoofCoveringResult> = {
  route: "/roof-covering-calculator",
  toolName: "Roof Covering Calculator",
  fileSlug: "roof-covering",
  defaults: {
    scalars: {
      lengthM: "12",
      widthM: "10",
      overhangM: "0.6",
      roofType: "gable",
      pitchDeg: "25",
      material: "long_span_aluminium",
      customCoverM2: "1.5",
      sheetWastePercent: "5",
    },
    rows: {},
  },
  groups: [
    {
      key: "roof",
      title: "Roof shape",
      description:
        "The building footprint at the wall line. The overhang is added on every side.",
      fields: [
        { key: "lengthM", label: "Building length", unit: "m" },
        { key: "widthM", label: "Building width", unit: "m" },
        { key: "overhangM", label: "Eave overhang", unit: "m" },
        {
          key: "pitchDeg",
          label: "Roof pitch",
          unit: "°",
          when: notFlat,
          help: "Type the pitch, or leave it blank and enter the rise and run you measured.",
        },
        {
          key: "pitchRiseM",
          label: "Rise",
          unit: "m",
          when: notFlat,
          help: "Vertical height the roof climbs over the run. Only needed when the pitch above is blank.",
        },
        {
          key: "pitchRunM",
          label: "Run",
          unit: "m",
          when: notFlat,
          help: "Horizontal distance the rise is measured over, eave to ridge on a mono-pitch or half the span on a gable.",
        },
        {
          key: "roofType",
          label: "Roof type",
          kind: "select",
          options: ROOF_TYPES,
        },
      ],
    },
    {
      key: "covering",
      title: "Covering",
      fields: [
        {
          key: "material",
          label: "Roofing material",
          kind: "select",
          options: (
            Object.keys(COVERING_MATERIAL_LABELS) as CoveringMaterial[]
          ).map((value) => ({ value, label: COVERING_MATERIAL_LABELS[value] })),
        },
        {
          key: "customCoverM2",
          label: "Cover area per piece",
          unit: "m²",
          help: "The effective (laid) cover of one piece after side and end laps, from the manufacturer.",
          when: (v) => v.scalars.material === "custom",
        },
        { key: "sheetWastePercent", label: "Sheet waste", unit: "%" },
      ],
    },
  ],
  compute: (v) => {
    const s = v.scalars;
    return calculateRoofCovering({
      lengthM: req(s.lengthM),
      widthM: req(s.widthM),
      overhangM: req(s.overhangM),
      pitchDeg: num(s.pitchDeg),
      pitchRiseM: num(s.pitchRiseM),
      pitchRunM: num(s.pitchRunM),
      roofType: s.roofType as CoveringRoofType,
      material: s.material as CoveringMaterial,
      customCoverM2: num(s.customCoverM2),
      sheetWastePercent: num(s.sheetWastePercent),
    });
  },
  renderVisual: (v, result) =>
    result ? (
      <div className="rounded-2xl border border-border/60 bg-card p-4">
        <Suspense
          fallback={<div className="h-72 rounded-xl bg-muted sm:h-96" />}
        >
          <RoofModel3D
            input={{
              lengthM: Number(v.scalars.lengthM),
              widthM: Number(v.scalars.widthM),
              overhangM: Number(v.scalars.overhangM),
              pitchDeg: Number(v.scalars.pitchDeg) || 0,
              roofType: v.scalars.roofType as CoveringRoofType,
            }}
          />
        </Suspense>
      </div>
    ) : null,
  renderDetail: (result) => (
    <>
      <PlaneTable result={result} />
      <PitchReadoutTable result={result} />
    </>
  ),
  disclaimer:
    "Preliminary roof covering takeoff. Sheet lengths, laps and fixing patterns follow the manufacturer's installation guide and your roofer's setting out.",
  method:
    "The same rules as Build-to-Roof's roofing stage. The roof is split into its planes (two for a gable, two trapezoids and two triangles for a hip, one for a mono-pitch) and each plane's plan area is divided by the cosine of the pitch. Fixed-size panels are counted from the area plus waste; long-span aluminium is counted in 0.9 m cover widths across every slope and cut to the slope length, so it is also given in linear metres. Ridge and hip lengths come from the geometry with a 5% trim allowance, screws at ten per 1.52 m² panel on the area actually ordered, and fascia around the eave perimeter.",
  scopeNote:
    "Rectangular roofs with one pitch. Valleys, dormers and intersecting roofs need each section measured separately; the 3D Roof Geometry Editor traces them.",
};

export default function RoofCoveringCalculator() {
  return <SpecialistToolPage config={ROOF_COVERING_CONFIG} />;
}
