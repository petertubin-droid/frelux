/**
 * Where a plan starts: quick-start house templates, a published plan, a
 * building type or a blank board. Moved out of src/pages/PlanStudio.tsx.
 */
import { useMemo } from "react";
import { drawerSectionClass } from "@/lib/plans/board-view";
import { BUILDING_TYPE_CATALOGUE } from "@/lib/measurement/building-type-catalogue";
import { listNigerianTemplateSummaries } from "@/lib/plans/nigerian-house-templates";
import { type BoardView } from "@/lib/plans/use-board-view";

export interface StartFromSectionProps {
  boardView: BoardView;
  startFromType: (typeKey: string) => void;
  marketCode?: string;
}

export function StartFromSection({
  boardView,
  startFromType,
  marketCode = "NG",
}: StartFromSectionProps) {
  const isNigeria = marketCode === "NG";
  const templates = useMemo(
    () => listNigerianTemplateSummaries(marketCode),
    [marketCode],
  );

  return (
    <section
      data-tutorial="start-from"
      className={drawerSectionClass(boardView.viewport)}
    >
      <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
        Start from a published plan
      </h2>
      <label className="mt-2 block text-sm">
        <span className="text-xs text-muted-foreground">Building type</span>
        <select
          aria-label="Start from a building type"
          value=""
          onChange={(event) => startFromType(event.target.value)}
          className="mt-1 w-full rounded border border-border bg-background px-2 py-1"
        >
          <option value="">Choose a type…</option>
          {BUILDING_TYPE_CATALOGUE.map((type) => (
            <option key={type.key} value={type.key}>
              {type.label}
            </option>
          ))}
        </select>
      </label>
      <p className="mt-2 text-xs text-muted-foreground">
        Seeds the board with that type's economy plan, which you can then
        reshape.
      </p>

      <div
        className="mt-3 border-t border-border/60 pt-3"
        // A titled group, not a landmark: the empty board already offers the
        // same templates as a region with this name, and two regions with one
        // name cannot be told apart in a screen reader's landmark list.
        role="group"
        aria-labelledby="starter-templates-heading"
        data-testid="starter-templates-section"
      >
        <h3
          id="starter-templates-heading"
          className="text-xs font-semibold uppercase tracking-wider text-muted-foreground"
        >
          {isNigeria ? "Nigerian house templates" : "Starter house templates"}
        </h3>
        <div className="mt-2 grid grid-cols-2 gap-1.5">
          {templates.map((template) => (
            <button
              key={template.id}
              type="button"
              data-testid={`starter-template-${template.typeKey}`}
              onClick={() => startFromType(template.typeKey)}
              className="rounded border border-border bg-background px-2 py-1.5 text-left transition-colors hover:border-primary/60 hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <span className="block truncate text-xs font-medium text-foreground">
                {template.displayLabel}
              </span>
              <span className="block text-[11px] text-muted-foreground">
                {Math.round(template.floorAreaM2)} m² · {template.storeys}F
              </span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
