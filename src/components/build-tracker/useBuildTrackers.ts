/**
 * The owner's builds, wherever they live: their account when signed in, this
 * device otherwise. Every save says where it went, and a failure is shown, not
 * swallowed.
 *
 * Typing a budget or dragging a progress slider goes through `saveSoon`: the
 * page updates at once, and the account write waits for a short pause, so a
 * seven-digit budget is one save rather than seven on a slow connection. A
 * waiting change is written straight away when the page is hidden or closed,
 * the build is deleted, or another change is saved.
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
  StorageFullError,
  TrackerConflictError,
  upsertLocalTracker,
} from "@/lib/build-tracker/tracker-store";
import { useLanguage } from "@/lib/i18n";
import { trackCount, trackText } from "@/lib/build-tracker/track-text";

export type SaveState = "idle" | "saving" | "saved" | "error";

/** How long typing must pause before a change is written to the account. */
export const SAVE_PAUSE_MS = 800;

export function useBuildTrackers(userId: string | null) {
  const { t } = useLanguage();
  const tRef = useRef(t);
  tRef.current = t;
  const tt = useCallback((key: string) => trackText(tRef.current, key), []);
  const [trackers, setTrackers] = useState<BuildTracker[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [deviceCount, setDeviceCount] = useState(0);
  /** The account version of each build this tab last loaded or saved. */
  const versions = useRef(new Map<string, string>());
  /** Saves run one after another, so each starts from the last one's version. */
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  /** Typed changes waiting for a pause, by build. */
  const pending = useRef(
    new Map<
      string,
      { tracker: BuildTracker; timer: ReturnType<typeof setTimeout> }
    >(),
  );

  const errorText = useCallback(
    (caught: unknown, fallback: string) => {
      if (caught instanceof TrackerConflictError)
        return tt("track.err.conflict");
      if (caught instanceof StorageFullError)
        return tt("track.err.storage_full");
      return caught instanceof Error ? caught.message : tt(fallback);
    },
    [tt],
  );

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
        `${errorText(caught, "track.err.unreachable")} ${tt("track.err.showing_device")}`,
      );
    } finally {
      setLoading(false);
    }
  }, [userId, errorText, tt]);

  useEffect(() => {
    void reload();
  }, [reload]);

  /** Write one version of a build, after any write already under way. */
  const write = useCallback(
    (next: BuildTracker) => {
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
          if (!pending.current.size) setSaveState("saved");
          setError(null);
        } catch (caught) {
          setSaveState("error");
          if (caught instanceof TrackerConflictError) {
            // Someone else's save won. Show theirs, never ours on top of it.
            await reload();
            setError(errorText(caught, "track.err.not_saved"));
            return;
          }
          setError(errorText(caught, "track.err.not_saved"));
        }
      });
      queue.current = run;
      return run;
    },
    [userId, reload, errorText],
  );

  const show = useCallback((tracker: BuildTracker) => {
    const next = { ...tracker, updatedAt: new Date().toISOString() };
    setTrackers((current) => [
      next,
      ...current.filter((t) => t.id !== next.id),
    ]);
    setSaveState("saving");
    return next;
  }, []);

  /** Drop a build's waiting change without writing it. */
  const cancelPending = useCallback((id: string) => {
    const waiting = pending.current.get(id);
    if (waiting) clearTimeout(waiting.timer);
    pending.current.delete(id);
  }, []);

  /** Write every waiting change now. */
  const flush = useCallback(() => {
    const waiting = [...pending.current.values()];
    pending.current.clear();
    return Promise.all(
      waiting.map(({ tracker, timer }) => {
        clearTimeout(timer);
        return write(tracker);
      }),
    );
  }, [write]);

  const save = useCallback(
    async (tracker: BuildTracker) => {
      // This change already holds any typed one, so that one need not go too.
      cancelPending(tracker.id);
      const next = show(tracker);
      await write(next);
      return next;
    },
    [write, show, cancelPending],
  );

  const saveSoon = useCallback(
    (tracker: BuildTracker) => {
      // On this device a save is a local write: no network to spare.
      if (!userId) return void save(tracker);
      cancelPending(tracker.id);
      const next = show(tracker);
      const timer = setTimeout(() => {
        pending.current.delete(next.id);
        void write(next);
      }, SAVE_PAUSE_MS);
      pending.current.set(next.id, { tracker: next, timer });
    },
    [userId, save, write, show, cancelPending],
  );

  // A change still waiting is written when the tab is hidden or closed, and
  // when the owner signs in or out (with the account it was typed for).
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === "hidden") void flush();
    };
    const onPageHide = () => void flush();
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", onPageHide);
      void flush();
    };
  }, [flush]);

  const remove = useCallback(
    async (tracker: BuildTracker) => {
      cancelPending(tracker.id);
      try {
        await queue.current;
        if (userId) {
          await deleteAccountTracker(userId, tracker);
          versions.current.delete(tracker.id);
        } else removeLocalTracker(tracker.id);
        setTrackers((current) => current.filter((t) => t.id !== tracker.id));
        setError(null);
      } catch (caught) {
        setError(errorText(caught, "track.err.not_deleted"));
      }
    },
    [userId, errorText, cancelPending],
  );

  const moveDeviceBuilds = useCallback(async () => {
    if (!userId) return;
    await flush();
    const { moved, failed } = await moveLocalTrackersToAccount(userId);
    await reload();
    if (failed.length)
      setError(trackCount(tRef.current, "track.err.not_moved", failed.length));
    return moved.length;
  }, [userId, reload, flush]);

  return {
    trackers,
    loading,
    error,
    saveState,
    save,
    saveSoon,
    flush,
    remove,
    deviceCount,
    moveDeviceBuilds,
    where: userId ? "account" : "device",
  } as const;
}
