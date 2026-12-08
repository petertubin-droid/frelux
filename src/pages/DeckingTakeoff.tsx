import { useMemo, useState } from "react";
import AdSlot from "@/components/ui/AdSlot";
import Container from "@/components/ui/Container";
import ToolShell from "@/components/tools/ToolShell";
import { ShareEstimateButton } from "@/components/ShareEstimateButton";
import { FieldHelper } from "@/components/calculators/InputHelper";
import { deckingTakeoff } from "@/lib/engineering/decking";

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

export default function DeckingTakeoff() {
  const [length, setLength] = useState("5");
  const [width, setWidth] = useState("4");
  const [boardWidth, setBoardWidth] = useState("145");
  const [gap, setGap] = useState("5");
  const [boardLength, setBoardLength] = useState("4.8");
  const [spacing, setSpacing] = useState("400");
  const [waste, setWaste] = useState("10");

  const computed = useMemo(() => {
    try {
      const result = deckingTakeoff({
        deck_length_m: Number(length),
        deck_width_m: Number(width),
        board_width_mm: Number(boardWidth),
        gap_mm: Number(gap),
        board_length_m: Number(boardLength),
        joist_spacing_mm: Number(spacing),
        waste_pct: Number(waste),
      });
      return { result, error: null as string | null };
    } catch (error) {
      return {
        result: null,
        error: error instanceof Error ? error.message : "Enter valid figures.",
      };
    }
  }, [length, width, boardWidth, gap, boardLength, spacing, waste]);

  return (
    <ToolShell route="/decking">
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
              Deck
            </h2>
            <div className="mt-4 space-y-4">
              <label className="block">
                <span className={labelClass}>Deck length (m)</span>
                <input
                  type="number"
                  className={inputClass}
                  value={length}
                  onChange={(e) => setLength(e.target.value)}
                />
              </label>
              <label className="block">
                <span className={labelClass}>Deck width (m)</span>
                <input
                  type="number"
                  className={inputClass}
                  value={width}
                  onChange={(e) => setWidth(e.target.value)}
                />
              </label>
              <label className="block">
                <span className={labelClass}>Board face width (mm)</span>
                <input
                  type="number"
                  className={inputClass}
                  value={boardWidth}
                  onChange={(e) => setBoardWidth(e.target.value)}
                />
                <FieldHelper
                  guidance="deck-board-width"
                  currentValue={boardWidth}
                />
              </label>
              <label className="block">
                <span className={labelClass}>Gap between boards (mm)</span>
                <input
                  type="number"
                  className={inputClass}
                  value={gap}
                  onChange={(e) => setGap(e.target.value)}
                />
                <FieldHelper guidance="deck-gap" currentValue={gap} />
              </label>
              <label className="block">
                <span className={labelClass}>Board length (m)</span>
                <input
                  type="number"
                  className={inputClass}
                  value={boardLength}
                  onChange={(e) => setBoardLength(e.target.value)}
                />
              </label>
              <label className="block">
                <span className={labelClass}>Joist centres (mm)</span>
                <input
                  type="number"
                  className={inputClass}
                  value={spacing}
                  onChange={(e) => setSpacing(e.target.value)}
                />
                <FieldHelper
                  guidance="deck-joist-spacing"
                  currentValue={spacing}
                />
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
                aria-labelledby="boards"
                className="rounded-2xl border border-border/60 bg-card p-5"
              >
                <h2
                  id="boards"
                  className="text-lg font-bold text-foreground dark:text-primary-foreground"
                >
                  Result
                </h2>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <Stat
                    label="Deck area"
                    value={computed.result.deck_area_m2.toFixed(2)}
                    unit="m²"
                  />
                  <Stat
                    label="Boards to buy"
                    value={String(computed.result.boards_with_waste)}
                    unit="boards"
                  />
                  <Stat
                    label="Joists"
                    value={String(computed.result.joists)}
                    unit="joists"
                  />
                  <Stat
                    label="Joist timber"
                    value={computed.result.joist_total_m.toFixed(2)}
                    unit="m"
                  />
                  <Stat
                    label="Screws"
                    value={String(computed.result.screws)}
                    unit="screws"
                  />
                </div>
                <ol className="mt-4 space-y-1 text-xs text-muted-foreground">
                  {computed.result.derivation.map((line: string) => (
                    <li key={line}>{line}</li>
                  ))}
                </ol>

                <ShareEstimateButton
                  showPdf
                  className="mt-4"
                  estimate={{
                    kind: "Decking Takeoff",
                    summaryLines: [
                      {
                        label: "Deck area",
                        value: `${computed.result.deck_area_m2.toFixed(2)} m2`,
                      },
                      {
                        label: "Boards to buy",
                        value: String(computed.result.boards_with_waste),
                      },
                      {
                        label: "Joists",
                        value: String(computed.result.joists),
                      },
                    ],
                    lineItems: [
                      {
                        description: "Decking boards",
                        quantity: `${computed.result.boards_with_waste} boards`,
                      },
                      {
                        description: "Joists",
                        quantity: `${computed.result.joists} at ${computed.result.joist_length_m.toFixed(2)} m`,
                      },
                      {
                        description: "Screws",
                        quantity: String(computed.result.screws),
                      },
                    ],
                    totals: [],
                    link: "/decking",
                  }}
                />
              </section>
            )}

            <AdSlot slotKey="calculator_native" className="mt-2" />
          </div>
        </div>
      </Container>
    </ToolShell>
  );
}
