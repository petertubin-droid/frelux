import SpecialistToolPage, {
  bool,
  num,
  req,
  type SpecialistToolConfig,
} from "@/components/tools/specialist/SpecialistToolPage";
import {
  compareTypologies,
  TYPOLOGY_ORDER,
  TYPOLOGY_SHORT,
  type TypologyComparisonResult,
} from "@/lib/estimation/specialist/typology-comparison-engine";
import { useLanguage } from "@/lib/i18n";

const yes = (b: boolean) => (b ? "Yes" : "No");

function ComparisonTable({ result }: { result: TypologyComparisonResult }) {
  const { t } = useLanguage();
  const rows: { label: string; cell: (c: TypologyComparisonResult["columns"][number]) => string }[] = [
    { label: "Wall build-up", cell: (c) => c.buildUp },
    { label: "Wall thickness (core)", cell: (c) => `${c.coreThicknessMm} mm` },
    { label: "Floor area taken by external walls", cell: (c) => `${c.floorAreaLostM2} m²` },
    { label: "Insulation in the wall", cell: (c) => yes(c.insulatedWall) },
    { label: "Combustible structure", cell: (c) => yes(c.combustibleFrame) },
    { label: "Wet trades (mortar, curing)", cell: (c) => yes(c.wetTrades) },
    { label: "Wall material lines", cell: (c) => String(c.wallLines.length) },
    { label: "Design standards", cell: (c) => c.standards },
  ];
  return (
    <div className="rounded-2xl border border-border/60 bg-card p-5">
      <h3 className="text-sm font-bold text-foreground">{t("Side by side")}</h3>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead>
            <tr className="text-left align-bottom">
              <th scope="col" className="py-2 pr-3 text-xs text-muted-foreground">
                {/* Corner cell over the row labels (a11y audit item 28). */}
                <span className="sr-only">{t("Feature")}</span>
              </th>
              {result.columns.map((c) => (
                <th key={c.typology} className="py-2 pr-3 font-semibold text-foreground">
                  {t(c.name)}
                  {c.regionalDefault && (
                    <span className="ml-1 rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold text-primary">
                      {t("usual in your market")}
                    </span>
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.label} className="border-t border-border/40 align-top">
                <th scope="row" className="py-2 pr-3 text-left text-xs font-medium text-muted-foreground">
                  {t(r.label)}
                </th>
                {result.columns.map((c) => (
                  <td key={c.typology} className="py-2 pr-3 text-foreground">
                    {t(r.cell(c))}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-4 grid gap-3 md:grid-cols-2">
        {result.columns.map((c) => (
          <details key={c.typology} className="rounded-lg border border-border/60 p-3">
            <summary className="cursor-pointer text-sm font-semibold text-foreground">
              {t(c.name)}: {c.wallLines.length} {t("wall lines")}
            </summary>
            <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
              {c.wallLines.map((m) => (
                <li key={m.id}>
                  <span className="text-foreground">{m.name}</span>: {m.final_quantity} {m.unit}
                </li>
              ))}
            </ul>
            {c.roofLines.length > 0 && (
              <p className="mt-2 text-xs text-muted-foreground">
                {t("Also counts its roof")}: {c.roofLines.map((m) => m.name).join(", ")}.
              </p>
            )}
            <p className="mt-2 text-xs text-muted-foreground">{c.limitation}</p>
          </details>
        ))}
      </div>
    </div>
  );
}

export const TYPOLOGY_COMPARISON_CONFIG: SpecialistToolConfig<TypologyComparisonResult> = {
  route: "/building-typology-comparison",
  toolName: "Building Typology Comparison",
  fileSlug: "typology-comparison",
  defaults: {
    scalars: {
      lengthM: "12",
      widthM: "10",
      floorToFloorM: "3",
      floors: "1",
      internalWallM: "30",
      openingsAreaM2: "20",
      openingsCount: "10",
      roofPitchDeg: "30",
      timberStud: "2x6",
      ...Object.fromEntries(TYPOLOGY_ORDER.map((t) => [`use_${t}`, "true"])),
    },
    rows: {},
  },
  groups: [
    {
      key: "building",
      title: "Building",
      description: "One footprint, measured in every system you choose.",
      fields: [
        { key: "lengthM", label: "Building length", unit: "m" },
        { key: "widthM", label: "Building width", unit: "m" },
        { key: "floorToFloorM", label: "Floor-to-floor height", unit: "m" },
        { key: "floors", label: "Floors" },
        { key: "internalWallM", label: "Internal wall length", unit: "m" },
        { key: "openingsAreaM2", label: "Door and window area", unit: "m²" },
        { key: "openingsCount", label: "Number of openings" },
        {
          key: "roofPitchDeg",
          label: "Roof pitch",
          unit: "°",
          help: "Used only by the timber frame's roof lines, which sit outside the wall comparison.",
        },
      ],
    },
    {
      key: "systems",
      title: "Systems to compare",
      fields: [
        ...TYPOLOGY_ORDER.map((t) => ({
          key: `use_${t}`,
          label: TYPOLOGY_SHORT[t],
          kind: "checkbox" as const,
        })),
        {
          key: "timberStud",
          label: "Timber stud size",
          kind: "select" as const,
          options: [
            { value: "2x6", label: "2×6 (140 mm), R-20 batts" },
            { value: "2x4", label: "2×4 (89 mm), R-13 batts" },
          ],
          when: (v) => v.scalars.use_north_american_timber === "true",
        },
      ],
    },
  ],
  compute: (v, ctx) => {
    const s = v.scalars;
    return compareTypologies({
      marketCode: ctx.marketCode,
      lengthM: req(s.lengthM),
      widthM: req(s.widthM),
      floorToFloorM: req(s.floorToFloorM),
      floors: req(s.floors),
      internalWallM: num(s.internalWallM),
      openingsAreaM2: num(s.openingsAreaM2),
      openingsCount: num(s.openingsCount),
      roofPitchDeg: num(s.roofPitchDeg),
      timberStud: s.timberStud === "2x4" ? "2x4" : "2x6",
      typologies: TYPOLOGY_ORDER.filter((t) => bool(s[`use_${t}`])),
    });
  },
  renderDetail: (result) => <ComparisonTable result={result} />,
  disclaimer:
    "Preliminary wall quantities for comparing building systems. Structural, fire and energy design for the chosen system govern what is built.",
  method:
    "Each system is measured on the same footprint, wall height, internal walls and openings. Light timber frame, light-gauge steel and insulated cavity wall come from the same typology assemblies Build-to-Roof attaches to every estimate. The RC frame with block infill is measured the way Build-to-Roof's wall stage measures blocks and mortar, with RC columns at the corners and at no more than 3.6 m, a lintel band over every wall and 15 mm plaster on both faces, so every system includes its structure and its linings. Wall thickness and the floor area it takes are compared from each system's core build-up.",
  scopeNote:
    "Walls only. Foundations, floors, roof covering, services and finishes are outside the comparison; the timber frame's roof items are named on its column but left out of the bill and the comparison.",
};

export default function TypologyAssemblyComparison() {
  return <SpecialistToolPage config={TYPOLOGY_COMPARISON_CONFIG} />;
}
