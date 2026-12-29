import { useMemo } from "react";

import { useLanguage } from "@/lib/i18n";

import type { PresetDocument } from "@/lib/plans/preset-document";
import {
  hasTurnedRooms,
  studioDrawingSummary,
  studioDrawingSvg,
} from "@/lib/plans/studio-drawing";
import { planSheet } from "@/lib/plans/plan-sheet";

/**
 * The plan as a printed drawing, in the same hand as the published presets.
 * Read-only: editing happens on the board, and this redraws from the same
 * document, so what is shown here is always what is being priced.
 */
export function StudioDrawingSheet({
  document,
  units,
  onEdit,
  onSummaryChange,
}: {
  document: PresetDocument;
  units: "metric" | "imperial";
  onEdit: () => void;
  /**
   * The plan summary is written by the owner, in their own words, and only
   * once there is a plan to describe. Nothing is generated into it.
   */
  onSummaryChange?: (text: string) => void;
}) {
  const { t } = useLanguage();
  const hasStandaloneWalls =
    document.rooms.length === 0 && (document.partitions?.length ?? 0) > 0;
  const svg = useMemo(
    () =>
      document.rooms.length
        ? studioDrawingSvg(document, { units })
        : hasStandaloneWalls
          ? planSheet(document, { floor: 0 }).svg
          : "",
    [document, units, hasStandaloneWalls],
  );
  const turned = hasTurnedRooms(document);
  const summary = useMemo(
    () => studioDrawingSummary(document, units),
    [document, units],
  );
  return (
    <section
      aria-label="Plan drawing"
      data-testid="studio-drawing-sheet"
      className="mb-2 rounded-lg border border-border bg-white p-2 text-gray-900 shadow-sm"
    >
      {svg ? (
        <div
          className="w-full overflow-auto [&>svg]:h-auto [&>svg]:w-full [&>svg]:max-w-full"
          // The SVG is built by our own renderer from numbers and escaped text.
          dangerouslySetInnerHTML={{ __html: svg }}
        />
      ) : (
        <p className="p-6 text-center text-sm text-gray-600">
          {t(
            "Add a room on the board to see the drawing. You can write the plan summary once the plan is drawn.",
          )}
        </p>
      )}
      {svg ? (
        <dl
          aria-label={t("Plan figures")}
          className="mt-2 grid grid-cols-2 gap-px overflow-hidden rounded-md border border-gray-200 bg-gray-200 text-center sm:grid-cols-4"
        >
          {summary.map((item) => (
            <div key={item.label} className="bg-white px-2 py-2">
              <dt className="text-[10px] font-semibold uppercase tracking-wide text-gray-500">
                {t(item.label)}
              </dt>
              <dd className="m-0 text-sm font-semibold text-gray-900">
                {item.value}
              </dd>
            </div>
          ))}
        </dl>
      ) : null}
      {svg && onSummaryChange ? (
        <label className="mt-2 block px-1">
          <span className="text-[10px] font-semibold uppercase tracking-wide text-gray-500">
            {t("Plan summary")}
          </span>
          <textarea
            value={document.description ?? ""}
            onChange={(event) => onSummaryChange(event.target.value)}
            maxLength={600}
            rows={3}
            aria-label={t("Plan summary")}
            placeholder={t(
              "Describe the plan in your own words: who it is for, the layout, anything a builder should know.",
            )}
            className="mt-1 w-full rounded-md border border-gray-300 bg-white px-2 py-1 text-sm text-gray-900"
          />
        </label>
      ) : null}
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-gray-600">
        <span>
          {turned
            ? t(
                "Rooms set at an angle are shown square to the sheet here; the board keeps their angle.",
              )
            : t("Doors and windows are drawn where you placed them.")}
        </span>
        <button
          type="button"
          onClick={onEdit}
          className="rounded-md border border-gray-300 px-2 py-1 font-medium text-gray-900 hover:bg-gray-100"
        >
          {t("Back to the board")}
        </button>
      </div>
    </section>
  );
}
