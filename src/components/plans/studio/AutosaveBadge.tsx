/**
 * The "Autosaved" note beside the board. Its state lives in a small store of
 * its own rather than in Plan Studio, so saving a draft after an edit redraws
 * only this note: an edit still draws the studio once (see
 * PlanStudio.redraws.test.tsx), and the autosave's "saving" then "saved"
 * updates never draw it again.
 */
import { useRef, useSyncExternalStore } from "react";
import { formatAutosaveTime } from "@/lib/plans/studio-autosave";

export interface AutosaveState {
  kind: "idle" | "saving" | "saved" | "error";
  savedAt: string;
}

export interface AutosaveStore {
  get: () => AutosaveState;
  set: (
    next: AutosaveState | ((current: AutosaveState) => AutosaveState),
  ) => void;
  subscribe: (listener: () => void) => () => void;
}

export function createAutosaveStore(): AutosaveStore {
  let state: AutosaveState = { kind: "idle", savedAt: "" };
  const listeners = new Set<() => void>();
  return {
    get: () => state,
    set: (next) => {
      const value = typeof next === "function" ? next(state) : next;
      if (value === state) return;
      if (value.kind === state.kind && value.savedAt === state.savedAt) return;
      state = value;
      for (const listener of listeners) listener();
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

/** One store for the life of the component that owns it. */
export function useAutosaveStore(): AutosaveStore {
  const ref = useRef<AutosaveStore | null>(null);
  if (ref.current === null) ref.current = createAutosaveStore();
  return ref.current;
}

export function AutosaveBadge({ store }: { store: AutosaveStore }) {
  const autosaveState = useSyncExternalStore(
    store.subscribe,
    store.get,
    store.get,
  );
  if (autosaveState.kind === "idle") return null;
  const when = formatAutosaveTime(autosaveState.savedAt);
  return (
    <span
      data-testid="studio-autosave-state"
      data-autosave-state={autosaveState.kind}
      title={
        autosaveState.kind === "saved"
          ? autosaveState.savedAt
            ? `Draft automatically saved in this browser at ${when}`
            : "Draft automatically saved in this browser"
          : autosaveState.kind === "saving"
            ? "Saving draft in this browser"
            : "Automatic browser save is unavailable or storage is full"
      }
      className={`hidden shrink-0 text-[11px] font-medium lg:inline ${
        autosaveState.kind === "error"
          ? "text-amber-300"
          : "text-muted-foreground"
      }`}
    >
      {autosaveState.kind === "saved"
        ? `Autosaved${when ? ` ${when}` : ""}`
        : autosaveState.kind === "saving"
          ? "Autosaving…"
          : "Autosave off"}
    </span>
  );
}
