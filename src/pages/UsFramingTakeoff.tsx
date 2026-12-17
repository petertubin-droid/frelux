import { useMemo, useState } from "react";
import { Button } from "@/components/ui/shadcn/button";
import Container from "@/components/ui/Container";
import ToolShell from "@/components/tools/ToolShell";
import { printQuote } from "@/lib/estimation/quote-export";
import { drywall, shingleRoof, studWall } from "@/lib/us-market/assemblies";
import { zipLaborRate } from "@/lib/us-market/zip-labor";
import { ShareEstimateButton } from "@/components/ShareEstimateButton";
import CalculatorResetButton from "@/components/calculators/CalculatorResetButton";
import AdSlot from "@/components/ui/AdSlot";
import HowCalculatedSection from "@/components/calculators/HowCalculatedSection";

/**
 * US framing and roofing takeoff.
 *
 * The rest of the site is built around masonry-first methods, which is right for
 * Nigeria and the UK and wrong for a US wood-frame house. This page is the
 * American version of the same question: how many studs, sheets, squares and
 * bundles, in feet and inches, at US coverage rates.
 *
 * Labour is deliberately split out. A US contractor prices labour by location
 * and FRELUX has no reviewed ZIP dataset yet, so the page shows the estimator's
 * own rate at the national baseline and says plainly that no local adjustment
 * has been applied. It never invents a city index.
 */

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
      <p className="mt-1 text-lg font-semibold text-foreground">
        <span>{value}</span>{" "}
        <span className="text-sm font-normal text-muted-foreground">
          {unit}
        </span>
      </p>
    </div>
  );
}

const money = (value: number) =>
  `$${value.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;

export default function UsFramingTakeoff() {
  const [length, setLength] = useState("20");
  const [height, setHeight] = useState("8");
  const [spacing, setSpacing] = useState("16");
  const [waste, setWaste] = useState("10");
  const [extraStuds, setExtraStuds] = useState("0");
  const [sides, setSides] = useState<"1" | "2">("1");
  const [roofArea, setRoofArea] = useState("1200");
  const [ridge, setRidge] = useState("40");
  const [zip, setZip] = useState("");
  const [baseRate, setBaseRate] = useState("65");
  /**
   * Back to the page's own starting figures. Every input on this page is a
   * string in state, so the reset restores the values the page opened with
   * rather than clearing the form to zeros the engines cannot price.
   */
  const resetInputs = () => {
    setLength("20");
    setHeight("8");
    setSpacing("16");
    setWaste("10");
    setExtraStuds("0");
    setSides("1");
    setRoofArea("1200");
    setRidge("40");
    setZip("");
    setBaseRate("65");
  };

  const wall = useMemo(() => {
    try {
      return {
        result: studWall({
          length_ft: Number(length),
          height_ft: Number(height),
          spacing_in: Number(spacing),
          waste: Number(waste) / 100,
          extra_studs: Number(extraStuds),
          sides: sides === "2" ? 2 : 1,
        }),
        error: null as string | null,
      };
    } catch (error) {
      return {
        result: null,
        error: error instanceof Error ? error.message : "Enter valid figures.",
      };
    }
  }, [length, height, spacing, waste, extraStuds, sides]);

  const roof = useMemo(() => {
    try {
      return {
        result: shingleRoof({
          area_sqft: Number(roofArea),
          ridge_lf: Number(ridge),
        }),
        error: null as string | null,
      };
    } catch (error) {
      return {
        result: null,
        error: error instanceof Error ? error.message : "Enter valid figures.",
      };
    }
  }, [roofArea, ridge]);

  const labour = useMemo(() => {
    if (zip.trim().length === 0) return null;
    try {
      return {
        result: zipLaborRate({
          zip,
          base_rate: Number(baseRate),
          unit: "hour",
        }),
        error: null as string | null,
      };
    } catch (error) {
      return {
        result: null,
        error: error instanceof Error ? error.message : "Enter a valid ZIP.",
      };
    }
  }, [zip, baseRate]);

  const ceiling = useMemo(() => {
    try {
      // Same waste allowance as the wall board above, so the two panels
      // agree for one face; without it this panel always added 10%.
      return drywall({
        area_sqft: Number(length) * Number(height),
        waste: Number(waste) / 100,
      });
    } catch {
      return null;
    }
  }, [length, height, waste]);

  /** The same takeoff the PDF prints, offered as a WhatsApp message too. */
  const shareableEstimate = useMemo(() => {
    if (!wall.result || !roof.result) return null;
    return {
      kind: "US Framing and Drywall Takeoff",
      title: `${length} ft x ${height} ft wall at ${spacing} in o.c.`,
      summaryLines: [
        {
          label: "Wall face",
          value: `${wall.result.face_area_sqft.toFixed(2)} sqft`,
        },
        { label: "Roof area", value: `${roofArea} sqft on the slope` },
        { label: "Board", value: sides === "2" ? "Both faces" : "One face" },
        { label: "Waste allowance", value: `${waste}%` },
      ],
      lineItems: [
        {
          description: "Studs",
          quantity: `${wall.result.studs} pieces`,
          amount: undefined,
        },
        {
          description: "Plates",
          quantity: `${wall.result.plate_lf.toFixed(1)} lf`,
          amount: undefined,
        },
        {
          description: "Roof squares",
          quantity: `${roof.result.squares} squares`,
          amount: undefined,
        },
        ...(ceiling
          ? [
              {
                description: "Drywall sheets",
                quantity: `${ceiling.sheets} of 4x8`,
                amount: undefined,
              },
            ]
          : []),
      ],
      totals: [
        {
          label: "Studs",
          value: `${wall.result.studs} pieces`,
          emphasized: true,
        },
      ],
      notes: [
        "Quantities only. Labour is your own rate and no ZIP adjustment is applied.",
      ],
      link: "/us-framing-drywall",
    };
  }, [wall, roof, ceiling, length, height, spacing, roofArea, sides, waste]);

  /**
   * One export control, and it prints through the shared quote layout: the same
   * document every calculator produces. A quantity takeoff carries no prices,
   * so the lines are quantity-only and the totals are the counts a supplier
   * order is written from.
   */
  const exportPdf = () => {
    if (!wall.result || !roof.result) return;
    printQuote(
      {
        title: "US framing and drywall takeoff",
        subtitle: `Wall ${length} ft x ${height} ft at ${spacing} in o.c. - roof ${roofArea} sqft on the slope`,
        metaRows: [
          ["Board", sides === "2" ? "Both faces" : "One face"],
          ["Waste allowance", `${waste}%`],
          ["Extra studs", extraStuds],
          ["Labour basis", labour?.result ? labour.result.basis : "not priced"],
        ],
        lines: [
          {
            label: "Studs",
            quantity: String(wall.result.studs),
            unit: "pieces",
            detail: "ceil(length x 12 / spacing) + 1, plus extras",
          },
          {
            label: "Plates",
            quantity: wall.result.plate_lf.toFixed(1),
            unit: "lf",
            detail: "3 x wall length: sole plate and double top plate",
          },
          {
            label: "Board",
            quantity: String(wall.result.sheets),
            unit: "4x8 sheets",
            detail: `${wall.result.face_area_sqft.toFixed(2)} sqft per face`,
          },
          {
            label: "Joint tape",
            quantity: wall.result.tape_lf.toFixed(1),
            unit: "lf",
          },
          {
            label: "Joint compound",
            quantity: wall.result.compound_gal.toFixed(2),
            unit: "gal",
          },
          {
            label: "Screws",
            quantity: String(wall.result.screws),
            unit: "pieces",
          },
          {
            label: "Roofing squares",
            quantity: roof.result.squares.toFixed(2),
            unit: "sq",
          },
          {
            label: "Shingle bundles",
            quantity: String(roof.result.bundles),
            unit: "bundles",
          },
          {
            label: "Underlayment",
            quantity: String(roof.result.underlayment_rolls),
            unit: "rolls",
          },
          {
            label: "Roof nails",
            quantity: String(roof.result.nails),
            unit: "nails",
          },
          {
            label: "Ridge cap",
            quantity: String(roof.result.ridge_cap_bundles),
            unit: "bundles",
          },
        ],
        totals: [
          {
            label: "Face area",
            value: `${wall.result.face_area_sqft.toFixed(2)} sqft`,
          },
          {
            label: "Roof area with waste",
            value: `${roof.result.area_with_waste_sqft.toFixed(2)} sqft`,
          },
          {
            label: "Labour rate used",
            value: labour?.result
              ? `${money(labour.result.rate)} per hour (${labour.result.basis})`
              : "not priced",
            strong: true,
          },
        ],
        steps: [
          { label: "Wall", detail: wall.result.expression },
          { label: "Roof", detail: roof.result.expression },
          ...(labour?.result
            ? [{ label: "Labour", detail: labour.result.expression }]
            : []),
        ],
        footer:
          "Quantities only: no material prices are included. Coverage rates and waste allowances are printed above and can be overridden. Labour is your own rate, priced at the national baseline until a reviewed ZIP-code index is seeded.",
      },
      "frelux-us-framing-takeoff.html",
    );
  };

  return (
    <ToolShell route="/us-framing-drywall">
      <Container className="pb-12">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
          <section
            aria-labelledby="inputs"
            className="rounded-2xl border border-border/60 bg-card p-5"
          >
            <div className="mb-2 flex justify-end">
              <CalculatorResetButton onReset={resetInputs} />
            </div>
            <h2 id="inputs" className="text-lg font-bold text-foreground">
              Wall, in feet and inches
            </h2>
            <div className="mt-4 space-y-4">
              <label className="block">
                <span className={labelClass}>Wall length (ft)</span>
                <input
                  type="number"
                  className={inputClass}
                  value={length}
                  onChange={(e) => setLength(e.target.value)}
                />
              </label>
              <label className="block">
                <span className={labelClass}>Wall height (ft)</span>
                <input
                  type="number"
                  className={inputClass}
                  value={height}
                  onChange={(e) => setHeight(e.target.value)}
                />
              </label>
              <label className="block">
                <span className={labelClass}>Stud spacing (in o.c.)</span>
                <select
                  className={inputClass}
                  value={spacing}
                  onChange={(e) => setSpacing(e.target.value)}
                >
                  <option value="16">16 in (standard)</option>
                  <option value="24">24 in (advanced framing)</option>
                </select>
              </label>
              <label className="block">
                <span className={labelClass}>Board</span>
                <select
                  className={inputClass}
                  value={sides}
                  onChange={(e) => setSides(e.target.value === "2" ? "2" : "1")}
                >
                  <option value="1">One face</option>
                  <option value="2">Both faces (partition)</option>
                </select>
              </label>
              <label className="block">
                <span className={labelClass}>Waste (%)</span>
                <input
                  type="number"
                  className={inputClass}
                  value={waste}
                  onChange={(e) => setWaste(e.target.value)}
                />
              </label>
              <label className="block">
                <span className={labelClass}>
                  Extra studs (corners, openings)
                </span>
                <input
                  type="number"
                  className={inputClass}
                  value={extraStuds}
                  onChange={(e) => setExtraStuds(e.target.value)}
                />
              </label>
            </div>

            <h2 className="mt-6 text-lg font-bold text-foreground">
              Roof, on the slope
            </h2>
            <div className="mt-4 space-y-4">
              <label className="block">
                <span className={labelClass}>Roof area (sqft)</span>
                <input
                  type="number"
                  className={inputClass}
                  value={roofArea}
                  onChange={(e) => setRoofArea(e.target.value)}
                />
              </label>
              <label className="block">
                <span className={labelClass}>Ridge and hip (lf)</span>
                <input
                  type="number"
                  className={inputClass}
                  value={ridge}
                  onChange={(e) => setRidge(e.target.value)}
                />
              </label>
            </div>

            <h2 className="mt-6 text-lg font-bold text-foreground">Labour</h2>
            <div className="mt-4 space-y-4">
              <label className="block">
                <span className={labelClass}>ZIP code (optional)</span>
                <input
                  className={inputClass}
                  inputMode="numeric"
                  placeholder="e.g. 10001"
                  value={zip}
                  onChange={(e) => setZip(e.target.value)}
                />
              </label>
              <label className="block">
                <span className={labelClass}>Your labour rate ($/hour)</span>
                <input
                  type="number"
                  className={inputClass}
                  value={baseRate}
                  onChange={(e) => setBaseRate(e.target.value)}
                />
              </label>
            </div>
          </section>

          <section aria-labelledby="results" className="space-y-6">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 id="results" className="text-lg font-bold text-foreground">
                  Framing and board
                </h2>
                <div className="flex flex-wrap items-center gap-2">
                  <ShareEstimateButton estimate={shareableEstimate} />
                  <Button
                    type="button"
                    size="sm"
                    onClick={exportPdf}
                    disabled={!wall.result || !roof.result}
                  >
                    Export PDF
                  </Button>
                </div>
              </div>
              {wall.error && (
                <p className="mt-2 text-sm text-destructive">{wall.error}</p>
              )}
              {wall.result && (
                <>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                    <Stat
                      label="Face area"
                      value={wall.result.face_area_sqft.toFixed(2)}
                      unit="sqft"
                    />
                    <Stat
                      label="Studs"
                      value={String(wall.result.studs)}
                      unit="pieces"
                    />
                    <Stat
                      label="Plates"
                      value={wall.result.plate_lf.toFixed(1)}
                      unit="lf"
                    />
                    <Stat
                      label="Sheets"
                      value={String(wall.result.sheets)}
                      unit="4x8"
                    />
                    <Stat
                      label="Joint tape"
                      value={wall.result.tape_lf.toFixed(1)}
                      unit="lf"
                    />
                    <Stat
                      label="Compound"
                      value={wall.result.compound_gal.toFixed(2)}
                      unit="gal"
                    />
                    <Stat
                      label="Screws"
                      value={String(wall.result.screws)}
                      unit="pieces"
                    />
                  </div>
                  <p className="mt-3 rounded-lg bg-muted/40 p-3 text-xs text-muted-foreground">
                    {wall.result.expression}
                  </p>
                </>
              )}
            </div>

            <div>
              <h2 className="text-lg font-bold text-foreground">
                Asphalt shingles
              </h2>
              {roof.error && (
                <p className="mt-2 text-sm text-destructive">{roof.error}</p>
              )}
              {roof.result && (
                <>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                    <Stat
                      label="Squares"
                      value={roof.result.squares.toFixed(2)}
                      unit="sq"
                    />
                    <Stat
                      label="Bundles"
                      value={String(roof.result.bundles)}
                      unit="bundles"
                    />
                    <Stat
                      label="Underlayment"
                      value={String(roof.result.underlayment_rolls)}
                      unit="rolls"
                    />
                    <Stat
                      label="Roof nails"
                      value={String(roof.result.nails)}
                      unit="nails"
                    />
                    <Stat
                      label="Ridge cap"
                      value={String(roof.result.ridge_cap_bundles)}
                      unit="bundles"
                    />
                  </div>
                  <p className="mt-3 rounded-lg bg-muted/40 p-3 text-xs text-muted-foreground">
                    {roof.result.expression}
                  </p>
                </>
              )}
            </div>

            <div>
              <h2 className="text-lg font-bold text-foreground">Labour</h2>
              {!labour && (
                <p className="mt-2 text-sm text-muted-foreground">
                  Enter a ZIP code to check the labour basis. Without one the
                  page prices nothing locally.
                </p>
              )}
              {labour?.error && (
                <p className="mt-2 text-sm text-destructive">{labour.error}</p>
              )}
              {labour?.result && (
                <>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <Stat
                      label="Rate used"
                      value={money(labour.result.rate)}
                      unit="per hour"
                    />
                    <Stat
                      label="Basis"
                      value={
                        labour.result.basis === "local" ? "Local" : "National"
                      }
                      unit={`index ${labour.result.index}`}
                    />
                  </div>
                  {labour.result.notice && (
                    <p className="mt-3 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-foreground">
                      {labour.result.notice}
                    </p>
                  )}
                  <p className="mt-3 rounded-lg bg-muted/40 p-3 text-xs text-muted-foreground">
                    {labour.result.expression}
                  </p>
                </>
              )}
            </div>

            {ceiling && (
              <div>
                <h2 className="text-lg font-bold text-foreground">
                  Drywall for the same wall face
                </h2>
                <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                  <Stat
                    label="Sheets"
                    value={String(ceiling.sheets)}
                    unit="4x8"
                  />
                  <Stat
                    label="Tape"
                    value={ceiling.tape_lf.toFixed(1)}
                    unit="lf"
                  />
                  <Stat
                    label="Compound"
                    value={ceiling.compound_gal.toFixed(2)}
                    unit="gal"
                  />
                  <Stat
                    label="Screws"
                    value={String(ceiling.screws)}
                    unit="pieces"
                  />
                </div>
                <p className="mt-3 rounded-lg bg-muted/40 p-3 text-xs text-muted-foreground">
                  {ceiling.expression}
                </p>
              </div>
            )}

            <HowCalculatedSection
              methodologyText="Studs are counted as the wall length in inches divided by the spacing, rounded up, plus one for the end and any extra studs you add. Plates run the wall length once per plate. Roof boards follow the slope area you enter at the board coverage the assembly uses. Drywall follows the same face at US sheet coverage. Every constant is printed beside the figure it produced, and labour is your own hourly rate."
              assumptions={[
                {
                  label: "Stud count",
                  value: "ceil(length x 12 / spacing) + 1, plus extras",
                },
                { label: "Labour basis", value: "your own hourly rate" },
                {
                  label: "Local adjustment",
                  value: "none: FRELUX has no reviewed ZIP-code index yet",
                },
              ]}
            />

            <p className="text-xs text-muted-foreground">
              Quantities follow US coverage conventions and every constant is
              printed above. Labour is your own rate: FRELUX has no reviewed
              ZIP-code index yet, so no local adjustment is applied and none is
              invented.
            </p>
          </section>
        </div>
        <AdSlot slotKey="us_framing_takeoff" className="mt-8" />
      </Container>
    </ToolShell>
  );
}
