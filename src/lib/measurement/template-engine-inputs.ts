/**
 * One building template, read the same way by every whole-building engine.
 *
 * The room-based calculators read a template's rooms through
 * `presetToRoomDrafts` / `createAppliedBuildingFromPreset`. The whole-building
 * engines (Build to Roof, Mathematical Plan Elevation, the inside/outside
 * surface module) need the envelope, storeys, partition run and opening
 * schedule instead. Each page used to map those fields itself, and Build to
 * Roof wrote wall thickness and roof pitch to keys its engine never reads, so a
 * template's values silently fell back to the form defaults. This module is the
 * single mapping; pages spread its result into their own state.
 *
 * Everything comes from `presetFootprint` and the template's rooms. The opening
 * sizes are the market's own defaults (`openingDefaultsForMarket`), so a Texas
 * template opens 30 x 80 in doors and a Lagos one 750 mm doors.
 */

import {
  presetDwellingUnits,
  presetFootprint,
  type BuildingPreset,
  type PresetFootprint,
} from "./building-presets";
import {
  openingDefaultsForMarket,
  type OpeningGroup,
} from "@/lib/estimation/openings";

export interface PresetOpeningCounts {
  windows: number;
  /** Every door the rooms list, entrance doors included. */
  doors: number;
  /** One per dwelling (one for a non-residential building). */
  entranceDoors: number;
  internalDoors: number;
}

/** Copies of a room in the whole building: a flat's rooms repeat per flat. */
function roomCopies(
  preset: BuildingPreset,
  shared: boolean | undefined,
  quantity: number,
) {
  return shared ? quantity : quantity * presetDwellingUnits(preset);
}

/**
 * Opening counts for the whole building, from the rooms' own door and window
 * counts. A room's door is the one into it, so a door is counted once. Each
 * dwelling has one entrance; it is taken from the doors the rooms already list,
 * never added on top, so the total door count is exactly what the rooms say.
 */
export function presetOpeningCounts(
  preset: BuildingPreset,
): PresetOpeningCounts {
  let windows = 0;
  let doors = 0;
  for (const room of preset.rooms) {
    const copies = roomCopies(preset, room.shared, room.quantity);
    windows += Math.max(0, room.windows) * copies;
    doors += Math.max(0, room.doors) * copies;
  }
  const entranceWanted = Math.max(1, presetDwellingUnits(preset));
  const entranceDoors = Math.min(doors, entranceWanted);
  return {
    windows,
    doors,
    entranceDoors,
    internalDoors: doors - entranceDoors,
  };
}

/** The opening schedule of a template at the market's standard sizes. */
export function presetOpeningGroups(
  preset: BuildingPreset,
  marketCode: string | undefined | null,
): OpeningGroup[] {
  const counts = presetOpeningCounts(preset);
  const sizes = openingDefaultsForMarket(marketCode);
  const groups: OpeningGroup[] = [];
  const push = (
    category: OpeningGroup["category"],
    label: string,
    count: number,
  ) => {
    if (count <= 0) return;
    groups.push({
      category,
      label,
      widthMm: sizes[category].widthMm,
      heightMm: sizes[category].heightMm,
      count,
    });
  };
  push("window", "Windows (from template rooms)", counts.windows);
  push(
    "entrance_door",
    "Entrance doors (one per dwelling)",
    counts.entranceDoors,
  );
  push(
    "internal_door",
    "Internal doors (from template rooms)",
    counts.internalDoors,
  );
  return groups;
}

export interface TemplateEngineInputs {
  footprint: PresetFootprint;
  openingGroups: OpeningGroup[];
  openingCounts: PresetOpeningCounts;
}

/** Everything a whole-building engine reads from a template, in metres. */
export function templateEngineInputs(
  preset: BuildingPreset,
  marketCode: string | undefined | null,
): TemplateEngineInputs {
  return {
    footprint: presetFootprint(preset),
    openingGroups: presetOpeningGroups(preset, marketCode),
    openingCounts: presetOpeningCounts(preset),
  };
}

const round = (value: number, dp: number) => {
  const f = 10 ** dp;
  return Math.round(value * f) / f;
};

/**
 * Build to Roof form fields from a template. Lengths are given in the form's
 * unit (`m` or `ft`); opening sizes stay in millimetres, which the engine reads
 * in either unit.
 */
export function presetBuildToRoofPatch(
  preset: BuildingPreset,
  marketCode: string | undefined | null,
  unit: "m" | "ft",
) {
  const { footprint: fp, openingGroups } = templateEngineInputs(
    preset,
    marketCode,
  );
  const k = unit === "ft" ? 1 / 0.3048 : 1;
  return {
    building_type: fp.buildingType,
    number_of_floors: fp.storeys,
    building_length: round(fp.lengthM * k, 2),
    building_width: round(fp.widthM * k, 2),
    floor_to_floor_height: round(fp.wallHeightM * k, 2),
    wall_thickness: round(fp.wallThicknessM * k, 3),
    internal_wall_length: round(fp.internalWallLengthM * k, 1),
    roof_type: fp.roofType,
    roof_pitch_degrees: fp.roofPitchDeg,
    openingGroups,
  };
}

/** Mathematical Plan Elevation fields from a template, in metres. */
export function presetElevationPatch(preset: BuildingPreset) {
  const fp = presetFootprint(preset);
  return {
    building_length: fp.lengthM,
    building_width: fp.widthM,
    storeys: fp.storeys,
    floor_to_floor_height: fp.wallHeightM,
    roof_pitch_deg: fp.roofPitchDeg,
    roof_type: fp.roofType,
    wall_thickness: fp.wallThicknessM,
    internal_wall_length: fp.internalWallLengthM,
    occupancy_type:
      preset.category === "institutional"
        ? ("institutional" as const)
        : preset.residential === false ||
            preset.category === "commercial" ||
            preset.category === "industrial" ||
            preset.category === "hospitality"
          ? ("commercial" as const)
          : ("residential" as const),
  };
}
