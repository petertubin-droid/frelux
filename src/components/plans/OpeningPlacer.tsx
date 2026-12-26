/**
 * Tap a wall, then say what goes there: door or window, its style and size.
 *
 * The board marks the tapped point; this card names where it is ("Bedroom 1,
 * south wall, 1.25 m from the west corner"), offers the styles and the usual
 * sizes for the market, and places the opening centred on the tap. A choice
 * that cannot be built there is refused with the reason, and the plan is left
 * as it was.
 */
import { useEffect, useMemo, useState } from "react";
import { useLanguage } from "@/lib/i18n";
import { fill } from "@/lib/diaspora/display";
import { AppWindow, DoorOpen, X } from "lucide-react";
import { DraftNumberField } from "@/components/plans/DraftNumberField";
import { smallButton, unitsFor } from "@/components/plans/WallInspector";
import {
  openingDefaultsForMarket,
  type OpeningCategory,
} from "@/lib/estimation/openings";
import {
  STYLE_MIN_WIDTH_MM,
  styleDefaultWidthMm,
  styleOptionsFor,
  type OpeningStyle,
} from "@/lib/plans/opening-styles";
import { OPENING_WALL_START_CORNER } from "@/lib/plans/opening-position";
import type { PresetDocument } from "@/lib/plans/preset-document";
import {
  placeOpeningAtPick,
  type OpeningAtPickResult,
  type WallPointPick,
} from "@/lib/plans/wall-pick";
import type { UnitSystem } from "@/lib/international/units-display";

const DOOR_WIDTHS_MM = [700, 750, 800, 900, 1200, 1500, 1800, 2400];
const WINDOW_WIDTHS_MM = [600, 900, 1200, 1500, 1800, 2400];

const CATEGORY_LABELS: Record<OpeningCategory, string> = {
  window: "Window",
  internal_door: "Door",
  entrance_door: "Entrance door",
};

export interface OpeningPlacerProps {
  pick: WallPointPick;
  document: PresetDocument;
  marketCode?: string | null;
  unitSystem?: UnitSystem;
  formatLength?: (metres: number) => string;
  onPlace: (
    result: Extract<OpeningAtPickResult, { ok: true }>,
    label: string,
  ) => void;
  onCancel: () => void;
}

export function OpeningPlacer({
  pick,
  document,
  marketCode,
  unitSystem = "metric",
  formatLength = (m) => `${m.toFixed(2)} m`,
  onPlace,
  onCancel,
}: OpeningPlacerProps) {
  const { t } = useLanguage();
  const u = unitsFor(unitSystem);
  const defaults = openingDefaultsForMarket(
    marketCode ?? document.marketCode ?? null,
  );
  const categories: OpeningCategory[] =
    pick.kind === "room"
      ? ["window", "internal_door", "entrance_door"]
      : ["window", "internal_door"];
  const [category, setCategory] = useState<OpeningCategory>("window");
  const [style, setStyle] = useState<OpeningStyle>("casement");
  const [widthMm, setWidthMm] = useState(defaults.window.widthMm);
  const [heightMm, setHeightMm] = useState(defaults.window.heightMm);
  const [sillMm, setSillMm] = useState(900);
  const [reason, setReason] = useState<string | null>(null);

  // A new tap starts a fresh message but keeps the choice, so a row of the
  // same window goes in one tap after another.
  useEffect(() => setReason(null), [pick]);

  const choose = (next: OpeningCategory) => {
    const nextStyle: OpeningStyle = next === "window" ? "casement" : "single";
    setCategory(next);
    setStyle(nextStyle);
    setWidthMm(defaults[next].widthMm);
    setHeightMm(defaults[next].heightMm);
    setReason(null);
  };
  const chooseStyle = (next: OpeningStyle) => {
    setStyle(next);
    setWidthMm((current) => {
      const min =
        STYLE_MIN_WIDTH_MM[
          `${category === "window" ? "window" : "door"}:${next}`
        ] ?? 300;
      if (current >= min) return current;
      return Math.max(
        min,
        styleDefaultWidthMm(
          next,
          category,
          marketCode,
          defaults[category].widthMm,
        ),
      );
    });
    setReason(null);
  };

  const widths = useMemo(() => {
    const min =
      STYLE_MIN_WIDTH_MM[
        `${category === "window" ? "window" : "door"}:${style}`
      ] ?? 300;
    const list = category === "window" ? WINDOW_WIDTHS_MM : DOOR_WIDTHS_MM;
    return Array.from(new Set([defaults[category].widthMm, ...list]))
      .filter((mm) => mm >= min && mm <= pick.wallLengthMm)
      .sort((a, b) => a - b);
  }, [category, style, defaults, pick.wallLengthMm]);

  const where = (() => {
    const at = formatLength(pick.offsetMm / 1000);
    if (pick.kind === "room") {
      const room = document.rooms.find((entry) => entry.id === pick.roomId);
      return fill(t("{room}, {wall} wall · {at} from the {corner}"), {
        room: room?.name ?? t("Room"),
        wall: t(pick.wall),
        at,
        corner: t(OPENING_WALL_START_CORNER[pick.wall]),
      });
    }
    return fill(t("Hand-drawn wall · {at} from its start ({length} long)"), {
      at,
      length: formatLength(pick.wallLengthMm / 1000),
    });
  })();

  const shortValue = (mm: number) =>
    Math.round(u.toShort(mm) * 10 ** u.shortDecimals) / 10 ** u.shortDecimals;

  const place = () => {
    const result = placeOpeningAtPick(
      document,
      pick,
      {
        category,
        style,
        widthMm,
        heightMm,
        ...(category === "window" ? { sillMm } : {}),
      },
      marketCode,
    );
    if (!result.ok) {
      setReason(t(result.reason));
      return;
    }
    const noun = category === "window" ? "window" : "door";
    onPlace(result, `place ${noun}`);
  };

  return (
    <section
      data-opening-placer={pick.kind}
      aria-label={t("Place a door or window")}
      className="rounded-lg border border-sky-300 bg-card p-3 shadow-md dark:border-sky-800"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-sm font-semibold">{t("Place a door or window")}</p>
          <p
            data-opening-placer-where
            className="text-xs text-muted-foreground"
          >
            {where}
          </p>
        </div>
        <button
          type="button"
          aria-label={t("Close the door and window placer")}
          className="rounded-md p-1 hover:bg-muted"
          onClick={onCancel}
        >
          <X className="h-4 w-4" aria-hidden />
        </button>
      </div>

      <div
        role="radiogroup"
        aria-label={t("What goes here")}
        className="mt-2 flex flex-wrap gap-1"
      >
        {categories.map((entry) => {
          const Icon = entry === "window" ? AppWindow : DoorOpen;
          const on = entry === category;
          return (
            <button
              key={entry}
              type="button"
              role="radio"
              aria-checked={on}
              className={`${smallButton} ${on ? "border-primary bg-primary/10 text-primary" : ""}`}
              onClick={() => choose(entry)}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden />
              {t(CATEGORY_LABELS[entry])}
            </button>
          );
        })}
      </div>

      <label className="mt-2 block">
        <span className="text-xs uppercase tracking-wide text-muted-foreground">
          {t("Type")}
        </span>
        <select
          aria-label={category === "window" ? t("Window type") : t("Door type")}
          className="mt-0.5 block w-full rounded-md border border-border bg-background px-2 py-1 text-sm"
          value={style}
          onChange={(event) => chooseStyle(event.target.value as OpeningStyle)}
        >
          {styleOptionsFor(category).map((option) => (
            <option key={option.value} value={option.value}>
              {t(option.label)}
            </option>
          ))}
        </select>
      </label>

      <p className="mt-2 text-xs uppercase tracking-wide text-muted-foreground">
        {t("Width")}
      </p>
      <div
        className="mt-0.5 flex flex-wrap gap-1"
        role="group"
        aria-label={t("Common widths")}
      >
        {widths.map((mm) => (
          <button
            key={mm}
            type="button"
            aria-pressed={mm === widthMm}
            className={`${smallButton} px-1.5 py-0.5 ${mm === widthMm ? "border-primary text-primary" : ""}`}
            onClick={() => {
              setWidthMm(mm);
              setReason(null);
            }}
          >
            {unitSystem === "imperial" ? `${shortValue(mm)} in` : `${mm} mm`}
          </button>
        ))}
      </div>
      <div className="mt-2 grid grid-cols-3 gap-2">
        <label className="block">
          <span className="text-[11px] uppercase tracking-wide text-muted-foreground">
            {t("Width")} ({u.short})
          </span>
          <DraftNumberField
            aria-label={t("Opening width")}
            value={shortValue(widthMm)}
            min={shortValue(300)}
            max={shortValue(Math.max(300, pick.wallLengthMm))}
            step={u.shortStep}
            decimals={u.shortDecimals}
            onCommit={(typed) => {
              setWidthMm(Math.round(u.fromShort(typed)));
              setReason(null);
            }}
          />
        </label>
        <label className="block">
          <span className="text-[11px] uppercase tracking-wide text-muted-foreground">
            {t("Height")} ({u.short})
          </span>
          <DraftNumberField
            aria-label={t("Opening height")}
            value={shortValue(heightMm)}
            min={shortValue(300)}
            max={shortValue(3000)}
            step={u.shortStep}
            decimals={u.shortDecimals}
            onCommit={(typed) => {
              setHeightMm(Math.round(u.fromShort(typed)));
              setReason(null);
            }}
          />
        </label>
        {category === "window" && (
          <label className="block">
            <span className="text-[11px] uppercase tracking-wide text-muted-foreground">
              {t("Sill")} ({u.short})
            </span>
            <DraftNumberField
              aria-label={t("Sill height")}
              value={shortValue(sillMm)}
              min={0}
              max={shortValue(2400)}
              step={u.shortStep}
              decimals={u.shortDecimals}
              onCommit={(typed) => {
                setSillMm(Math.round(u.fromShort(typed)));
                setReason(null);
              }}
            />
          </label>
        )}
      </div>

      {reason && (
        <p role="alert" className="mt-2 text-xs font-medium text-destructive">
          {reason}
        </p>
      )}
      <div className="mt-3 flex gap-1">
        <button
          type="button"
          className={`${smallButton} border-primary bg-primary text-primary-foreground hover:bg-primary/90`}
          onClick={place}
        >
          {category === "window"
            ? t("Place window here")
            : t("Place door here")}
        </button>
        <button type="button" className={smallButton} onClick={onCancel}>
          {t("Cancel")}
        </button>
      </div>
    </section>
  );
}
