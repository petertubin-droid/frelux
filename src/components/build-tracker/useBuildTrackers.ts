/**
 * The owner's builds, wherever they live: their account when signed in, this
 * device otherwise. Every save says where it went, and a failure is shown, not
 * swallowed.
 */
import { useCallback, useEffect, useState } from "react";
import type { BuildTracker } from "@/lib/build-tracker/build-tracker";
import {
  deleteAccountTracker,
  loadAccountTrackers,
  loadLocalTrackers,
  moveLocalTrackersToAccount,
  removeLocalTracker,
  saveAccountTracker,
  upsertLocalTracker,
} from "@/lib/build-tracker/tracker-store";

export type SaveState = "idle" | "saving" | "saved" | "error";

export function useBuildTrackers(userId: string | null) {
  const [trackers, setTrackers] = useState<BuildTracker[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [deviceCount, setDeviceCount] = useState(0);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    const local = loadLocalTrackers();
    if (!userId) {
      setTrackers(local);
      setDeviceCount(0);
      setLoading(false);
      return;
    }
    try {
      setTrackers(await loadAccountTrackers(userId));
      setDeviceCount(local.length);
    } catch (caught) {
      // The account can't be reached: show what is on this device so the
      // owner can keep recording, and say so.
      setTrackers(local);
      setDeviceCount(0);
      setError(
        `${caught instanceof Error ? caught.message : "Could not reach your account."} Showing the builds saved on this device.`,
      );
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const save = useCallback(
    async (tracker: BuildTracker) => {
      const next = { ...tracker, updatedAt: new Date().toISOString() };
      setTrackers((current) => [
        next,
        ...current.filter((t) => t.id !== next.id),
      ]);
      setSaveState("saving");
      try {
        if (userId) await saveAccountTracker(userId, next);
        else upsertLocalTracker(next);
        setSaveState("saved");
        setError(null);
      } catch (caught) {
        setSaveState("error");
        setError(
          caught instanceof Error
            ? caught.message
            : "The change could not be saved.",
        );
      }
      return next;
    },
    [userId],
  );

  const remove = useCallback(
    async (tracker: BuildTracker) => {
      try {
        if (userId) await deleteAccountTracker(userId, tracker);
        else removeLocalTracker(tracker.id);
        setTrackers((current) => current.filter((t) => t.id !== tracker.id));
        setError(null);
      } catch (caught) {
        setError(
          caught instanceof Error
            ? caught.message
            : "The build could not be deleted.",
        );
      }
    },
    [userId],
  );

  const moveDeviceBuilds = useCallback(async () => {
    if (!userId) return;
    const { moved, failed } = await moveLocalTrackersToAccount(userId);
    await reload();
    if (failed.length)
      setError(
        `${failed.length} ${failed.length === 1 ? "build" : "builds"} could not be moved and ${failed.length === 1 ? "is" : "are"} still on this device. Try again when you are online.`,
      );
    return moved.length;
  }, [userId, reload]);

  return {
    trackers,
    loading,
    error,
    saveState,
    save,
    remove,
    deviceCount,
    moveDeviceBuilds,
    where: userId ? "account" : "device",
  } as const;
}
