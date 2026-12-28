/**
 * The staircase on its own.
 *
 * "Stair calculator" is one of the largest searches in the trade (22,200 a month
 * in the US alone), and every result that ranks for it is a stairs-only page.
 * FRELUX's stair maths used to live inside the suspended slab takeoff, where
 * nobody searching for a stair would find it. This page is the stair: the riser
 * and going layout to the market's code, then the concrete, formwork and steel
 * that layout needs.
 *
 * It renders through the same SpecialistToolPage as every other specialist tool,
 * so heading, SEO, breadcrumbs, FAQs, related tools, print and the BOQ CSV all
 * come from the catalogue entry for the route.
 */
import SpecialistToolPage, {
  num,
  req,
  type SpecialistToolConfig,
} from "@/components/tools/specialist/SpecialistToolPage";
import { MarketConcreteGradeSelect } from "@/components/tools/specialist/MarketConcreteGradeSelect";
import { stairCalculatorGuide } from "@/content/calculator-guides/stair-calculator";
import {
  calculateStair,
  type StairCalculatorResult,
} from "@/lib/estimation/specialist/stair-engine";

function StairLayoutTable({ result }: { result: StairCalculatorResult }) {
  const l = result.layout;
  const rows: [string, string][] = [
    ["Stair code", `${l.rules.code} (${l.rules.reference})`],
    ["Risers", `${l.risers} at ${l.riserMm.toFixed(1)} mm`],
    [
      "Going (tread)",
      `${l.goingMm.toFixed(1)} mm, 2R + G = ${l.stepRuleMm.toFixed(0)} mm`,
    ],
    ["Pitch", `${l.pitchDeg.toFixed(1)}°`],
    [
      "Flights",
      `${l.flights[0]} + ${l.flights[1]} risers, ${l.treadsPerFlight[0]} + ${l.treadsPerFlight[1]} treads`,
    ],
    ["Total going", `${(l.flightRunM * 2).toFixed(2)} m over both flights`],
    ["Half landing", `${l.landingLengthM} × ${l.landingDepthM} m`],
    ["Clear width", `${Math.round(l.widthM * 1000)} mm`],
    [
      "Waist",
      `${l.waistMm} mm, ${result.design.recommended_bar_diameter} mm main bars at ${result.design.recommended_bar_spacing} mm`,
    ],
  ];
  return (
    <div className="rounded-2xl border border-border/60 bg-card p-5">
      <h3 className="text-sm font-bold text-foreground">Stair layout</h3>
      <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt className="text-xs text-muted-foreground">{k}</dt>
            <dd className="font-medium text-foreground">{v}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-xs text-muted-foreground">
        Rise {l.risers} × {l.riserMm.toFixed(1)} mm ={" "}
        {(l.risers * l.riserMm).toFixed(0)} mm, the floor-to-floor height you
        entered.
      </p>
    </div>
  );
}

export const STAIR_CONFIG: SpecialistToolConfig<StairCalculatorResult> = {
  route: "/stair-calculator",
  toolName: "Staircase Calculator",
  fileSlug: "stair-calculator",
  defaults: {
    scalars: {
      floorToFloorM: "3",
      stairWidthM: "1",
      concreteGrade: "",
      coverMm: "25",
      concreteWastePercent: "5",
      rebarWastePercent: "5",
    },
    rows: {},
  },
  groups: [
    {
      key: "rise",
      title: "The rise",
      description:
        "How far the stair climbs, finished floor to finished floor. Everything else follows from it: the number of risers, the riser height and the plan length of the flights.",
      fields: [
        {
          key: "floorToFloorM",
          label: "Floor-to-floor height",
          unit: "m",
          help: "Total rise. A typical storey is 2.7 to 3.2 m.",
        },
      ],
    },
    {
      key: "stair",
      title: "The stair",
      description:
        "One dog-leg stair with a half landing per floor. Risers, goings and the minimum width follow your market's building code.",
      fields: [
        {
          key: "stairWidthM",
          label: "Clear stair width",
          unit: "m",
          help: "Raised to the code minimum when narrower, and reported as raised.",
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
    return calculateStair({
      marketCode: ctx.marketCode,
      floorToFloorM: req(s.floorToFloorM),
      stairWidthM: num(s.stairWidthM),
      concreteGrade: s.concreteGrade || undefined,
      coverMm: num(s.coverMm),
      concreteWastePercent: num(s.concreteWastePercent),
      rebarWastePercent: num(s.rebarWastePercent),
    });
  },
  renderDetail: (result) => <StairLayoutTable result={result} />,
  guide: stairCalculatorGuide,
  disclaimer:
    "Preliminary stair layout and takeoff. A structural engineer's drawings and bar bending schedule govern what is built.",
  method:
    "The same riser and going engine as Build-to-Roof's Suspended Floors & Stairs stage and the Suspended Slab & Stair Takeoff, so a stair measured here and the same stair measured inside the slab tool cannot disagree. The fewest risers the code's maximum rise allows, a going from the 2R + G rule kept inside the code's going range, the pitch and the code's minimum width. The waist is designed as a simply supported inclined slab over the flight run with the deflection check. Concrete is the two inclined waists plus the step triangles plus the half landing; cement, sand and granite come from the market's nominal mix and bag size; reinforcement is cut with anchorage and laps and bought in the market's stock lengths; formwork covers the soffits, riser boards, stringer sides and landing edges, with props on a 1.2 m grid.",
  scopeNote:
    "One dog-leg stair with a half landing per floor, in reinforced concrete. Straight flights, winders, spiral and helical stairs, steel and timber stairs, handrails and the slab that carries the stair need their own design.",
};

export default function StairCalculator() {
  return <SpecialistToolPage config={STAIR_CONFIG} />;
}
