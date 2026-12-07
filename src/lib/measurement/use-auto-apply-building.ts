/**
 * Push the shared building into a page that keeps its own dimensions.
 *
 * Several calculators hold length and width in local state, so a plan chosen in
 * the shared bar filled the building and left the page waiting for a "Use
 * measured" click. That is not the one-click hydration the plan promises. This
 * applies the building whenever it changes, and once on mount, and stays out of
 * the way while the visitor types: it fires on a change of building, never on a
 * change of the page's own fields.
 */

import { useEffect, useRef } from "react";
import { useBuildingSize } from "./building-size-context";
import type { AppliedBuilding } from "./building-schedule";

/** Identity of a building, stable across re-renders of the same schedule. */
export function buildingSignature(building: AppliedBuilding | null): string | null {
  if (!building) return null;
  const { floorAreaM2, netWallAreaM2, wallRunM } = building.totals;
  return [
    building.label,
    building.unit,
    building.schedule.rooms.length,
    floorAreaM2.toFixed(2),
    netWallAreaM2.toFixed(2),
    wallRunM.toFixed(2),
  ].join("|");
}

export function useAutoApplyBuilding(
  apply: (building: AppliedBuilding) => void,
  options: { enabled?: boolean } = {},
) {
  const { building } = useBuildingSize();
  const enabled = options.enabled ?? true;
  const signature = buildingSignature(building);
  const applied = useRef<string | null>(null);
  const applyRef = useRef(apply);
  applyRef.current = apply;

  useEffect(() => {
    if (!enabled || !building || !signature) return;
    if (applied.current === signature) return;
    applied.current = signature;
    applyRef.current(building);
  }, [building, enabled, signature]);
}
