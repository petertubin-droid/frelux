/**
 * Where a plan starts: a published plan, a building type or a blank board. Moved out of src/pages/PlanStudio.tsx.
 */
import { drawerSectionClass } from "@/lib/plans/board-view";
import { BUILDING_TYPE_CATALOGUE } from "@/lib/measurement/building-type-catalogue";
import { type BoardView } from "@/lib/plans/use-board-view";

export interface StartFromSectionProps {
  boardView: BoardView;
  startFromType: (typeKey: string) => void;
}

export function StartFromSection({
  boardView,
  startFromType,
}: StartFromSectionProps) {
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
    </section>
  );
}
