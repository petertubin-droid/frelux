/**
 * Admin: Plan Studio.
 *
 * The drafting board is the surface a visitor draws a plan on, so its height,
 * the size it opens at, autosave and the guided tour are the owner's call, not
 * a hardcoded class list. Everything on this page is written to
 * `site_settings.plan_studio_settings` through
 * src/lib/plans/plan-studio-settings.ts, which every visitor's studio reads:
 *
 *  - a save is reported only once the database returned the row, so "Saved"
 *    means saved for the site, not for this browser;
 *  - a height outside the drawable range is refused here, before it is sent,
 *    and clamped again by the module if a stale form sends it anyway;
 *  - when the migration has not been applied the page says so and keeps the
 *    studio on its shipped board.
 */
import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, Info, RotateCcw, Save } from "lucide-react";

import {
  AdminButton,
  AdminCard,
  AdminField,
  AdminHeader,
  AdminInput,
  AdminSelect,
  StateMessage,
  Toggle,
} from "@/components/admin/AdminUi";
import {
  BOARD_HEIGHTS,
  type BoardHeights,
  type BoardSize,
} from "@/lib/plans/board-view";
import {
  BOARD_HEIGHT_LIMITS,
  BOARD_SIZE_CHOICES,
  BOARD_SIZE_NAMES,
  DEFAULT_PLAN_STUDIO_SETTINGS,
  usePlanStudioSettings,
  validateBoardHeights,
} from "@/lib/plans/plan-studio-settings";

const SCREENS = ["phone", "desktop"] as const;
type Screen = (typeof SCREENS)[number];

const SCREEN_NAMES: Record<Screen, string> = {
  phone: "Phone",
  desktop: "Laptop and desktop",
};

export default function AdminPlanStudio() {
  const planStudio = usePlanStudioSettings();

  const [heights, setHeights] = useState<BoardHeights>(
    DEFAULT_PLAN_STUDIO_SETTINGS.boardHeights,
  );
  const [defaultBoardSize, setDefaultBoardSize] = useState<BoardSize>(
    DEFAULT_PLAN_STUDIO_SETTINGS.defaultBoardSize,
  );
  const [autosaveEnabled, setAutosaveEnabled] = useState(
    DEFAULT_PLAN_STUDIO_SETTINGS.autosaveEnabled,
  );
  const [tutorialEnabled, setTutorialEnabled] = useState(
    DEFAULT_PLAN_STUDIO_SETTINGS.tutorialEnabled,
  );
  /** Edits in progress are never overwritten by a late read of the row. */
  const [dirty, setDirty] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<number | null>(null);

  /**
   * True once the form holds the site's values. Until then the loading state
   * shows, so the shipped defaults never flash up as if they were the site's.
   */
  const [synced, setSynced] = useState(false);

  useEffect(() => {
    if (!planStudio.loaded || dirty) return;
    setSynced(true);
    setHeights(planStudio.boardHeights);
    setDefaultBoardSize(planStudio.defaultBoardSize);
    setAutosaveEnabled(planStudio.autosaveEnabled);
    setTutorialEnabled(planStudio.tutorialEnabled);
  }, [
    planStudio.loaded,
    planStudio.boardHeights,
    planStudio.defaultBoardSize,
    planStudio.autosaveEnabled,
    planStudio.tutorialEnabled,
    dirty,
  ]);

  const defaultSizeOptions = useMemo(
    () =>
      BOARD_SIZE_CHOICES.map((size) => ({
        value: size,
        label: `${BOARD_SIZE_NAMES[size]} (${heights[size].phone} px phone, ${heights[size].desktop} px desktop)`,
      })),
    [heights],
  );

  function setHeight(size: BoardSize, screen: Screen, value: number) {
    setDirty(true);
    setFormError(null);
    setHeights((current) => ({
      ...current,
      [size]: { ...current[size], [screen]: value },
    }));
  }

  async function save() {
    const invalid = validateBoardHeights(heights);
    if (invalid) {
      setFormError(invalid);
      return;
    }
    setFormError(null);
    const result = await planStudio.updatePlanStudioSettings({
      boardHeights: heights,
      defaultBoardSize,
      autosaveEnabled,
      tutorialEnabled,
    });
    if (result.ok) {
      setDirty(false);
      setSavedAt(Date.now());
    }
  }

  function resetToShipped() {
    setDirty(true);
    setFormError(null);
    setSavedAt(null);
    setHeights(DEFAULT_PLAN_STUDIO_SETTINGS.boardHeights);
    setDefaultBoardSize(DEFAULT_PLAN_STUDIO_SETTINGS.defaultBoardSize);
    setAutosaveEnabled(DEFAULT_PLAN_STUDIO_SETTINGS.autosaveEnabled);
    setTutorialEnabled(DEFAULT_PLAN_STUDIO_SETTINGS.tutorialEnabled);
  }

  if (!planStudio.loaded || !synced) {
    return (
      <div className="p-4 sm:p-6">
        <AdminHeader
          title="Plan Studio"
          subtitle="The drafting board every visitor draws a plan on."
        />
        <StateMessage
          type="loading"
          title="Reading the Plan Studio settings"
          message="Fetching the board heights and switches the site is using."
        />
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6">
      <AdminHeader
        title="Plan Studio"
        subtitle="The drafting board every visitor draws a plan on. These values are read by the studio itself, so a save here changes what visitors get."
      />

      {planStudio.columnMissing && (
        <div
          role="alert"
          data-testid="plan-studio-column-missing"
          className="mb-5 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-800 dark:text-amber-200"
        >
          This database has not run the Plan Studio settings migration yet, so
          nothing here can be saved for visitors. Apply the latest migrations,
          then save again.
        </div>
      )}

      <div className="grid gap-5">
        <AdminCard>
          <h2 className="font-display text-lg font-semibold tracking-tight">
            Board height
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            How tall the drawing board is, in pixels. Compact is the strip used
            while numbers are typed, Standard is for drawing, and Tall shows a
            whole footprint. A rotated phone always gets the full screen, and a
            tall phone still caps the laptop board at 600 px.
          </p>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            {BOARD_SIZE_CHOICES.map((size) => (
              <div key={size} className="rounded-lg border border-border/60 p-3">
                <p className="text-[13px] font-semibold tracking-wide text-foreground">
                  {BOARD_SIZE_NAMES[size]}
                </p>
                <div className="mt-3 grid gap-3">
                  {SCREENS.map((screen) => (
                    <AdminField
                      key={screen}
                      label={SCREEN_NAMES[screen]}
                      hint={`${BOARD_HEIGHT_LIMITS[screen].min} to ${BOARD_HEIGHT_LIMITS[screen].max} px`}
                    >
                      <AdminInput
                        type="number"
                        min={BOARD_HEIGHT_LIMITS[screen].min}
                        max={BOARD_HEIGHT_LIMITS[screen].max}
                        step={10}
                        value={heights[size][screen]}
                        aria-label={`${BOARD_SIZE_NAMES[size]} board height on a ${SCREEN_NAMES[screen].toLowerCase()}, in pixels`}
                        onChange={(event) =>
                          setHeight(size, screen, Number(event.target.value))
                        }
                      />
                    </AdminField>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </AdminCard>

        <AdminCard>
          <h2 className="font-display text-lg font-semibold tracking-tight">
            Defaults and switches
          </h2>
          <div className="mt-4 grid gap-5">
            <AdminField
              label="Board size a new visitor opens at"
              hint="A visitor who has already chosen a size on their own device keeps it."
            >
              <AdminSelect
                value={defaultBoardSize}
                aria-label="Board size a new visitor opens at"
                data-testid="default-board-size"
                onChange={(event) => {
                  setDirty(true);
                  setSavedAt(null);
                  setDefaultBoardSize(event.target.value as BoardSize);
                }}
              >
                {defaultSizeOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </AdminSelect>
            </AdminField>

            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[13px] font-semibold tracking-wide text-foreground">
                  Autosave drafts
                </p>
                <p className="mt-0.5 max-w-xl text-sm text-muted-foreground">
                  Keep the plan in the visitor's browser while it is being
                  drawn, so a refresh does not lose the work. Off, the studio
                  only saves when the visitor asks it to.
                </p>
              </div>
              <Toggle
                checked={autosaveEnabled}
                srLabel="Autosave drafts"
                onChange={(next) => {
                  setDirty(true);
                  setSavedAt(null);
                  setAutosaveEnabled(next);
                }}
              />
            </div>

            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[13px] font-semibold tracking-wide text-foreground">
                  Offer the guided tour
                </p>
                <p className="mt-0.5 max-w-xl text-sm text-muted-foreground">
                  Invite a first-time visitor to the two-minute tour. Off, the
                  tour is still reachable from the studio and from a
                  ?tutorial=1 link.
                </p>
              </div>
              <Toggle
                checked={tutorialEnabled}
                srLabel="Offer the guided tour"
                onChange={(next) => {
                  setDirty(true);
                  setSavedAt(null);
                  setTutorialEnabled(next);
                }}
              />
            </div>
          </div>
        </AdminCard>
      </div>

      {(formError || planStudio.saveError) && (
        <div
          role="alert"
          data-testid="plan-studio-save-error"
          className="mt-5 rounded-lg border border-red-500/25 bg-red-500/10 p-3 text-sm text-red-700 dark:text-red-300"
        >
          {formError ?? planStudio.saveError}
        </div>
      )}

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <AdminButton
          onClick={() => void save()}
          loading={planStudio.saving}
          disabled={planStudio.columnMissing}
          icon={Save}
        >
          Save Plan Studio settings
        </AdminButton>
        <AdminButton
          variant="secondary"
          onClick={resetToShipped}
          icon={RotateCcw}
        >
          Reset to shipped defaults
        </AdminButton>
        {savedAt !== null && !dirty && (
          <span
            data-testid="plan-studio-saved"
            className="inline-flex items-center gap-1.5 text-sm text-emerald-600 dark:text-emerald-400"
          >
            <CheckCircle2 className="h-4 w-4" aria-hidden />
            Saved for every visitor
          </span>
        )}
        {dirty && (
          <span className="text-sm text-muted-foreground">
            Unsaved changes
          </span>
        )}
      </div>

      <p className="mt-4 flex items-start gap-2 text-xs text-muted-foreground">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
        Shipped board: compact {BOARD_HEIGHTS.compact.phone}/
        {BOARD_HEIGHTS.compact.desktop}, standard {BOARD_HEIGHTS.standard.phone}/
        {BOARD_HEIGHTS.standard.desktop}, tall {BOARD_HEIGHTS.tall.phone}/
        {BOARD_HEIGHTS.tall.desktop} px (phone/desktop).
      </p>
    </div>
  );
}
