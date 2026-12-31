/**
 * The owner's builds, wherever they live: their account when signed in, this
 * device otherwise. Every save says where it went, and a failure is shown, not
 * swallowed.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import type { BuildTracker } from "@/lib/build-tracker/build-tracker";
import {
  deleteAccountTracker,
  loadAccountTrackers,
  loadLocalTrackers,
  moveLocalTrackersToAccount,
  removeLocalTracker,
  saveAccountTracker,
  TrackerConflictError,
  upsertLocalTracker,
} from "@/lib/build-tracker/tracker-store";

export type SaveState = "idle" | "saving" | "saved" | "error";

export function useBuildTrackers(userId: string | null) {
  const [trackers, setTrackers] = useState<BuildTracker[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [deviceCount, setDeviceCount] = useState(0);
  /** The account version of each build this tab last loaded or saved. */
  const versions = useRef(new Map<string, string>());
  /** Saves run one after another, so each starts from the last one's version. */
  const queue = useRef<Promise<unknown>>(Promise.resolve());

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
      const account = await loadAccountTrackers(userId);
      versions.current = new Map(account.map((t) => [t.id, t.updatedAt]));
      setTrackers(account);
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
      const run = queue.current.then(async () => {
        try {
          if (userId) {
            await saveAccountTracker(
              userId,
              next,
              versions.current.get(next.id),
            );
            versions.current.set(next.id, next.updatedAt);
          } else upsertLocalTracker(next);
          setSaveState("saved");
          setError(null);
        } catch (caught) {
          setSaveState("error");
          if (caught instanceof TrackerConflictError) {
            // Someone else's save won. Show theirs, never ours on top of it.
            await reload();
            setError(caught.message);
            return;
          }
          setError(
            caught instanceof Error
              ? caught.message
              : "The change could not be saved.",
          );
        }
      });
      queue.current = run;
      await run;
      return next;
    },
    [userId, reload],
  );

  const remove = useCallback(
    async (tracker: BuildTracker) => {
      try {
        if (userId) {
          await deleteAccountTracker(userId, tracker);
          versions.current.delete(tracker.id);
        } else removeLocalTracker(tracker.id);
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
