import { useMemo, useState } from "react";
import AdSlot from "@/components/ui/AdSlot";
import Container from "@/components/ui/Container";
import PageHeader from "@/components/ui/PageHeader";
import { EstimateDisclaimer } from "@/components/calculators";
import { useBreadcrumbJsonLd, useSeo } from "@/lib/seo";
import {
  CARBON_STEEL_DENSITY,
  convertLength,
  convertMass,
  steelWeight,
  type SteelShape,
} from "@/lib/engineering/steel-weight";

/**
 * Steel weight: what a plate, bar, angle or pipe weighs, so it can be priced,
 * lifted and shipped. The expression is printed beside every figure.
 */

const SHAPES: { id: SteelShape; label: string }[] = [
  { id: "plate", label: "Plate or sheet" },
  { id: "flat_bar", label: "Flat bar" },
  { id: "round_bar", label: "Round bar" },
  { id: "square_bar", label: "Square bar" },
  { id: "angle", label: "Equal angle" },
  { id: "pipe", label: "Pipe or tube" },
];

const inputClass =
  "mt-1 h-11 w-full rounded-lg border border-border/60 bg-background px-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-ring";
const labelClass =
  "text-xs font-semibold uppercase tracking-wide text-muted-foreground";

function Stat({
  label,
  value,
  unit,
}: {
  label: string;
  value: string;
  unit: string;
}) {
  return (
    <div className="rounded-xl border border-border/60 bg-card p-4">
      <p className="text-xs uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <p className="mt-1 text-lg font-semibold text-foreground dark:text-primary-foreground">
        <span>{value}</span>{" "}
        <span className="text-sm font-normal text-muted-foreground">
          {unit}
        </span>
      </p>
    </div>
  );
}

export default function SteelWeight() {
  const [shape, setShape] = useState<SteelShape>("plate");
  const [length, setLength] = useState("1000");
  const [width, setWidth] = useState("1000");
  const [thickness, setThickness] = useState("10");
  const [diameter, setDiameter] = useState("100");
  const [density, setDensity] = useState(String(CARBON_STEEL_DENSITY));
  const [lengthValue, setLengthValue] = useState("1000");
  const [lengthFrom, setLengthFrom] = useState<"mm" | "inch" | "foot">("mm");
  const [lengthTo, setLengthTo] = useState<"mm" | "inch" | "foot">("inch");
  const [massValue, setMassValue] = useState("78.5");
  const [massFrom, setMassFrom] = useState<"kg" | "lb">("kg");
  const [massTo, setMassTo] = useState<"kg" | "lb">("lb");

  useSeo({
    title: "Steel Weight Calculator: Plate, Bar, Angle and Pipe",
    description:
      "Work out the weight of a steel plate, flat bar, round bar, square bar, equal angle or pipe from its dimensions, at 7,850 kg/m3 for carbon steel, with mass per metre and exact unit conversions.",
  });
  useBreadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: "Construction Tools", path: "/construction-tools" },
    { name: "Steel Weight", path: "/steel-weight" },
  ]);

  const needsWidth =
    shape === "plate" ||
    shape === "flat_bar" ||
    shape === "square_bar" ||
    shape === "angle";
  const needsThickness =
    shape === "plate" ||
    shape === "flat_bar" ||
    shape === "angle" ||
    shape === "pipe";
  const needsDiameter = shape === "round_bar" || shape === "pipe";

  const computed = useMemo(() => {
    try {
      const result = steelWeight({
        shape,
        length_mm: Number(length),
        width_mm: needsWidth ? Number(width) : undefined,
        thickness_mm: needsThickness ? Number(thickness) : undefined,
        diameter_mm: needsDiameter ? Number(diameter) : undefined,
        density_kg_m3: Number(density),
      });
      return { result, error: null as string | null };
    } catch (error) {
      return {
        result: null,
        error:
          error instanceof Error ? error.message : "Enter valid dimensions.",
      };
    }
  }, [
    shape,
    length,
    width,
    thickness,
    diameter,
    density,
    needsWidth,
    needsThickness,
    needsDiameter,
  ]);

  const convertedLength = useMemo(() => {
    try {
      return convertLength(Number(lengthValue), lengthFrom, lengthTo).toFixed(
        3,
      );
    } catch {
      return "Enter a number";
    }
  }, [lengthValue, lengthFrom, lengthTo]);

  const convertedMass = useMemo(() => {
    try {
      return convertMass(Number(massValue), massFrom, massTo).toFixed(3);
    } catch {
      return "Enter a number";
    }
  }, [massValue, massFrom, massTo]);

  return (
    <>
      <PageHeader
        title="Steel weight"
        subtitle="Weight of a plate, bar, angle or pipe from its measured dimensions, at 7,850 kg/m3 for carbon steel. Mass per metre is given so a schedule can be priced without re-entering every cut length."
        breadcrumbs={[
          { label: "Home", path: "/" },
          { label: "Construction Tools", path: "/construction-tools" },
          { label: "Steel Weight" },
        ]}
      />

      <Container className="pb-12">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
          <section
            aria-labelledby="inputs"
            className="rounded-2xl border border-border/60 bg-card p-5"
          >
            <h2
              id="inputs"
              className="text-lg font-bold text-foreground dark:text-primary-foreground"
            >
              Piece dimensions
            </h2>
            <div className="mt-4 space-y-4">
              <label className="block">
                <span className={labelClass}>Shape</span>
                <select
                  className={inputClass}
                  value={shape}
                  onChange={(event) =>
                    setShape(event.target.value as SteelShape)
                  }
                >
                  {SHAPES.map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>

              {needsWidth && (
                <label className="block">
                  <span className={labelClass}>
                    {shape === "square_bar"
                      ? "Side (mm)"
                      : shape === "angle"
                        ? "Leg (mm)"
                        : "Width (mm)"}
                  </span>
                  <input
                    type="number"
                    className={inputClass}
                    value={width}
                    onChange={(e) => setWidth(e.target.value)}
                  />
                </label>
              )}

              {needsDiameter && (
                <label className="block">
                  <span className={labelClass}>
                    {shape === "pipe"
                      ? "Outside diameter (mm)"
                      : "Diameter (mm)"}
                  </span>
                  <input
                    type="number"
                    className={inputClass}
                    value={diameter}
                    onChange={(e) => setDiameter(e.target.value)}
                  />
                </label>
              )}

              {needsThickness && (
                <label className="block">
                  <span className={labelClass}>
                    {shape === "pipe"
                      ? "Wall thickness (mm)"
                      : "Thickness (mm)"}
                  </span>
                  <input
                    type="number"
                    className={inputClass}
                    value={thickness}
                    onChange={(e) => setThickness(e.target.value)}
                  />
                </label>
              )}

              <label className="block">
                <span className={labelClass}>Length (mm)</span>
                <input
                  type="number"
                  className={inputClass}
                  value={length}
                  onChange={(e) => setLength(e.target.value)}
                />
              </label>

              <label className="block">
                <span className={labelClass}>Density (kg/m³)</span>
                <input
                  type="number"
                  className={inputClass}
                  value={density}
                  onChange={(e) => setDensity(e.target.value)}
                />
                <span className="mt-1 block text-xs text-muted-foreground">
                  7,850 for carbon steel. Stainless is 7,900 to 8,000, so set it
                  here rather than accept a carbon figure.
                </span>
              </label>
            </div>
          </section>

          <div className="space-y-6">
            {computed.error && (
              <p
                role="alert"
                className="rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive"
              >
                {computed.error}
              </p>
            )}

            {computed.result && (
              <section
                aria-labelledby="weight"
                className="rounded-2xl border border-border/60 bg-card p-5"
              >
                <h2
                  id="weight"
                  className="text-lg font-bold text-foreground dark:text-primary-foreground"
                >
                  Weight
                </h2>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <Stat
                    label="Mass"
                    value={computed.result.mass_kg.toFixed(3)}
                    unit="kg"
                  />
                  <Stat
                    label="Mass per metre"
                    value={computed.result.mass_per_m.toFixed(3)}
                    unit="kg/m"
                  />
                  <Stat
                    label="Cross section"
                    value={computed.result.area_mm2.toFixed(2)}
                    unit="mm²"
                  />
                  <Stat
                    label="Volume"
                    value={computed.result.volume_m3.toFixed(6)}
                    unit="m³"
                  />
                </div>
                <p className="mt-3 break-words text-xs text-muted-foreground">
                  {computed.result.expression}
                </p>
              </section>
            )}

            <section
              aria-labelledby="convert"
              className="rounded-2xl border border-border/60 bg-card p-5"
            >
              <h2
                id="convert"
                className="text-lg font-bold text-foreground dark:text-primary-foreground"
              >
                Unit conversion
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                On the exact definitions: 25.4 mm to the inch, 0.3048 m to the
                foot, 0.45359237 kg to the pound.
              </p>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block">
                    <span className={labelClass}>Length value</span>
                    <input
                      type="number"
                      className={inputClass}
                      value={lengthValue}
                      onChange={(e) => setLengthValue(e.target.value)}
                    />
                  </label>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    <label className="block">
                      <span className={labelClass}>From</span>
                      <select
                        className={inputClass}
                        value={lengthFrom}
                        onChange={(e) =>
                          setLengthFrom(
                            e.target.value as "mm" | "inch" | "foot",
                          )
                        }
                      >
                        <option value="mm">mm</option>
                        <option value="inch">inch</option>
                        <option value="foot">foot</option>
                      </select>
                    </label>
                    <label className="block">
                      <span className={labelClass}>To</span>
                      <select
                        className={inputClass}
                        value={lengthTo}
                        onChange={(e) =>
                          setLengthTo(e.target.value as "mm" | "inch" | "foot")
                        }
                      >
                        <option value="mm">mm</option>
                        <option value="inch">inch</option>
                        <option value="foot">foot</option>
                      </select>
                    </label>
                  </div>
                  <p className="mt-2 text-sm font-semibold text-foreground dark:text-primary-foreground">
                    <span>{convertedLength}</span>{" "}
                    <span className="text-sm font-normal text-muted-foreground">
                      {lengthTo}
                    </span>
                  </p>
                </div>

                <div>
                  <label className="block">
                    <span className={labelClass}>Mass value</span>
                    <input
                      type="number"
                      className={inputClass}
                      value={massValue}
                      onChange={(e) => setMassValue(e.target.value)}
                    />
                  </label>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    <label className="block">
                      <span className={labelClass}>From</span>
                      <select
                        className={inputClass}
                        value={massFrom}
                        onChange={(e) =>
                          setMassFrom(e.target.value as "kg" | "lb")
                        }
                      >
                        <option value="kg">kg</option>
                        <option value="lb">lb</option>
                      </select>
                    </label>
                    <label className="block">
                      <span className={labelClass}>To</span>
                      <select
                        className={inputClass}
                        value={massTo}
                        onChange={(e) =>
                          setMassTo(e.target.value as "kg" | "lb")
                        }
                      >
                        <option value="kg">kg</option>
                        <option value="lb">lb</option>
                      </select>
                    </label>
                  </div>
                  <p className="mt-2 text-sm font-semibold text-foreground dark:text-primary-foreground">
                    <span>{convertedMass}</span>{" "}
                    <span className="text-sm font-normal text-muted-foreground">
                      {massTo}
                    </span>
                  </p>
                </div>
              </div>
            </section>

            <AdSlot slotKey="calculator_native" className="mt-2" />
            <EstimateDisclaimer />
          </div>
        </div>
      </Container>
    </>
  );
}
