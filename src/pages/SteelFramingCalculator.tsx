import { useEffect, useMemo, useRef, useState } from "react";
import { FieldHelper } from "@/components/calculators/InputHelper";
import {
  AlertTriangle,
  Download,
  Layers,
  Plus,
  Printer,
  Trash2,
} from "lucide-react";
import AdSlot from "@/components/ui/AdSlot";
import SteelFramingDiagram from "@/components/tools/steel-framing/SteelFramingDiagram";
import { ShareEstimateButton } from "@/components/ShareEstimateButton";
import Container from "@/components/ui/Container";
import ToolShell from "@/components/tools/ToolShell";
import EngineerReviewBadge from "@/components/EngineerReviewBadge";
import CalculatorResetButton from "@/components/calculators/CalculatorResetButton";
import LoadTemplateButton from "@/components/templates/LoadTemplateButton";
import SaveTemplateButton from "@/components/templates/SaveTemplateButton";
import { useTemplateLoader } from "@/lib/useTemplateLoader";
import { useMarket } from "@/lib/international/market-context";
import {
  MM_PER_FOOT,
  MM_PER_INCH,
  PROFILE_LIBRARY,
  calculateSteelFraming,
  defaultSteelFramingInput,
  framingMarketProfile,
  steelFramingCsv,
  type OpeningInput,
  type SteelFramingInput,
  type UnitSystem,
  type WallInput,
} from "@/lib/engineering/steel-framing";

/**
 * Steel framing takeoff: cold-formed steel walls, floor joists and gable
 * rafters as a member schedule with cut lengths, mass, stock bars, screws,
 * anchors and boards. The engine is in mm; this page only converts units.
 */

const inputClass =
  "mt-1 h-10 w-full rounded-lg border border-border/60 bg-background px-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-ring";
const labelClass =
  "text-[11px] font-semibold uppercase tracking-wide text-muted-foreground";
const cardClass = "rounded-2xl border border-border/60 bg-card p-5";
const h2Class =
  "text-lg font-bold text-foreground dark:text-primary-foreground";

type Scale = "long" | "short";

/** Long lengths read in metres or feet; short ones in millimetres or inches. */
function toDisplay(mm: number, units: UnitSystem, scale: Scale): number {
  if (units === "metric") return scale === "long" ? mm / 1000 : mm;
  return scale === "long" ? mm / MM_PER_FOOT : mm / MM_PER_INCH;
}
function fromDisplay(v: number, units: UnitSystem, scale: Scale): number {
  if (units === "metric") return scale === "long" ? v * 1000 : v;
  return scale === "long" ? v * MM_PER_FOOT : v * MM_PER_INCH;
}
function unitLabel(units: UnitSystem, scale: Scale) {
  if (units === "metric") return scale === "long" ? "m" : "mm";
  return scale === "long" ? "ft" : "in";
}
const tidy = (v: number) => String(Math.round(v * 1000) / 1000);

/** A number field that keeps what is typed and reports a value in mm. */
function LengthField({
  label,
  mm,
  units,
  scale,
  onChange,
  id,
}: {
  label: string;
  mm: number;
  units: UnitSystem;
  scale: Scale;
  onChange: (mm: number) => void;
  id: string;
}) {
  const [text, setText] = useState(tidy(toDisplay(mm, units, scale)));
  const focused = useRef(false);
  useEffect(() => {
    if (!focused.current) setText(tidy(toDisplay(mm, units, scale)));
  }, [mm, units, scale]);
  return (
    <label className="block" htmlFor={id}>
      <span className={labelClass}>
        {label} ({unitLabel(units, scale)})
      </span>
      <input
        id={id}
        type="number"
        inputMode="decimal"
        step="any"
        className={inputClass}
        value={text}
        onFocus={() => (focused.current = true)}
        onBlur={() => {
          focused.current = false;
          setText(tidy(toDisplay(mm, units, scale)));
        }}
        onChange={(e) => {
          setText(e.target.value);
          const v = Number(e.target.value);
          onChange(
            e.target.value === "" ? Number.NaN : fromDisplay(v, units, scale),
          );
        }}
      />
    </label>
  );
}

function CountField({
  label,
  value,
  onChange,
  id,
  step = 1,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  id: string;
  step?: number;
}) {
  return (
    <label className="block" htmlFor={id}>
      <span className={labelClass}>{label}</span>
      <input
        id={id}
        type="number"
        min={0}
        step={step}
        className={inputClass}
        value={Number.isFinite(value) ? value : ""}
        onChange={(e) =>
          onChange(e.target.value === "" ? Number.NaN : Number(e.target.value))
        }
      />
    </label>
  );
}

function Stat({
  label,
  value,
  sub,
}: {
  label: string;
  value: string;
  sub?: string;
}) {
  return (
    <div className="rounded-xl border border-border/60 bg-background/60 p-4">
      <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <p className="mt-1 text-xl font-semibold tabular-nums text-foreground dark:text-primary-foreground">
        {value}
      </p>
      {sub ? (
        <p className="mt-0.5 text-xs text-muted-foreground">{sub}</p>
      ) : null}
    </div>
  );
}

const fmt = (v: number, dp = 0) =>
  v.toLocaleString(undefined, {
    minimumFractionDigits: dp,
    maximumFractionDigits: dp,
  });

function looksLikeInput(data: unknown): data is SteelFramingInput {
  return (
    !!data &&
    typeof data === "object" &&
    Array.isArray((data as SteelFramingInput).walls) &&
    typeof (data as SteelFramingInput).studSpacingMm === "number"
  );
}

export default function SteelFramingCalculator() {
  const { marketCode, market } = useMarket();
  const marketProfile = framingMarketProfile(marketCode);
  const [input, setInput] = useState<SteelFramingInput>(() =>
    defaultSteelFramingInput(marketCode),
  );
  const [units, setUnits] = useState<UnitSystem>(marketProfile.units);
  const appliedMarket = useRef(marketCode);

  // A market change resets to that market's sections, centres and units,
  // unless the visitor has already loaded a template of their own.
  useEffect(() => {
    if (appliedMarket.current === marketCode) return;
    appliedMarket.current = marketCode;
    setInput(defaultSteelFramingInput(marketCode));
    setUnits(framingMarketProfile(marketCode).units);
  }, [marketCode]);

  const { templateData } = useTemplateLoader();
  useEffect(() => {
    const data = templateData?.input_data;
    if (looksLikeInput(data))
      setInput({ ...defaultSteelFramingInput(marketCode), ...data });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [templateData]);

  const family = PROFILE_LIBRARY[framingMarketProfile(input.marketCode).family];
  const allStuds = [...family.studs, ...family.joists];
  const currency = market?.currencySymbol ?? "";

  const computed = useMemo(() => {
    try {
      return {
        result: calculateSteelFraming(input),
        error: null as string | null,
      };
    } catch (e) {
      return {
        result: null,
        error: e instanceof Error ? e.message : "Check the inputs.",
      };
    }
  }, [input]);

  const set = <K extends keyof SteelFramingInput>(
    key: K,
    value: SteelFramingInput[K],
  ) => setInput((s) => ({ ...s, [key]: value }));
  const setWall = (i: number, patch: Partial<WallInput>) =>
    setInput((s) => ({
      ...s,
      walls: s.walls.map((w, wi) => (wi === i ? { ...w, ...patch } : w)),
    }));
  const setOpening = (wi: number, oi: number, patch: Partial<OpeningInput>) =>
    setInput((s) => ({
      ...s,
      walls: s.walls.map((w, i) =>
        i === wi
          ? {
              ...w,
              openings: w.openings.map((o, j) =>
                j === oi ? { ...o, ...patch } : o,
              ),
            }
          : w,
      ),
    }));

  const downloadCsv = () => {
    if (!computed.result) return;
    const blob = new Blob([steelFramingCsv(computed.result)], {
      type: "text/csv",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "frelux-steel-framing-takeoff.csv";
    a.rel = "noopener noreferrer";
    a.click();
    URL.revokeObjectURL(url);
  };

  const r = computed.result;
  const lenOut = (m: number) =>
    units === "metric" ? `${fmt(m, 1)} m` : `${fmt(m / 0.3048, 0)} ft`;
  const massOut = (kg: number) =>
    units === "metric" ? `${fmt(kg, 0)} kg` : `${fmt(kg / 0.45359237, 0)} lb`;
  const cutOut = (mm: number) =>
    units === "metric" ? `${fmt(mm)} mm` : `${fmt(mm / MM_PER_INCH, 2)} in`;

  return (
    <ToolShell route="/steel-framing-calculator" methodologyLink={Boolean(r)}>
      <Container className="pb-12">
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <LoadTemplateButton
            calculatorType="steel_framing"
            onLoad={(t) => {
              if (looksLikeInput(t.input_data))
                setInput({
                  ...defaultSteelFramingInput(marketCode),
                  ...t.input_data,
                });
            }}
          />
          <CalculatorResetButton
            onReset={() => setInput(defaultSteelFramingInput(marketCode))}
          />
          <SaveTemplateButton
            calculatorType="steel_framing"
            inputData={input as unknown as Record<string, unknown>}
            defaultName={`Steel frame, ${input.walls.length} walls`}
          />
          <div className="ml-auto flex items-center gap-2">
            <div
              role="group"
              aria-label="Units"
              className="inline-flex rounded-lg border border-border/60 p-0.5"
            >
              {(["metric", "imperial"] as UnitSystem[]).map((u) => (
                <button
                  key={u}
                  type="button"
                  aria-pressed={units === u}
                  onClick={() => setUnits(u)}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold ${units === u ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
                >
                  {u === "metric" ? "Metric" : "Imperial"}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,440px)_minmax(0,1fr)]">
          <div className="space-y-6">
            <section aria-labelledby="sf-system" className={cardClass}>
              <h2 id="sf-system" className={h2Class}>
                Framing system
              </h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Sections for {marketProfile.marketCode}:{" "}
                {marketProfile.family === "north_america"
                  ? "SSMA designations"
                  : "generic nominal sizes, check the manufacturer's table"}
                .
              </p>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <label className="block" htmlFor="sf-stud">
                  <span className={labelClass}>Stud section</span>
                  <select
                    id="sf-stud"
                    className={inputClass}
                    value={input.studProfileId}
                    onChange={(e) => set("studProfileId", e.target.value)}
                  >
                    {family.studs.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                  <FieldHelper guidance="steel-stud-section" />
                </label>
                <label className="block" htmlFor="sf-track">
                  <span className={labelClass}>Track section</span>
                  <select
                    id="sf-track"
                    className={inputClass}
                    value={input.trackProfileId}
                    onChange={(e) => set("trackProfileId", e.target.value)}
                  >
                    {family.tracks.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block" htmlFor="sf-header">
                  <span className={labelClass}>Header section</span>
                  <select
                    id="sf-header"
                    className={inputClass}
                    value={input.headerProfileId}
                    onChange={(e) => set("headerProfileId", e.target.value)}
                  >
                    {allStuds.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block" htmlFor="sf-header-type">
                  <span className={labelClass}>Header build-up</span>
                  <select
                    id="sf-header-type"
                    className={inputClass}
                    value={input.headerType}
                    onChange={(e) =>
                      set(
                        "headerType",
                        e.target.value as SteelFramingInput["headerType"],
                      )
                    }
                  >
                    <option value="box">Box (2 C + 2 track)</option>
                    <option value="back_to_back">Back-to-back (2 C)</option>
                  </select>
                </label>
                <label className="block" htmlFor="sf-spacing">
                  <span className={labelClass}>Stud centres</span>
                  <select
                    id="sf-spacing"
                    className={inputClass}
                    value={input.studSpacingMm}
                    onChange={(e) =>
                      set("studSpacingMm", Number(e.target.value))
                    }
                  >
                    {Array.from(
                      new Set([
                        ...marketProfile.spacingOptionsMm,
                        input.studSpacingMm,
                      ]),
                    )
                      .sort((a, b) => a - b)
                      .map((v) => (
                        <option key={v} value={v}>
                          {units === "metric"
                            ? `${v} mm`
                            : `${tidy(v / MM_PER_INCH)} in`}
                        </option>
                      ))}
                  </select>
                  <FieldHelper guidance="steel-stud-spacing" />
                </label>
                <label className="block" htmlFor="sf-bridging">
                  <span className={labelClass}>Bridging</span>
                  <select
                    id="sf-bridging"
                    className={inputClass}
                    value={input.bridgingMethod}
                    onChange={(e) =>
                      set(
                        "bridgingMethod",
                        e.target.value as SteelFramingInput["bridgingMethod"],
                      )
                    }
                  >
                    <option value="strap_and_blocking">
                      Flat strap + blocking
                    </option>
                    <option value="channel_and_clips">Channel + clips</option>
                  </select>
                </label>
                <div>
                  <LengthField
                    id="sf-bridging-int"
                    label="Bridging rows every"
                    mm={input.bridgingIntervalMm}
                    units={units}
                    scale="short"
                    onChange={(v) => set("bridgingIntervalMm", v)}
                  />
                  <FieldHelper guidance="steel-bridging-interval" />
                </div>
                <LengthField
                  id="sf-ext"
                  label="Head/sill track past jamb"
                  mm={input.openingTrackExtensionMm}
                  units={units}
                  scale="short"
                  onChange={(v) => set("openingTrackExtensionMm", v)}
                />
                <CountField
                  id="sf-corners"
                  label="External corners"
                  value={input.corners}
                  onChange={(v) => set("corners", v)}
                />
                <CountField
                  id="sf-corner-studs"
                  label="Extra studs per corner"
                  value={input.extraStudsPerCorner}
                  onChange={(v) => set("extraStudsPerCorner", v)}
                />
                <CountField
                  id="sf-junctions"
                  label="Wall junctions"
                  value={input.junctions}
                  onChange={(v) => set("junctions", v)}
                />
                <CountField
                  id="sf-junction-studs"
                  label="Extra studs per junction"
                  value={input.extraStudsPerJunction}
                  onChange={(v) => set("extraStudsPerJunction", v)}
                />
              </div>
            </section>

            <section aria-labelledby="sf-walls" className={cardClass}>
              <div className="flex items-center justify-between">
                <h2 id="sf-walls" className={h2Class}>
                  Wall runs
                </h2>
                {/* The first run drawn to scale, so the stud and opening rules
                    can be checked against a picture of the wall they describe. */}
                {/* Hidden while the first run's length or height is blank or
                    not positive: drawing it then gave an SVG of NaN sizes. */}
                {input.walls[0] &&
                  input.walls[0].lengthMm > 0 &&
                  input.walls[0].heightMm > 0 && (
                    <SteelFramingDiagram
                      className="mt-3"
                      wall={input.walls[0]}
                      studSpacingMm={input.studSpacingMm}
                      headerType={input.headerType}
                      units={units}
                    />
                  )}
                <button
                  type="button"
                  className="inline-flex items-center gap-1 rounded-lg border border-border/60 px-2.5 py-1.5 text-xs font-semibold hover:bg-muted"
                  onClick={() =>
                    set("walls", [
                      ...input.walls,
                      {
                        name: `Wall ${input.walls.length + 1}`,
                        lengthMm: 3000,
                        heightMm: input.walls[0]?.heightMm ?? 2700,
                        role: "partition",
                        quantity: 1,
                        openings: [],
                      },
                    ])
                  }
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Add wall
                </button>
              </div>
              <div className="mt-4 space-y-4">
                {input.walls.map((w, wi) => (
                  <fieldset
                    key={wi}
                    className="rounded-xl border border-border/60 p-3"
                  >
                    <legend className="sr-only">{w.name}</legend>
                    <div className="flex items-center gap-2">
                      <input
                        aria-label={`Wall ${wi + 1} name`}
                        className={`${inputClass} mt-0 font-semibold`}
                        value={w.name}
                        onChange={(e) => setWall(wi, { name: e.target.value })}
                      />
                      <button
                        type="button"
                        aria-label={`Remove ${w.name}`}
                        className="rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-destructive"
                        onClick={() =>
                          set(
                            "walls",
                            input.walls.filter((_, i) => i !== wi),
                          )
                        }
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                    <div className="mt-3 grid grid-cols-2 gap-3">
                      <LengthField
                        id={`sf-w${wi}-l`}
                        label="Length"
                        mm={w.lengthMm}
                        units={units}
                        scale="long"
                        onChange={(v) => setWall(wi, { lengthMm: v })}
                      />
                      <LengthField
                        id={`sf-w${wi}-h`}
                        label="Frame height"
                        mm={w.heightMm}
                        units={units}
                        scale="long"
                        onChange={(v) => setWall(wi, { heightMm: v })}
                      />
                      <label className="block" htmlFor={`sf-w${wi}-role`}>
                        <span className={labelClass}>Wall type</span>
                        <select
                          id={`sf-w${wi}-role`}
                          className={inputClass}
                          value={w.role}
                          onChange={(e) =>
                            setWall(wi, {
                              role: e.target.value as WallInput["role"],
                            })
                          }
                        >
                          <option value="loadbearing">Load-bearing</option>
                          <option value="partition">
                            Non-load-bearing partition
                          </option>
                        </select>
                      </label>
                      <CountField
                        id={`sf-w${wi}-q`}
                        label="Identical walls"
                        value={w.quantity}
                        onChange={(v) => setWall(wi, { quantity: v })}
                      />
                    </div>
                    <div className="mt-3 space-y-2">
                      {w.openings.map((o, oi) => (
                        <div key={oi} className="rounded-lg bg-muted/40 p-2">
                          <div className="flex items-center justify-between">
                            <p className="text-xs font-semibold text-muted-foreground">
                              {o.sillMm === 0 ? "Door" : "Window"} {oi + 1}
                            </p>
                            <button
                              type="button"
                              aria-label={`Remove opening ${oi + 1} from ${w.name}`}
                              className="rounded p-1 text-muted-foreground hover:text-destructive"
                              onClick={() =>
                                setWall(wi, {
                                  openings: w.openings.filter(
                                    (_, j) => j !== oi,
                                  ),
                                })
                              }
                            >
                              <Trash2
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                            </button>
                          </div>
                          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                            <LengthField
                              id={`sf-w${wi}-o${oi}-w`}
                              label="Width"
                              mm={o.widthMm}
                              units={units}
                              scale="short"
                              onChange={(v) =>
                                setOpening(wi, oi, { widthMm: v })
                              }
                            />
                            <LengthField
                              id={`sf-w${wi}-o${oi}-h`}
                              label="Height"
                              mm={o.heightMm}
                              units={units}
                              scale="short"
                              onChange={(v) =>
                                setOpening(wi, oi, { heightMm: v })
                              }
                            />
                            <LengthField
                              id={`sf-w${wi}-o${oi}-s`}
                              label="Sill"
                              mm={o.sillMm}
                              units={units}
                              scale="short"
                              onChange={(v) =>
                                setOpening(wi, oi, { sillMm: v })
                              }
                            />
                            <CountField
                              id={`sf-w${wi}-o${oi}-n`}
                              label="Count"
                              value={o.count}
                              onChange={(v) => setOpening(wi, oi, { count: v })}
                            />
                          </div>
                        </div>
                      ))}
                      <button
                        type="button"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                        onClick={() =>
                          setWall(wi, {
                            openings: [
                              ...w.openings,
                              {
                                widthMm:
                                  units === "metric" ? 900 : 36 * MM_PER_INCH,
                                heightMm:
                                  units === "metric" ? 2100 : 82 * MM_PER_INCH,
                                sillMm: 0,
                                count: 1,
                              },
                            ],
                          })
                        }
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Add
                        opening
                      </button>
                    </div>
                  </fieldset>
                ))}
              </div>
            </section>

            <section aria-labelledby="sf-floor" className={cardClass}>
              <label className="flex items-center justify-between gap-3">
                <h2 id="sf-floor" className={h2Class}>
                  Floor joists
                </h2>
                <input
                  type="checkbox"
                  aria-label="Include floor joists"
                  className="h-5 w-5 accent-primary"
                  checked={input.floor.enabled}
                  onChange={(e) =>
                    set("floor", { ...input.floor, enabled: e.target.checked })
                  }
                />
              </label>
              {input.floor.enabled && (
                <div className="mt-4 grid grid-cols-2 gap-3">
                  <LengthField
                    id="sf-fl-len"
                    label="Joist length"
                    mm={input.floor.joistLengthMm}
                    units={units}
                    scale="long"
                    onChange={(v) =>
                      set("floor", { ...input.floor, joistLengthMm: v })
                    }
                  />
                  <LengthField
                    id="sf-fl-w"
                    label="Floor width"
                    mm={input.floor.floorWidthMm}
                    units={units}
                    scale="long"
                    onChange={(v) =>
                      set("floor", { ...input.floor, floorWidthMm: v })
                    }
                  />
                  <LengthField
                    id="sf-fl-s"
                    label="Joist centres"
                    mm={input.floor.spacingMm}
                    units={units}
                    scale="short"
                    onChange={(v) =>
                      set("floor", { ...input.floor, spacingMm: v })
                    }
                  />
                  <LengthField
                    id="sf-fl-b"
                    label="Blocking every"
                    mm={input.floor.blockingIntervalMm}
                    units={units}
                    scale="long"
                    onChange={(v) =>
                      set("floor", { ...input.floor, blockingIntervalMm: v })
                    }
                  />
                  <label className="col-span-2 block" htmlFor="sf-fl-joist">
                    <span className={labelClass}>Joist section</span>
                    <select
                      id="sf-fl-joist"
                      className={inputClass}
                      value={input.floor.joistProfileId}
                      onChange={(e) =>
                        set("floor", {
                          ...input.floor,
                          joistProfileId: e.target.value,
                        })
                      }
                    >
                      {family.joists.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="col-span-2 block" htmlFor="sf-fl-rim">
                    <span className={labelClass}>Rim track</span>
                    <select
                      id="sf-fl-rim"
                      className={inputClass}
                      value={input.floor.rimProfileId}
                      onChange={(e) =>
                        set("floor", {
                          ...input.floor,
                          rimProfileId: e.target.value,
                        })
                      }
                    >
                      {family.tracks.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      className="accent-primary"
                      checked={input.floor.webStiffeners}
                      onChange={(e) =>
                        set("floor", {
                          ...input.floor,
                          webStiffeners: e.target.checked,
                        })
                      }
                    />{" "}
                    Web stiffeners
                  </label>
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      className="accent-primary"
                      checked={input.floor.subfloor}
                      onChange={(e) =>
                        set("floor", {
                          ...input.floor,
                          subfloor: e.target.checked,
                        })
                      }
                    />{" "}
                    Subfloor sheets
                  </label>
                </div>
              )}
            </section>

            <section aria-labelledby="sf-roof" className={cardClass}>
              <label className="flex items-center justify-between gap-3">
                <h2 id="sf-roof" className={h2Class}>
                  Gable roof rafters
                </h2>
                <input
                  type="checkbox"
                  aria-label="Include roof rafters"
                  className="h-5 w-5 accent-primary"
                  checked={input.roof.enabled}
                  onChange={(e) =>
                    set("roof", { ...input.roof, enabled: e.target.checked })
                  }
                />
              </label>
              {input.roof.enabled && (
                <div className="mt-4 grid grid-cols-2 gap-3">
                  <LengthField
                    id="sf-rf-span"
                    label="Span"
                    mm={input.roof.spanMm}
                    units={units}
                    scale="long"
                    onChange={(v) => set("roof", { ...input.roof, spanMm: v })}
                  />
                  <LengthField
                    id="sf-rf-len"
                    label="Building length"
                    mm={input.roof.lengthMm}
                    units={units}
                    scale="long"
                    onChange={(v) =>
                      set("roof", { ...input.roof, lengthMm: v })
                    }
                  />
                  <CountField
                    id="sf-rf-pitch"
                    label="Pitch (degrees)"
                    step={0.5}
                    value={input.roof.pitchDeg}
                    onChange={(v) =>
                      set("roof", { ...input.roof, pitchDeg: v })
                    }
                  />
                  <LengthField
                    id="sf-rf-oh"
                    label="Overhang"
                    mm={input.roof.overhangMm}
                    units={units}
                    scale="short"
                    onChange={(v) =>
                      set("roof", { ...input.roof, overhangMm: v })
                    }
                  />
                  <LengthField
                    id="sf-rf-s"
                    label="Rafter centres"
                    mm={input.roof.spacingMm}
                    units={units}
                    scale="short"
                    onChange={(v) =>
                      set("roof", { ...input.roof, spacingMm: v })
                    }
                  />
                  <label className="block" htmlFor="sf-rf-prof">
                    <span className={labelClass}>Rafter section</span>
                    <select
                      id="sf-rf-prof"
                      className={inputClass}
                      value={input.roof.rafterProfileId}
                      onChange={(e) =>
                        set("roof", {
                          ...input.roof,
                          rafterProfileId: e.target.value,
                        })
                      }
                    >
                      {family.joists.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="col-span-2 flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      className="accent-primary"
                      checked={input.roof.ceilingJoists}
                      onChange={(e) =>
                        set("roof", {
                          ...input.roof,
                          ceilingJoists: e.target.checked,
                        })
                      }
                    />{" "}
                    Ceiling joists as rafter ties
                  </label>
                </div>
              )}
            </section>

            <section aria-labelledby="sf-supply" className={cardClass}>
              <h2 id="sf-supply" className={h2Class}>
                Boards, fixings and supply
              </h2>
              <div className="mt-4 grid grid-cols-2 gap-3">
                <label className="block" htmlFor="sf-faces">
                  <span className={labelClass}>Wall boards</span>
                  <select
                    id="sf-faces"
                    className={inputClass}
                    value={input.sheathingFaces}
                    onChange={(e) =>
                      set("sheathingFaces", Number(e.target.value) as 0 | 1 | 2)
                    }
                  >
                    <option value={0}>None</option>
                    <option value={1}>One face</option>
                    <option value={2}>Both faces</option>
                  </select>
                </label>
                <CountField
                  id="sf-board-waste"
                  label="Board offcuts (%)"
                  value={input.boardWastePct}
                  onChange={(v) => set("boardWastePct", v)}
                />
                <LengthField
                  id="sf-bw"
                  label="Board width"
                  mm={input.boardWidthMm}
                  units={units}
                  scale="short"
                  onChange={(v) => set("boardWidthMm", v)}
                />
                <LengthField
                  id="sf-bh"
                  label="Board height"
                  mm={input.boardHeightMm}
                  units={units}
                  scale="short"
                  onChange={(v) => set("boardHeightMm", v)}
                />
                <LengthField
                  id="sf-edge"
                  label="Board screws, edges"
                  mm={input.fastening.boardEdgeSpacingMm}
                  units={units}
                  scale="short"
                  onChange={(v) =>
                    set("fastening", {
                      ...input.fastening,
                      boardEdgeSpacingMm: v,
                    })
                  }
                />
                <LengthField
                  id="sf-field"
                  label="Board screws, field"
                  mm={input.fastening.boardFieldSpacingMm}
                  units={units}
                  scale="short"
                  onChange={(v) =>
                    set("fastening", {
                      ...input.fastening,
                      boardFieldSpacingMm: v,
                    })
                  }
                />
                <CountField
                  id="sf-spe"
                  label="Screws per stud end"
                  value={input.fastening.screwsPerMemberEnd}
                  onChange={(v) =>
                    set("fastening", {
                      ...input.fastening,
                      screwsPerMemberEnd: v,
                    })
                  }
                />
                <LengthField
                  id="sf-anch"
                  label="Anchor centres"
                  mm={input.fastening.anchorSpacingMm}
                  units={units}
                  scale="short"
                  onChange={(v) =>
                    set("fastening", { ...input.fastening, anchorSpacingMm: v })
                  }
                />
                <label className="block" htmlFor="sf-supply-mode">
                  <span className={labelClass}>Steel supply</span>
                  <select
                    id="sf-supply-mode"
                    className={inputClass}
                    value={input.supply}
                    onChange={(e) =>
                      set(
                        "supply",
                        e.target.value as SteelFramingInput["supply"],
                      )
                    }
                  >
                    <option value="cut_to_length">Roll-formed to length</option>
                    <option value="stock">Stock lengths</option>
                  </select>
                </label>
                {input.supply === "stock" ? (
                  <label className="block" htmlFor="sf-stock">
                    <span className={labelClass}>Stock length</span>
                    <select
                      id="sf-stock"
                      className={inputClass}
                      value={input.stockLengthMm}
                      onChange={(e) =>
                        set("stockLengthMm", Number(e.target.value))
                      }
                    >
                      {marketProfile.stockLengthsMm.map((v) => (
                        <option key={v} value={v}>
                          {units === "metric"
                            ? `${fmt(v)} mm`
                            : `${tidy(v / MM_PER_FOOT)} ft`}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : (
                  <div />
                )}
                <CountField
                  id="sf-allow"
                  label="Steel site allowance (%)"
                  value={input.steelAllowancePct}
                  onChange={(v) => set("steelAllowancePct", v)}
                />
              </div>
              <h3 className="mt-5 text-sm font-semibold text-foreground dark:text-primary-foreground">
                Your rates (optional)
              </h3>
              <p className="text-xs text-muted-foreground">
                Nothing is priced unless you enter a rate
                {currency ? ` in ${currency}` : ""}.
              </p>
              <div className="mt-2 grid grid-cols-2 gap-3">
                <CountField
                  id="sf-r-steel"
                  label="Steel per tonne"
                  step={0.01}
                  value={input.rates?.steelPerTonne ?? Number.NaN}
                  onChange={(v) =>
                    set("rates", { ...input.rates, steelPerTonne: v })
                  }
                />
                <CountField
                  id="sf-r-screw"
                  label="Screws per 1,000"
                  step={0.01}
                  value={input.rates?.screwsPerThousand ?? Number.NaN}
                  onChange={(v) =>
                    set("rates", { ...input.rates, screwsPerThousand: v })
                  }
                />
                <CountField
                  id="sf-r-anchor"
                  label="Anchor each"
                  step={0.01}
                  value={input.rates?.anchorEach ?? Number.NaN}
                  onChange={(v) =>
                    set("rates", { ...input.rates, anchorEach: v })
                  }
                />
                <CountField
                  id="sf-r-board"
                  label="Board each"
                  step={0.01}
                  value={input.rates?.boardEach ?? Number.NaN}
                  onChange={(v) =>
                    set("rates", { ...input.rates, boardEach: v })
                  }
                />
              </div>
            </section>
          </div>

          <div className="space-y-6">
            {computed.error && (
              <p
                role="alert"
                className="rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive"
              >
                {computed.error}
              </p>
            )}

            {r && (
              <>
                <section aria-labelledby="sf-summary" className={cardClass}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 id="sf-summary" className={h2Class}>
                        Steel framing takeoff
                      </h2>
                      <p className="text-xs text-muted-foreground">
                        Quantity takeoff only. Sections and spans need an
                        engineer or the manufacturer's tables.
                      </p>
                    </div>
                    <EngineerReviewBadge discipline="structural" />
                  </div>
                  <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                    <Stat
                      label="Steel mass"
                      value={massOut(r.totals.steelMassWithAllowanceKg)}
                      sub={
                        units === "metric"
                          ? `${fmt(r.totals.steelMassLb)} lb`
                          : `${fmt(r.totals.steelMassWithAllowanceKg)} kg`
                      }
                    />
                    <Stat
                      label="Steel length"
                      value={lenOut(r.totals.steelLengthM)}
                      sub={`${fmt(r.members.reduce((a, m) => a + m.pieces, 0))} pieces`}
                    />
                    <Stat
                      label="Wall run"
                      value={lenOut(r.totals.wallLengthM)}
                      sub={`${fmt(r.totals.netWallAreaM2, 1)} m² net face`}
                    />
                    <Stat
                      label="Screws"
                      value={fmt(r.totals.framingScrews + r.totals.boardScrews)}
                      sub={`${fmt(r.totals.framingScrews)} framing, ${fmt(r.totals.boardScrews)} board`}
                    />
                    <Stat
                      label="Anchors"
                      value={fmt(r.totals.anchors)}
                      sub={
                        r.totals.bridgingClips
                          ? `${fmt(r.totals.bridgingClips)} bridging clips`
                          : "Bottom track"
                      }
                    />
                    <Stat
                      label="Boards"
                      value={fmt(r.totals.boards + r.totals.subfloorSheets)}
                      sub={
                        r.totals.subfloorSheets
                          ? `${fmt(r.totals.boards)} wall, ${fmt(r.totals.subfloorSheets)} floor`
                          : `${fmt(r.totals.boardAreaM2, 1)} m² covered`
                      }
                    />
                  </div>
                  {r.cost.total !== null && (
                    <p className="mt-4 rounded-xl bg-primary/5 p-3 text-sm">
                      <span className="font-semibold">
                        Priced at your rates: {currency}
                        {fmt(r.cost.total, 2)}
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        {[
                          r.cost.steel !== null &&
                            `steel ${currency}${fmt(r.cost.steel, 2)}`,
                          r.cost.screws !== null &&
                            `screws ${currency}${fmt(r.cost.screws, 2)}`,
                          r.cost.anchors !== null &&
                            `anchors ${currency}${fmt(r.cost.anchors, 2)}`,
                          r.cost.boards !== null &&
                            `boards ${currency}${fmt(r.cost.boards, 2)}`,
                        ]
                          .filter(Boolean)
                          .join(", ")}
                        . Lines without a rate are not priced.
                      </span>
                    </p>
                  )}
                  <div className="mt-4 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={downloadCsv}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-border/60 px-3 py-2 text-xs font-semibold hover:bg-muted"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />{" "}
                      Download CSV
                    </button>
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-border/60 px-3 py-2 text-xs font-semibold hover:bg-muted"
                    >
                      <Printer className="h-3.5 w-3.5" aria-hidden="true" />{" "}
                      Print
                    </button>
                  </div>
                </section>

                {r.warnings.length > 0 && (
                  <section
                    aria-label="Checks"
                    className="rounded-2xl border border-amber-500/30 bg-amber-50/60 p-4 dark:bg-amber-950/20"
                  >
                    <ul className="space-y-1.5 text-sm text-amber-950 dark:text-amber-100">
                      {r.warnings.map((w, i) => (
                        <li key={i} className="flex gap-2">
                          <AlertTriangle
                            className="mt-0.5 h-4 w-4 shrink-0 text-amber-600"
                            aria-hidden="true"
                          />
                          <span>{w}</span>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}

                <section aria-labelledby="sf-profiles" className={cardClass}>
                  {/* The takeoff as a document: the shared export control
                      every calculator carries, so a schedule can be sent to a
                      framer or an engineer rather than read off a screen. */}
                  <div className="mt-4">
                    <ShareEstimateButton
                      showPdf
                      estimate={{
                        kind: "Steel Framing Takeoff",
                        title: r.market.marketCode,
                        summaryLines: [
                          {
                            label: "Sections",
                            value: `${input.studProfileId} studs at ${fmt(toDisplay(input.studSpacingMm, units, "short"), 0)} ${unitLabel(units, "short")} centres`,
                          },
                          {
                            label: "Wall length",
                            value: `${fmt(toDisplay(r.totals.wallLengthM * 1000, units, "long"), 2)} ${unitLabel(units, "long")}`,
                          },
                          {
                            label: "Steel mass",
                            value: `${fmt(r.totals.steelMassWithAllowanceKg, 1)} kg (${fmt(r.totals.steelMassLb, 0)} lb) with allowance`,
                          },
                          {
                            label: "Boards",
                            value: `${fmt(r.totals.boards, 0)} at ${fmt(r.totals.boardAreaM2, 2)} m²`,
                          },
                          {
                            label: "Screws and anchors",
                            value: `${fmt(r.totals.framingScrews + r.totals.boardScrews, 0)} screws, ${fmt(r.totals.anchors, 0)} anchors`,
                          },
                        ],
                        lineItems: r.byProfile.map((p) => ({
                          description: p.profile.label,
                          quantity: `${fmt(p.pieces, 0)} pcs, ${fmt(p.totalLengthM, 2)} m`,
                          amount:
                            r.cost.total === null
                              ? null
                              : `${currency}${fmt((p.massKg * (input.rates?.steelPerTonne ?? 0)) / 1000, 2)}`,
                        })),
                        totals: [
                          {
                            label: "Steel",
                            value: `${fmt(r.totals.steelMassKg, 1)} kg (${fmt(r.totals.steelMassLb, 0)} lb)`,
                          },
                          {
                            label: "Steel with allowance",
                            value: `${fmt(r.totals.steelMassWithAllowanceKg, 1)} kg`,
                          },
                          ...(r.cost.total === null
                            ? []
                            : [
                                {
                                  label: "Priced at your rates",
                                  value: `${currency}${fmt(r.cost.total, 2)}`,
                                  emphasized: true,
                                },
                              ]),
                        ],
                        notes: r.warnings,
                        link: "/steel-framing-calculator",
                      }}
                    />
                  </div>

                  <h2 id="sf-profiles" className={h2Class}>
                    By section
                  </h2>
                  <div className="mt-3 overflow-x-auto">
                    <table className="w-full min-w-[560px] text-sm">
                      <thead>
                        <tr className="border-b border-border/60 text-left text-[11px] uppercase tracking-wide text-muted-foreground">
                          <th scope="col" className="py-2 pr-3">
                            Section
                          </th>
                          <th scope="col" className="py-2 pr-3 text-right">
                            Pieces
                          </th>
                          <th scope="col" className="py-2 pr-3 text-right">
                            Length
                          </th>
                          <th scope="col" className="py-2 pr-3 text-right">
                            Mass
                          </th>
                          <th scope="col" className="py-2 text-right">
                            {input.supply === "stock" ? "Stock bars" : "Supply"}
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {r.byProfile.map((p) => (
                          <tr
                            key={p.profile.id}
                            className="border-b border-border/40"
                          >
                            <td className="py-2 pr-3">
                              <span className="font-medium">
                                {p.profile.label}
                              </span>
                              <span className="block text-xs text-muted-foreground">
                                {p.profile.coating}, {fmt(p.kgPerM, 3)} kg/m
                              </span>
                            </td>
                            <td className="py-2 pr-3 text-right tabular-nums">
                              {fmt(p.pieces)}
                            </td>
                            <td className="py-2 pr-3 text-right tabular-nums">
                              {lenOut(p.totalLengthM)}
                            </td>
                            <td className="py-2 pr-3 text-right tabular-nums">
                              {massOut(p.massKg)}
                            </td>
                            <td className="py-2 text-right tabular-nums">
                              {p.stockBars !== null
                                ? `${fmt(p.stockBars)} (${fmt(p.offcutPct ?? 0, 1)}% offcut)`
                                : "To length"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>

                <section aria-labelledby="sf-members" className={cardClass}>
                  <h2
                    id="sf-members"
                    className={`${h2Class} flex items-center gap-2`}
                  >
                    <Layers
                      className="h-4 w-4 text-primary"
                      aria-hidden="true"
                    />{" "}
                    Member schedule
                  </h2>
                  <div className="mt-3 overflow-x-auto">
                    <table className="w-full min-w-[620px] text-sm">
                      <thead>
                        <tr className="border-b border-border/60 text-left text-[11px] uppercase tracking-wide text-muted-foreground">
                          <th scope="col" className="py-2 pr-3">
                            Member
                          </th>
                          <th scope="col" className="py-2 pr-3 text-right">
                            Pieces
                          </th>
                          <th scope="col" className="py-2 pr-3 text-right">
                            Cut length
                          </th>
                          <th scope="col" className="py-2">
                            How it was counted
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {r.members.map((m, i) => (
                          <tr
                            key={i}
                            className="border-b border-border/40 align-top"
                          >
                            <td className="py-2 pr-3">
                              <span className="font-medium">{m.label}</span>
                              <span className="block text-xs text-muted-foreground">
                                {m.profileId}
                              </span>
                            </td>
                            <td className="py-2 pr-3 text-right tabular-nums">
                              {fmt(m.pieces)}
                            </td>
                            <td className="py-2 pr-3 text-right tabular-nums">
                              {cutOut(m.cutLengthMm)}
                            </td>
                            <td className="py-2 text-xs text-muted-foreground">
                              {m.source}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>

                <section aria-labelledby="sf-basis" className={cardClass}>
                  <h2 id="sf-basis" className={h2Class}>
                    Basis and references
                  </h2>
                  <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-muted-foreground">
                    {r.assumptions.map((a, i) => (
                      <li key={i}>{a}</li>
                    ))}
                  </ul>
                  <h3 className="mt-4 text-sm font-semibold text-foreground dark:text-primary-foreground">
                    Reference documents for {r.market.marketCode}
                  </h3>
                  {r.market.references.length > 0 ? (
                    <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                      {r.market.references.map((ref) => (
                        <li key={ref}>{ref}</li>
                      ))}
                    </ul>
                  ) : null}
                  <p className="mt-2 text-xs text-muted-foreground">
                    {r.market.note}
                  </p>
                </section>
              </>
            )}
            <AdSlot slotKey="calculator_native" className="mt-2" />
          </div>
        </div>
      </Container>
    </ToolShell>
  );
}
