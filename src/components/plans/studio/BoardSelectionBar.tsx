/**
 * The bar a tap on a door, window or wall brings up over the board. See
 * `describeBoardSelection` for why it exists.
 */
import { Minus, Pencil, Plus, Trash2, X } from "lucide-react";
import type { BoardSelection } from "@/lib/plans/board-selection";
import { useLanguage } from "@/lib/i18n";
import { fill } from "@/lib/diaspora/display";

export function BoardSelectionBar({
  selection,
  length,
  onEdit,
  onDelete,
  onClear,
  onNudge,
  step,
}: {
  selection: BoardSelection;
  /** The length or width, already in the visitor's units. */
  length: string;
  onEdit: () => void;
  onDelete?: () => void;
  onClear: () => void;
  /**
   * For an outer wall, which has no controls of its own in the drawer: move
   * it one step out (the building grows) or in (it shrinks).
   */
  onNudge?: (direction: "out" | "in") => void;
  /** The step a nudge moves, already in the visitor's units. */
  step?: string;
}) {
  const { t } = useLanguage();
  const name = selection.where
    ? `${selection.title}, ${selection.where}`
    : selection.title;
  return (
    <div
      role="region"
      aria-label={fill(t("Chosen: {name}"), { name })}
      data-board-selection={selection.kind}
      className="absolute bottom-2 left-1/2 z-20 flex max-w-[calc(100%-1rem)] -translate-x-1/2 items-center gap-1 rounded-full border border-amber-500/60 bg-card/95 py-1 pl-3 pr-1 text-xs shadow-md backdrop-blur"
    >
      <span className="min-w-0 truncate">
        <span className="font-semibold">{selection.title}</span>
        {selection.where ? (
          <span className="text-muted-foreground"> · {selection.where}</span>
        ) : null}
        <span className="text-muted-foreground"> · {length}</span>
      </span>
      {selection.kind === "outerWall" && onNudge ? (
        <>
          <button
            type="button"
            onClick={() => onNudge("out")}
            aria-label={
              step
                ? fill(t("Move {name} out {step}"), { name, step })
                : fill(t("Move {name} out"), { name })
            }
            className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full bg-primary px-3 font-semibold text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden />
            {t("wall nudge: Out")}
          </button>
          <button
            type="button"
            onClick={() => onNudge("in")}
            aria-label={
              step
                ? fill(t("Move {name} in {step}"), { name, step })
                : fill(t("Move {name} in"), { name })
            }
            className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full border border-border px-3 font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Minus className="h-3.5 w-3.5" aria-hidden />
            {t("wall nudge: In")}
          </button>
        </>
      ) : null}
      {selection.group ? (
        <button
          type="button"
          onClick={onEdit}
          aria-label={fill(t("Edit {name}"), { name })}
          className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full bg-primary px-3 font-semibold text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Pencil className="h-3.5 w-3.5" aria-hidden />
          {t("Edit")}
        </button>
      ) : null}
      {selection.deletable && onDelete ? (
        <button
          type="button"
          onClick={onDelete}
          aria-label={fill(t("Delete {name}"), { name })}
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-destructive hover:bg-destructive/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Trash2 className="h-4 w-4" aria-hidden />
        </button>
      ) : null}
      <button
        type="button"
        onClick={onClear}
        aria-label={t("Clear the choice")}
        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <X className="h-4 w-4" aria-hidden />
      </button>
    </div>
  );
}
