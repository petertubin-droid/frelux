/**
 * Inside and outside of one building, measured once and quoted together.
 *
 * The plaster page prices one wall area at a time. A builder usually prices the
 * whole house, inside and out, and often does one face now and the other later.
 * This panel measures the building once with `calculateBuildingSurfaces`, runs
 * each face through its own plaster system, and splits the cost into now and
 * later from the same measurement, so the two phases always add up.
 *
 * Everything is stored in metres and square metres; the visitor's length and
 * area units are applied at the edge, so the arithmetic is the same in every
 * market.
 */
import { useMemo, useState } from "react";
import { Building2 } from "lucide-react";
import {
  plasterSidesFromSurfaces,
  quoteBuildingSurfaces,
  type SurfacePhase,
} from "@/lib/estimation/building-surfaces";
import type { OpeningGroup } from "@/lib/estimation/openings";
import type { PlasterSubstrate } from "@/lib/estimation/plaster-render-engine";
import type { AreaUnit, LengthUnit } from "@/lib/use-length-unit";

export interface BuildingSurfacesPanelProps {
  marketCode: string;
  currencyCode?: string;
  lengthUnit: LengthUnit;
  areaUnit: AreaUnit;
  substrate: PlasterSubstrate;
  wastePercent: number;
}

const inputClass =
  "w-full min-w-0 rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground focus:border-brand-purple focus:outline-none";

const PHASES: Array<{ key: SurfacePhase; label: string }> = [
  { key: "both", label: "Inside and outside now" },
  { key: "internal_only", label: "Inside now, outside later" },
  { key: "external_only", label: "Outside now, inside later" },
];

interface OpeningDraft {
  count: string;
  widthM: number;
  heightM: number;
}

function num(value: string): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function NumberField({
  label,
  value,
  onChange,
  hint,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  hint?: string;
}) {
  return (
    <label className="block min-w-0">
      <span className="mb-1 block break-words text-xs font-medium text-muted-foreground">
        {label}
      </span>
      <input
        className={inputClass}
        inputMode="decimal"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      {hint && (
        <span className="mt-1 block text-xs text-muted-foreground">{hint}</span>
      )}
    </label>
  );
}

export default function BuildingSurfacesPanel({
  marketCode,
  currencyCode,
  lengthUnit,
  areaUnit,
  substrate,
  wastePercent,
}: BuildingSurfacesPanelProps) {
  // Canonical metres; the inputs show the visitor's unit. Nothing is
  // prefilled with a building: an empty form measures nothing.
  const [lengthM, setLengthM] = useState<number | null>(null);
  const [widthM, setWidthM] = useState<number | null>(null);
  const [heightM, setHeightM] = useState<number | null>(null);
  const [storeys, setStoreys] = useState("1");
  const [thicknessM, setThicknessM] = useState<number | null>(null);
  const [partitionM, setPartitionM] = useState<number | null>(null);
  const [phase, setPhase] = useState<SurfacePhase>("both");
  const [internalRate, setInternalRate] = useState("");
  const [externalRate, setExternalRate] = useState("");
  const [windows, setWindows] = useState<OpeningDraft>({
    count: "",
    widthM: 1.2,
    heightM: 1.2,
  });
  const [entrance, setEntrance] = useState<OpeningDraft>({
    count: "",
    widthM: 0.9,
    heightM: 2.1,
  });
  const [internalDoors, setInternalDoors] = useState<OpeningDraft>({
    count: "",
    widthM: 0.8,
    heightM: 2.1,
  });

  const show = (metres: number | null) =>
    metres === null
      ? ""
      : String(Math.round(lengthUnit.fromMetres(metres) * 1000) / 1000);
  const read = (value: string): number | null =>
    value.trim() === "" ? null : lengthUnit.toMetres(value);

  // A rate is typed per the visitor's area unit; the engine wants it per m2.
  const unitsPerSqm = areaUnit.fromSqm(1);
  const ratePerSqm = (value: string): number | undefined =>
    value.trim() === "" || !Number.isFinite(Number(value)) || Number(value) < 0
      ? undefined
      : Number(value) * unitsPerSqm;

  const openings = useMemo<OpeningGroup[]>(() => {
    const groups: OpeningGroup[] = [];
    const add = (category: OpeningGroup["category"], draft: OpeningDraft) => {
      const count = Math.round(num(draft.count));
      if (count > 0 && draft.widthM > 0 && draft.heightM > 0) {
        groups.push({
          category,
          widthMm: Math.round(draft.widthM * 1000),
          heightMm: Math.round(draft.heightM * 1000),
          count,
        });
      }
    };
    add("window", windows);
    add("entrance_door", entrance);
    add("internal_door", internalDoors);
    return groups;
  }, [windows, entrance, internalDoors]);

  const ready = (lengthM ?? 0) > 0 && (widthM ?? 0) > 0;

  const quote = useMemo(
    () =>
      ready
        ? quoteBuildingSurfaces({
            marketCode,
            currency: currencyCode,
            lengthM: lengthM ?? 0,
            widthM: widthM ?? 0,
            wallHeightM: heightM ?? undefined,
            storeys: num(storeys),
            wallThicknessM: thicknessM ?? undefined,
            internalWallLengthM: partitionM ?? undefined,
            openings,
            phase,
            rates: {
              internal: ratePerSqm(internalRate),
              external: ratePerSqm(externalRate),
            },
          })
        : null,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      ready,
      marketCode,
      currencyCode,
      lengthM,
      widthM,
      heightM,
      storeys,
      thicknessM,
      partitionM,
      openings,
      phase,
      internalRate,
      externalRate,
      unitsPerSqm,
    ],
  );

  const plaster = useMemo(
    () =>
      quote
        ? plasterSidesFromSurfaces(quote.surfaces, {
            marketCode,
            internalSystem: "gypsum_interior",
            externalSystem: "exterior_render",
            internal: { substrate, wastePercent },
            external: { substrate, wastePercent },
          })
        : null,
    [quote, marketCode, substrate, wastePercent],
  );

  const money = (amount: number) => {
    const code = quote?.currency;
    if (!code || code === "UNSPECIFIED") {
      return amount.toLocaleString(undefined, { maximumFractionDigits: 2 });
    }
    try {
      return new Intl.NumberFormat(undefined, {
        style: "currency",
        currency: code,
      }).format(amount);
    } catch {
      return `${code} ${amount.toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
    }
  };
  const area = (sqm: number) =>
    `${areaUnit.fromSqm(sqm).toLocaleString(undefined, { maximumFractionDigits: 2 })} ${areaUnit.label}`;

  const openingFields = (
    title: string,
    draft: OpeningDraft,
    set: (next: OpeningDraft) => void,
  ) => (
    <div className="grid grid-cols-3 gap-2">
      <NumberField
        label={`${title}: count`}
        value={draft.count}
        onChange={(count) => set({ ...draft, count })}
      />
      <NumberField
        label={`Width (${lengthUnit.label})`}
        value={show(draft.widthM)}
        onChange={(v) => set({ ...draft, widthM: read(v) ?? 0 })}
      />
      <NumberField
        label={`Height (${lengthUnit.label})`}
        value={show(draft.heightM)}
        onChange={(v) => set({ ...draft, heightM: read(v) ?? 0 })}
      />
    </div>
  );

  const faces = quote
    ? ([
        {
          key: "external" as const,
          title: "Outside face (render)",
          result: quote.surfaces.external,
          bags: plaster?.external.totals.bags ?? null,
        },
        {
          key: "internal" as const,
          title: "Inside face (gypsum)",
          result: quote.surfaces.internal,
          bags: plaster?.internal?.totals.bags ?? null,
        },
      ] as const)
    : [];

  return (
    <section
      aria-labelledby="building-surfaces-heading"
      className="space-y-4 rounded-2xl border border-border bg-card p-5"
    >
      <div>
        <h2
          id="building-surfaces-heading"
          className="flex items-center gap-2 text-base font-semibold text-foreground"
        >
          <Building2 className="h-4 w-4 text-brand-purple" />
          Whole building: inside and outside
        </h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Measure the building once. Each face is priced with its own system,
          and the job can be split into now and later without measuring twice.
          Use outside dimensions.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <NumberField
          label={`Building length (${lengthUnit.label})`}
          value={show(lengthM)}
          onChange={(v) => setLengthM(read(v))}
        />
        <NumberField
          label={`Building width (${lengthUnit.label})`}
          value={show(widthM)}
          onChange={(v) => setWidthM(read(v))}
        />
        <NumberField
          label={`Storey height (${lengthUnit.label})`}
          value={show(heightM)}
          onChange={(v) => setHeightM(read(v))}
        />
        <NumberField label="Storeys" value={storeys} onChange={setStoreys} />
        <NumberField
          label={`External wall thickness (${lengthUnit.label})`}
          value={show(thicknessM)}
          onChange={(v) => setThicknessM(read(v))}
          hint="Optional. Measures the inside face on the inner perimeter."
        />
        <NumberField
          label={`Internal walls per storey (${lengthUnit.label})`}
          value={show(partitionM)}
          onChange={(v) => setPartitionM(read(v))}
          hint="Each wall once. Needed for the inside face."
        />
      </div>

      <div className="space-y-2">
        {openingFields("Windows", windows, setWindows)}
        {openingFields("Entrance doors", entrance, setEntrance)}
        {openingFields("Internal doors", internalDoors, setInternalDoors)}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <label className="col-span-2 block">
          <span className="mb-1 block text-xs font-medium text-muted-foreground">
            What is being done now
          </span>
          <select
            className={inputClass}
            value={phase}
            onChange={(e) => setPhase(e.target.value as SurfacePhase)}
          >
            {PHASES.map((p) => (
              <option key={p.key} value={p.key}>
                {p.label}
              </option>
            ))}
          </select>
        </label>
        <NumberField
          label={`Inside rate (${quote?.currency && quote.currency !== "UNSPECIFIED" ? quote.currency : (currencyCode ?? "")} per ${areaUnit.label})`}
          value={internalRate}
          onChange={setInternalRate}
        />
        <NumberField
          label={`Outside rate (${quote?.currency && quote.currency !== "UNSPECIFIED" ? quote.currency : (currencyCode ?? "")} per ${areaUnit.label})`}
          value={externalRate}
          onChange={setExternalRate}
        />
      </div>

      {!quote ? (
        <p className="text-sm text-muted-foreground">
          Enter the building length and width to measure both faces.
        </p>
      ) : (
        <div className="space-y-3" data-testid="building-surfaces-result">
          <div className="grid gap-3 sm:grid-cols-2">
            {faces.map((face) => {
              const line = quote.lines.find((l) => l.side === face.key);
              return (
                <div
                  key={face.key}
                  className="rounded-xl border border-border p-3"
                  data-testid={`face-${face.key}`}
                >
                  <p className="text-sm font-semibold text-foreground">
                    {face.title}
                  </p>
                  {face.result ? (
                    <>
                      <p className="text-lg font-bold text-foreground">
                        {area(face.result.netAreaM2)}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {face.result.basis}
                      </p>
                      {face.bags !== null && (
                        <p className="mt-1 text-xs text-foreground">
                          {face.bags.toLocaleString()} bag(s) of plaster
                        </p>
                      )}
                      {line && (
                        <p className="mt-1 text-sm text-foreground">
                          {money(line.cost)}{" "}
                          <span className="text-xs text-muted-foreground">
                            ({line.when === "now" ? "now" : "later"})
                          </span>
                        </p>
                      )}
                    </>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      Not measured: enter the internal walls per storey.
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          {quote.lines.length > 0 && (
            <dl className="grid grid-cols-3 gap-2 rounded-xl bg-muted/40 p-3 text-sm">
              <div>
                <dt className="text-xs text-muted-foreground">Now</dt>
                <dd className="font-semibold" data-testid="surfaces-now">
                  {money(quote.nowTotal)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Later</dt>
                <dd className="font-semibold" data-testid="surfaces-later">
                  {money(quote.laterTotal)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Both faces</dt>
                <dd className="font-semibold" data-testid="surfaces-total">
                  {money(quote.combinedTotal)}
                </dd>
              </div>
            </dl>
          )}

          {quote.notes.length > 0 && (
            <ul className="list-disc space-y-1 pl-5 text-xs text-muted-foreground">
              {quote.notes.map((note) => (
                <li key={note}>{note}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
