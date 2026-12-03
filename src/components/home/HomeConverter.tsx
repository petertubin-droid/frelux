import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeftRight, ArrowRight } from "lucide-react";
import Container from "@/components/ui/Container";
import {
  AREA_LABELS,
  LENGTH_LABELS,
  MASS_LABELS,
  VOLUME_LABELS,
  convertArea,
  convertLength,
  convertMass,
  convertVolume,
  type AreaUnit,
  type LengthUnit,
  type MassUnit,
  type VolumeUnit,
} from "@/lib/convert/units";
import {
  getStoredUnitSystem,
  type UnitSystem,
} from "@/lib/international/units-display";
import { useLanguage } from "@/lib/i18n";

/**
 * A working converter between the samples and the market map.
 *
 * Drawings and delivery notes arrive in whichever units the market uses, and
 * the calculators take one. The pairs default to the direction a visitor in the
 * selected market actually needs: imperial first in the United States, metric
 * first everywhere else.
 */

type PairId = "length" | "area" | "volume" | "mass";

interface Pair {
  id: PairId;
  label: string;
  metric: string;
  imperial: string;
  factor: number;
}

const PAIRS: Pair[] = [
  {
    id: "length",
    label: "Length",
    metric: "m",
    imperial: "ft",
    factor: 3.280839895,
  },
  {
    id: "area",
    label: "Area",
    metric: "m2",
    imperial: "ft2",
    factor: 10.76391042,
  },
  {
    id: "volume",
    label: "Volume",
    metric: "m3",
    imperial: "ft3",
    factor: 35.31466672,
  },
  {
    id: "mass",
    label: "Mass",
    metric: "kg",
    imperial: "lb",
    factor: 2.204622622,
  },
];

function convert(pair: PairId, value: number, from: "metric" | "imperial") {
  switch (pair) {
    case "length":
      return from === "metric"
        ? convertLength(value, "m" as LengthUnit, "ft" as LengthUnit)
        : convertLength(value, "ft" as LengthUnit, "m" as LengthUnit);
    case "area":
      return from === "metric"
        ? convertArea(value, "m2" as AreaUnit, "ft2" as AreaUnit)
        : convertArea(value, "ft2" as AreaUnit, "m2" as AreaUnit);
    case "volume":
      return from === "metric"
        ? convertVolume(value, "m3" as VolumeUnit, "ft3" as VolumeUnit)
        : convertVolume(value, "ft3" as VolumeUnit, "m3" as VolumeUnit);
    case "mass":
      return from === "metric"
        ? convertMass(value, "kg" as MassUnit, "lb" as MassUnit)
        : convertMass(value, "lb" as MassUnit, "kg" as MassUnit);
  }
}

function labelFor(pair: PairId, unit: "metric" | "imperial"): string {
  switch (pair) {
    case "length":
      return unit === "metric" ? LENGTH_LABELS.m : LENGTH_LABELS.ft;
    case "area":
      return unit === "metric" ? AREA_LABELS.m2 : AREA_LABELS.ft2;
    case "volume":
      return unit === "metric" ? VOLUME_LABELS.m3 : VOLUME_LABELS.ft3;
    case "mass":
      return unit === "metric" ? MASS_LABELS.kg : MASS_LABELS.lb;
  }
}

export default function HomeConverter() {
  const { t } = useLanguage();
  const preferred: UnitSystem = useMemo(() => getStoredUnitSystem(), []);
  const [pair, setPair] = useState<PairId>("area");
  const [value, setValue] = useState("100");
  const [from, setFrom] = useState<"metric" | "imperial">(
    preferred === "imperial" ? "imperial" : "metric",
  );

  const numeric = Number(value.replace(/,/g, ""));
  const valid = Number.isFinite(numeric);
  const result = valid ? convert(pair, numeric, from) : null;
  const to = from === "metric" ? "imperial" : "metric";
  const current = PAIRS.find((entry) => entry.id === pair) ?? PAIRS[1];

  return (
    <section
      aria-labelledby="home-converter-heading"
      className="bg-muted/40 py-14 dark:bg-card sm:py-16"
    >
      <Container>
        <div className="mx-auto max-w-4xl rounded-2xl border border-border bg-card p-6 shadow-sm dark:border-white/10 dark:bg-background">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                {t("Convert while you read")}
              </p>
              <h2
                id="home-converter-heading"
                className="mt-1 font-display text-xl font-bold text-foreground dark:text-primary-foreground sm:text-2xl"
              >
                {t("Feet to metres, square feet to square metres")}
              </h2>
            </div>
            <Link
              to="/measurement-converter"
              className="inline-flex items-center gap-1 text-sm font-semibold text-brand-purple hover:underline dark:text-brand-purple-lighter"
            >
              {t("Full converter")}
              <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </Link>
          </div>

          <div
            className="mt-5 flex flex-wrap gap-2"
            role="group"
            aria-label={t("What to convert")}
          >
            {PAIRS.map((entry) => (
              <button
                key={entry.id}
                type="button"
                aria-pressed={pair === entry.id}
                onClick={() => setPair(entry.id)}
                className={`rounded-full border px-3 py-1.5 text-sm font-medium transition-colors ${
                  pair === entry.id
                    ? "border-brand-purple bg-primary/10 text-brand-purple dark:text-brand-purple-lighter"
                    : "border-border text-muted-foreground hover:border-brand-purple/60"
                }`}
              >
                {t(entry.label)}
              </button>
            ))}
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto_1fr] sm:items-end">
            <label className="block">
              <span className="text-sm font-medium text-foreground dark:text-primary-foreground">
                {labelFor(pair, from)}
              </span>
              <input
                type="number"
                inputMode="decimal"
                value={value}
                onChange={(event) => setValue(event.target.value)}
                className="mt-1 h-12 w-full rounded-lg border border-border/60 bg-background px-3 text-lg text-foreground outline-none focus:ring-2 focus:ring-ring"
              />
            </label>

            <button
              type="button"
              onClick={() => setFrom(to)}
              aria-label={t("Swap the direction")}
              className="inline-flex h-12 w-12 items-center justify-center self-end rounded-lg border border-border text-muted-foreground transition-colors hover:border-brand-purple hover:text-brand-purple"
            >
              <ArrowLeftRight aria-hidden="true" className="h-4 w-4" />
            </button>

            <div>
              <span className="text-sm font-medium text-foreground dark:text-primary-foreground">
                {labelFor(pair, to)}
              </span>
              <output className="mt-1 flex h-12 items-center rounded-lg border border-border/60 bg-muted/50 px-3 text-lg font-semibold text-foreground dark:text-primary-foreground">
                {result === null
                  ? t("Enter a number")
                  : result.toLocaleString(undefined, {
                      maximumFractionDigits: 4,
                    })}
              </output>
            </div>
          </div>

          <p className="mt-3 text-xs text-muted-foreground">
            {`${current.metric} ${t("and")} ${current.imperial}: 1 ${current.imperial} = ${(
              1 / current.factor
            ).toFixed(6)} ${current.metric}. ${t(
              "Exact definitions, so a delivery note and a drawing agree.",
            )}`}
          </p>
        </div>
      </Container>
    </section>
  );
}
