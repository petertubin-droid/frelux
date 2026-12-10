import { useEffect, useSyncExternalStore } from "react";
import {
  publishedPresetsVersion,
  subscribePublishedPresets,
} from "@/lib/plans/published-presets";
import { loadPublishedPresets } from "@/lib/plans/published-preset-store";

/**
 * Re-render when admin-published plans arrive or change. Returns a version
 * number to put in a memo's dependencies so plan lists recompute.
 */
export function usePublishedPlanPresets(): number {
  useEffect(() => {
    void loadPublishedPresets();
  }, []);
  return useSyncExternalStore(
    subscribePublishedPresets,
    publishedPresetsVersion,
    publishedPresetsVersion,
  );
}
