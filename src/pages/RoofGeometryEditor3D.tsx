import { lazy, Suspense } from "react";
import SpecialistToolPage, {
  req,
  type FormValues,
  type SpecialistToolConfig,
} from "@/components/tools/specialist/SpecialistToolPage";
import { RoofGeometryEditor } from "@/components/roof-view/RoofGeometryEditor";
import { RoofViewPanel } from "@/components/roof-view/RoofViewPanel";
import { createDefaultRoofGeometry } from "@/lib/roof/geometry-engine";
import type { RoofGeometry } from "@/lib/roof/geometry-types";
import {
  calculateRoofGeometryTakeoff,
  type ModelRoofType,
  type RoofGeometryResult,
} from "@/lib/estimation/specialist/roof-geometry-engine";
import { SpecialistInputError } from "@/lib/estimation/specialist/types";
import { useLanguage } from "@/lib/i18n";

const RoofModel3D = lazy(() => import("@/components/roof-view/RoofModel3D"));

/** The tracing surface is 600 SVG units wide (RoofGeometryEditor). */
export const TRACE_CANVAS_PX = 600;

const ROOF_TYPES = [
  { value: "gable", label: "Gable (two slopes)" },
  { value: "hip", label: "Hip (four slopes)" },
  { value: "mono_pitch", label: "Mono-pitch (one slope)" },
  { value: "flat", label: "Flat" },
];

/** One blank section, created once so its id is stable across renders. */
const DEFAULT_GEOMETRY_JSON = JSON.stringify(createDefaultRoofGeometry());

export function parseGeometry(text: string | undefined): RoofGeometry {
  if (!text) return createDefaultRoofGeometry();
  try {
    const g = JSON.parse(text) as RoofGeometry;
    if (!g || !Array.isArray(g.sections)) throw new Error("shape");
    return g;
  } catch {
    throw new SpecialistInputError(
      "The traced outline could not be read. Press Reset to start a new tracing.",
    );
  }
}

export function parsePitches(text: string | undefined): Record<string, number> {
  if (!text) return {};
  try {
    const raw = JSON.parse(text) as Record<string, unknown>;
    const out: Record<string, number> = {};
    for (const [k, v] of Object.entries(raw)) {
      const n = typeof v === "number" ? v : Number(v);
      if (v !== "" && Number.isFinite(n)) out[k] = n;
    }
    return out;
  } catch {
    return {};
  }
}

function safeGeometry(text: string | undefined): RoofGeometry | null {
  try {
    return parseGeometry(text);
  } catch {
    return null;
  }
}

function TracingWorkspace({
  values,
  result,
  setScalar,
}: {
  values: FormValues;
  result: RoofGeometryResult | null;
  setScalar: (key: string, value: string) => void;
}) {
  const { t } = useLanguage();
  const s = values.scalars;
  const geometry =
    safeGeometry(s.geometry) ?? (JSON.parse(DEFAULT_GEOMETRY_JSON) as RoofGeometry);
  let rawPitches: Record<string, string> = {};
  try {
    rawPitches = s.pitches ? (JSON.parse(s.pitches) as Record<string, string>) : {};
  } catch {
    rawPitches = {};
  }
  const setPitch = (id: string, value: string) =>
    setScalar("pitches", JSON.stringify({ ...rawPitches, [id]: value }));

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-border/60 bg-card p-4">
        <h3 className="mb-2 text-sm font-bold text-foreground">
          {t("3D roof model")}
        </h3>
        <Suspense fallback={<div className="h-72 rounded-xl bg-muted sm:h-96" />}>
          <RoofModel3D
            input={{
              lengthM: Number(s.lengthM),
              widthM: Number(s.widthM),
              overhangM: Number(s.overhangM),
              pitchDeg: Number(s.pitchDeg),
              roofType: s.roofType as ModelRoofType,
              eaveHeightM: Number(s.eaveHeightM) || 3,
            }}
          />
        </Suspense>
      </div>

      <div className="rounded-2xl border border-border/60 bg-card p-4">
        <h3 className="text-sm font-bold text-foreground">
          {t("Trace roof sections")}
        </h3>
        <p className="mt-1 text-xs text-muted-foreground">
          {t(
            "Optional. Click to place the corners of each roof section, add a section for every wing or porch, give each its own pitch, then confirm. The full width of the canvas represents the distance set under Tracing scale.",
          )}
        </p>
        <div className="mt-3">
          <RoofViewPanel />
        </div>
        <div className="mt-3">
          <RoofGeometryEditor
            geometry={geometry}
            onChange={(g) => setScalar("geometry", JSON.stringify(g))}
          />
        </div>
        {geometry.sections.length > 0 && (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {geometry.sections.map((section) => {
              const measured = result?.traced.find((r) => r.id === section.id);
              const id = `pitch-${section.id}`;
              return (
                <label
                  key={section.id}
                  htmlFor={id}
                  className="block rounded-lg border border-border/60 p-3"
                >
                  <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    {section.name} · {t("pitch")} (°)
                  </span>
                  <input
                    id={id}
                    type="number"
                    inputMode="decimal"
                    step="any"
                    placeholder={s.pitchDeg}
                    className="mt-1 h-10 w-full rounded-lg border border-border/60 bg-background px-3 text-sm"
                    value={String(rawPitches[section.id] ?? "")}
                    onChange={(e) => setPitch(section.id, e.target.value)}
                  />
                  <span className="mt-1 block text-xs text-muted-foreground">
                    {measured && measured.valid
                      ? `${measured.planAreaM2} m² ${t("plan")} · ${measured.slopedAreaM2} m² ${t("sloped")}`
                      : t("Needs at least three points")}
                  </span>
                </label>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export const ROOF_GEOMETRY_CONFIG: SpecialistToolConfig<RoofGeometryResult> = {
  route: "/roof-geometry-editor",
  toolName: "3D Roof Geometry Editor",
  fileSlug: "roof-geometry",
  defaults: {
    scalars: {
      lengthM: "12",
      widthM: "10",
      overhangM: "0.6",
      roofType: "hip",
      pitchDeg: "25",
      eaveHeightM: "3",
      canvasWidthM: "30",
      geometry: DEFAULT_GEOMETRY_JSON,
      pitches: "",
    },
    rows: {},
  },
  groups: [
    {
      key: "model",
      title: "Roof model",
      description:
        "Shapes the 3D model and its planes and edges. Use the footprint at the wall line; the overhang is added on every side.",
      fields: [
        { key: "lengthM", label: "Building length", unit: "m" },
        { key: "widthM", label: "Building width", unit: "m" },
        { key: "overhangM", label: "Eave overhang", unit: "m" },
        {
          key: "pitchDeg",
          label: "Roof pitch",
          unit: "°",
          when: (v) => v.scalars.roofType !== "flat",
        },
        { key: "eaveHeightM", label: "Eave height", unit: "m" },
        { key: "roofType", label: "Roof type", kind: "select", options: ROOF_TYPES },
      ],
    },
    {
      key: "scale",
      title: "Tracing scale",
      description:
        "How many metres the full width of the tracing canvas represents. Trace a known length first and adjust until it reads correctly.",
      fields: [{ key: "canvasWidthM", label: "Canvas width represents", unit: "m" }],
    },
  ],
  compute: (v) => {
    const s = v.scalars;
    return calculateRoofGeometryTakeoff(
      {
        lengthM: req(s.lengthM),
        widthM: req(s.widthM),
        overhangM: req(s.overhangM),
        pitchDeg: req(s.pitchDeg),
        roofType: s.roofType as ModelRoofType,
        eaveHeightM: Number(s.eaveHeightM) || 3,
      },
      s.geometry
        ? {
            geometry: parseGeometry(s.geometry),
            canvasWidthM: req(s.canvasWidthM),
            canvasWidthPx: TRACE_CANVAS_PX,
            pitches: parsePitches(s.pitches),
          }
        : undefined,
    );
  },
  renderVisual: (values, result, setScalar) => (
    <TracingWorkspace values={values} result={result} setScalar={setScalar} />
  ),
  disclaimer:
    "Roof geometry for planning and takeoff. Confirm critical dimensions on site or from the architect's roof plan before ordering.",
  method:
    "The model's roof planes come from the same decomposition Build-to-Roof uses: each plane's plan area divided by the cosine of its pitch. Eaves, verges, ridge, hips and fascia are measured from the footprint plus the overhang; the rise is the half-span (the full span for a mono-pitch) times the tangent of the pitch, and the common rafter is the run over the cosine. Traced sections are measured with the shoelace formula at the scale you set and sloped by each section's own pitch, so irregular roofs can be measured section by section and read against the model.",
  scopeNote:
    "The 3D model draws rectangular gable, hip, mono-pitch and flat roofs. Traced sections measure any outline in plan but are not drawn in 3D, and valleys between sections are not measured.",
};

export default function RoofGeometryEditor3D() {
  return <SpecialistToolPage config={ROOF_GEOMETRY_CONFIG} />;
}
