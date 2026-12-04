import { useEffect, useMemo, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/shadcn/button";
import {
  ROOM_LABELS,
  defaultSchedule,
  newRoom,
  readStoredSchedule,
  rowErrors,
  scheduleTotals,
  writeStoredSchedule,
  type RoomKind,
  type RoomRow,
} from "@/lib/templates/room-schedule";

/**
 * The shared room measurements editor.
 *
 * Every template that is really a set of rooms uses this one editor, so a
 * visitor edits their own house once: room counts, room sizes, wall heights,
 * and which bedrooms have an ensuite. The edits are kept against the template id
 * and applied to the calculator's prefill, which is why the template no longer
 * forces one 4 m by 5 m room on a house that is nothing like it.
 */

const inputClass =
  "mt-1 h-9 w-full rounded-lg border border-border/60 bg-background px-2 text-sm text-foreground outline-none focus:ring-2 focus:ring-ring";
const labelClass =
  "text-[11px] font-semibold uppercase tracking-wide text-muted-foreground";

const KINDS = Object.keys(ROOM_LABELS) as RoomKind[];

export interface RoomScheduleEditorProps {
  templateId: string;
  /** Called with the current totals so a page can show or forward them. */
  onChange?: (totals: ReturnType<typeof scheduleTotals>) => void;
  /** Wall height a new row starts with, metres. */
  defaultWallHeightM?: number;
}

export default function RoomScheduleEditor({
  templateId,
  onChange,
  defaultWallHeightM = 3.0,
}: RoomScheduleEditorProps) {
  const [rows, setRows] = useState<RoomRow[]>(
    () => readStoredSchedule(templateId) ?? defaultSchedule(),
  );

  const totals = useMemo(() => scheduleTotals(rows), [rows]);
  const errors = useMemo(() => rows.flatMap(rowErrors), [rows]);

  useEffect(() => {
    writeStoredSchedule(templateId, rows);
    onChange?.(totals);
    // onChange is a render-time callback; keying on the totals keeps it from
    // firing on every parent render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [templateId, totals]);

  const patch = (id: string, next: Partial<RoomRow>) =>
    setRows((prev) =>
      prev.map((row) => (row.id === id ? { ...row, ...next } : row)),
    );

  const numberField = (
    id: string,
    key: "count" | "lengthM" | "widthM" | "wallHeightM",
    label: string,
    step = 0.1,
  ) => (
    <label className="block">
      <span className={labelClass}>{label}</span>
      <input
        type="number"
        className={inputClass}
        min={key === "count" ? 1 : 0.1}
        step={key === "count" ? 1 : step}
        value={String(rows.find((r) => r.id === id)?.[key] ?? "")}
        onChange={(e) => {
          const value = Number(e.target.value);
          patch(id, { [key]: Number.isFinite(value) ? value : 0 });
        }}
      />
    </label>
  );

  return (
    <section
      aria-labelledby="room-schedule-heading"
      className="mt-6 rounded-xl border border-border bg-card p-4 dark:border-white/10"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2
            id="room-schedule-heading"
            className="text-base font-semibold text-foreground dark:text-primary-foreground"
          >
            Your rooms
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Edit the sizes to match your house. The template opens the
            calculator with these measurements instead of its own example.
          </p>
        </div>
        <div
          className="text-right text-xs text-muted-foreground"
          data-testid="room-totals"
        >
          <p>
            <span className="font-semibold text-foreground">
              {totals.rooms}
            </span>{" "}
            rooms
          </p>
          <p>
            <span className="font-semibold text-foreground">
              {totals.floorAreaM2.toFixed(1)}
            </span>{" "}
            m² floor
          </p>
          <p>
            <span className="font-semibold text-foreground">
              {totals.wallAreaM2.toFixed(1)}
            </span>{" "}
            m² walls
          </p>
          <p>
            <span className="font-semibold text-foreground">
              {totals.toilets}
            </span>{" "}
            toilet{totals.toilets === 1 ? "" : "s"}
          </p>
        </div>
      </div>

      <div className="mt-4 space-y-3">
        {rows.map((row) => (
          <div
            key={row.id}
            className="rounded-lg border border-border/60 p-3 dark:border-white/10"
          >
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-6">
              <label className="col-span-2 block sm:col-span-2">
                <span className={labelClass}>Room</span>
                <select
                  className={inputClass}
                  value={row.kind}
                  onChange={(e) =>
                    patch(row.id, { kind: e.target.value as RoomKind })
                  }
                >
                  {KINDS.map((kind) => (
                    <option key={kind} value={kind}>
                      {ROOM_LABELS[kind]}
                    </option>
                  ))}
                </select>
              </label>
              {numberField(row.id, "count", "Count")}
              {numberField(row.id, "lengthM", "Length (m)")}
              {numberField(row.id, "widthM", "Width (m)")}
              {numberField(row.id, "wallHeightM", "Wall height (m)")}
            </div>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
              <label className="flex items-center gap-2 text-xs text-muted-foreground">
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded border-border"
                  checked={Boolean(row.hasEnsuite)}
                  onChange={(e) =>
                    patch(row.id, { hasEnsuite: e.target.checked })
                  }
                />
                Ensuite toilet in this room
              </label>
              <div className="flex items-center gap-3">
                <span className="text-xs text-muted-foreground">
                  {(row.lengthM * row.widthM * row.count).toFixed(1)} m² floor ·{" "}
                  {(
                    2 *
                    (row.lengthM + row.widthM) *
                    row.wallHeightM *
                    row.count
                  ).toFixed(1)}{" "}
                  m² walls
                </span>
                {rows.length > 1 && (
                  <button
                    type="button"
                    aria-label={`Remove ${ROOM_LABELS[row.kind]}`}
                    className="text-muted-foreground hover:text-destructive"
                    onClick={() =>
                      setRows((prev) => prev.filter((r) => r.id !== row.id))
                    }
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      {errors.length > 0 && (
        <ul className="mt-3 space-y-1 rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-xs text-destructive">
          {errors.map((error) => (
            <li key={error}>{error}</li>
          ))}
        </ul>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        {(
          ["master_bedroom", "bedroom", "toilet", "master_bathroom"] as const
        ).map((kind) => (
          <Button
            key={kind}
            type="button"
            size="sm"
            variant="outline"
            onClick={() =>
              setRows((prev) => [...prev, newRoom(kind, defaultWallHeightM)])
            }
          >
            <Plus className="mr-1 h-3.5 w-3.5" />
            {ROOM_LABELS[kind]}
          </Button>
        ))}
      </div>
    </section>
  );
}
