import SpecialistToolPage, {
  num,
  req,
  type SpecialistToolConfig,
} from "@/components/tools/specialist/SpecialistToolPage";
import { MarketConcreteGradeSelect } from "@/components/tools/specialist/MarketConcreteGradeSelect";
import {
  calculateSuspendedSlabStair,
  type SuspendedSlabStairResult,
} from "@/lib/estimation/specialist/suspended-slab-stair-engine";

function StairLayoutTable({ result }: { result: SuspendedSlabStairResult }) {
  const { slab, stair } = result.takeoff;
  const l = stair.layout;
  const rows: [string, string][] = [
    ["Slab panels", `${slab.panels.alongLength} × ${slab.panels.alongWidth} at ${slab.panels.spanXM} × ${slab.panels.spanYM} m`],
    ["Slab bars", `${slab.design.recommended_bar_diameter} mm at ${slab.design.recommended_bar_spacing} mm${slab.design.recommended_bar_spacing_secondary ? ` / ${slab.design.recommended_bar_spacing_secondary} mm long span` : ""}`],
    ["Stair code", `${l.rules.code} (${l.rules.reference})`],
    ["Flights", `${l.flights[0]} + ${l.flights[1]} risers, ${l.treadsPerFlight[0]} + ${l.treadsPerFlight[1]} treads`],
    ["Riser × going", `${l.riserMm} × ${l.goingMm} mm, pitch ${l.pitchDeg}°`],
    ["Half landing", `${l.landingLengthM} × ${l.landingDepthM} m`],
    ["Stair main bars", `${stair.design.recommended_bar_diameter} mm at ${stair.design.recommended_bar_spacing} mm`],
  ];
  return (
    <div className="rounded-2xl border border-border/60 bg-card p-5">
      <h3 className="text-sm font-bold text-foreground">Slab and stair layout</h3>
      <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt className="text-xs text-muted-foreground">{k}</dt>
            <dd className="font-medium text-foreground">{v}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-xs text-muted-foreground">
        Stair opening in each slab: {slab.stairOpeningM2} m².
      </p>
    </div>
  );
}

export const SUSPENDED_SLAB_STAIR_CONFIG: SpecialistToolConfig<SuspendedSlabStairResult> =
  {
    route: "/suspended-slab-stair-takeoff",
    toolName: "Suspended Slab & Stair Takeoff",
    fileSlug: "suspended-slab-stair",
    defaults: {
      scalars: {
        floorLengthM: "12",
        floorWidthM: "10",
        suspendedFloors: "1",
        floorToFloorM: "3",
        stairWidthM: "1",
        maxPanelSpanM: "4.5",
        concreteGrade: "",
        coverMm: "25",
        concreteWastePercent: "5",
        rebarWastePercent: "5",
      },
      rows: {},
    },
    groups: [
      {
        key: "floor",
        title: "Upper floor",
        description:
          "The footprint of each suspended floor and how many there are. The slab is designed over panels no wider than the span you set, as beams would divide it.",
        fields: [
          { key: "floorLengthM", label: "Floor length", unit: "m" },
          { key: "floorWidthM", label: "Floor width", unit: "m" },
          { key: "suspendedFloors", label: "Suspended floors" },
          { key: "floorToFloorM", label: "Floor-to-floor height", unit: "m" },
          {
            key: "maxPanelSpanM",
            label: "Largest panel span",
            unit: "m",
            help: "Beam grid spacing. Spans over about 4.5 m thicken the slab quickly.",
          },
        ],
      },
      {
        key: "stair",
        title: "Stair",
        description:
          "One dog-leg stair with a half landing per floor. Risers, goings and the minimum width follow your market's building code.",
        fields: [
          {
            key: "stairWidthM",
            label: "Clear stair width",
            unit: "m",
            help: "Raised to the code minimum when narrower.",
          },
        ],
      },
      {
        key: "materials",
        title: "Concrete, steel and waste",
        fields: [
          {
            key: "concreteGrade",
            label: "Concrete grade",
            kind: "custom",
            render: (p) => <MarketConcreteGradeSelect {...p} />,
          },
          { key: "coverMm", label: "Cover to reinforcement", unit: "mm" },
          { key: "concreteWastePercent", label: "Concrete waste", unit: "%" },
          { key: "rebarWastePercent", label: "Reinforcement waste", unit: "%" },
        ],
      },
    ],
    compute: (v, ctx) => {
      const s = v.scalars;
      return calculateSuspendedSlabStair({
        marketCode: ctx.marketCode,
        floorLengthM: req(s.floorLengthM),
        floorWidthM: req(s.floorWidthM),
        suspendedFloors: req(s.suspendedFloors),
        floorToFloorM: req(s.floorToFloorM),
        stairWidthM: num(s.stairWidthM),
        maxPanelSpanM: num(s.maxPanelSpanM),
        concreteGrade: s.concreteGrade || undefined,
        coverMm: num(s.coverMm),
        concreteWastePercent: num(s.concreteWastePercent),
        rebarWastePercent: num(s.rebarWastePercent),
      });
    },
    renderDetail: (result) => <StairLayoutTable result={result} />,
    disclaimer:
      "Preliminary slab and stair design and takeoff. A structural engineer's drawings and bar bending schedule govern what is built.",
    method:
      "The same engine as Build-to-Roof's Suspended Floors & Stairs stage. The slab thickness and bars come from a two-way slab design over the panel spans to your market's concrete code, with the deflection check. The stair is laid out as two flights and a half landing: the fewest risers the code's maximum rise allows, a going from the 2R + G rule, and the code's minimum width. Concrete is measured as the net slab (less the stair opening) plus the inclined waist, the step triangles and the landing; reinforcement as cut lengths with laps by bar size, bought in stock lengths; formwork on every soffit and edge; props at a 1.2 m grid, re-used floor to floor.",
    scopeNote:
      "Rectangular floor plates with one dog-leg stair per floor. Cantilevers, transfer beams, flat slabs and other stair shapes need a structural design.",
  };

export default function SuspendedSlabStairCalculator() {
  return <SpecialistToolPage config={SUSPENDED_SLAB_STAIR_CONFIG} />;
}
