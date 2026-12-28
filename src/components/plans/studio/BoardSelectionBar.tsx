/**
 * Contextual architectural bar docked outside the drawing board for a chosen
 * door, window or wall, so it never collides with rooms or openings on phones.
 * See `describeBoardSelection` for why it exists.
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
  length: string;
  onEdit: () => void;
  onDelete?: () => void;
  onClear: () => void;
  onNudge?: (direction: "out" | "in") => void;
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
      className="flex w-full items-center gap-1.5 overflow-x-auto rounded-xl border border-slate-600/80 bg-slate-900/95 p-1.5 pl-3 text-xs text-slate-100 shadow-md"
    >
      <span className="min-w-0 flex-1 truncate tabular-nums">
        <span className="font-semibold text-white">{selection.title}</span>
        {selection.where ? (
          <span className="text-slate-400"> · {selection.where}</span>
        ) : null}
        <span className="text-slate-300"> · {length}</span>
      </span>
      <span aria-hidden className="mx-0.5 h-4 w-px shrink-0 bg-slate-700" />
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
            className="inline-flex h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg bg-primary px-2.5 font-semibold text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
            className="inline-flex h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-slate-600 bg-slate-800/80 px-2.5 font-semibold text-slate-100 transition-colors hover:bg-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
          className="inline-flex h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg bg-primary px-2.5 font-semibold text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-red-400 transition-colors hover:bg-red-500/15 hover:text-red-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Trash2 className="h-4 w-4" aria-hidden />
        </button>
      ) : null}
      <button
        type="button"
        onClick={onClear}
        aria-label={t("Clear the choice")}
        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-300 transition-colors hover:bg-slate-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <X className="h-4 w-4" aria-hidden />
      </button>
    </div>
  );
}
