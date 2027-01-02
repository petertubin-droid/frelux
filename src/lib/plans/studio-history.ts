/**
 * Plan Studio's undo history, as a pure reducer.
 *
 * The page used to keep the past, the present and the future in three pieces of
 * state and push into one from inside another's updater. React may run an
 * updater twice (StrictMode, a replayed render), and each run pushed again, so a
 * step could be recorded twice or a redo lost. Here one state object holds all
 * three and every transition is a plain function of the previous state, so a
 * replay gives the same answer every time.
 *
 * Each entry carries a short label ("Move Bedroom 1"), so the buttons can say
 * what they will undo or redo rather than leaving the visitor to guess.
 */

export const HISTORY_LIMIT = 250;
/** Keystrokes in the same field within this window are one edit. */
export const COMMIT_COALESCE_MS = 1200;

export interface HistoryEntry<T> {
  value: T;
  /** What the step that left this value changed, read as "Undo <label>". */
  label: string;
}

export interface StudioHistory<T> {
  present: T;
  /** The label of the step that produced `present`. */
  presentLabel: string;
  past: HistoryEntry<T>[];
  future: HistoryEntry<T>[];
  /** The run of typing the last commit belonged to, for coalescing. */
  lastKey: string | null;
  lastAt: number;
  /** The value before a live drag began, or null when no drag is running. */
  liveBase: HistoryEntry<T> | null;
  live: boolean;
}

export type HistoryAction<T> =
  | {
      type: "commit";
      /** The next value, or a pure function of the present one. */
      value: T | ((current: T) => T);
      label?: string;
      coalesceKey?: string;
      now?: number;
    }
  | { type: "beginLive" }
  | { type: "live"; value: T | ((current: T) => T) }
  | { type: "endLive"; label?: string }
  /** A drag let go without an edit: the plan goes back to its pickup state. */
  | { type: "cancelLive" }
  | { type: "undo" }
  | { type: "redo" }
  /**
   * Swap the present for another without an undo step: a blank board taking
   * on the visitor's market once it is known is not an edit to take back.
   */
  | { type: "replace"; value: T };

export function createHistory<T>(present: T): StudioHistory<T> {
  return {
    present,
    presentLabel: "",
    past: [],
    future: [],
    lastKey: null,
    lastAt: 0,
    liveBase: null,
    live: false,
  };
}

const resolve = <T>(value: T | ((current: T) => T), current: T): T =>
  typeof value === "function" ? (value as (current: T) => T)(current) : value;

const push = <T>(entries: HistoryEntry<T>[], entry: HistoryEntry<T>) =>
  [...entries, entry].slice(-HISTORY_LIMIT);

export function historyReducer<T>(
  state: StudioHistory<T>,
  action: HistoryAction<T>,
): StudioHistory<T> {
  switch (action.type) {
    case "commit": {
      const value = resolve(action.value, state.present);
      if (value === state.present) return state;
      const now = action.now ?? Date.now();
      const label = action.label ?? "edit";
      const continues =
        Boolean(action.coalesceKey) &&
        state.lastKey === action.coalesceKey &&
        now - state.lastAt < COMMIT_COALESCE_MS &&
        state.past.length > 0;
      return {
        ...state,
        present: value,
        presentLabel: label,
        past: continues
          ? state.past
          : push(state.past, {
              value: state.present,
              label,
            }),
        future: [],
        lastKey: action.coalesceKey ?? null,
        lastAt: now,
      };
    }
    case "replace":
      return action.value === state.present
        ? state
        : { ...state, present: action.value };
    case "beginLive":
      return { ...state, live: true, liveBase: null, lastKey: null };
    case "live": {
      const value = resolve(action.value, state.present);
      if (value === state.present) return state;
      if (!state.live) {
        return historyReducer(state, { type: "commit", value });
      }
      return {
        ...state,
        present: value,
        liveBase: state.liveBase ?? {
          value: state.present,
          label: state.presentLabel,
        },
      };
    }
    case "endLive": {
      const base = state.liveBase;
      if (!base) return { ...state, live: false, liveBase: null };
      const label = action.label ?? "drag";
      return {
        ...state,
        live: false,
        liveBase: null,
        presentLabel: label,
        past: push(state.past, { value: base.value, label }),
        future: [],
        lastKey: null,
      };
    }
    case "cancelLive": {
      const base = state.liveBase;
      if (!base) return { ...state, live: false, liveBase: null };
      return {
        ...state,
        present: base.value,
        presentLabel: base.label,
        live: false,
        liveBase: null,
        lastKey: null,
      };
    }
    case "undo": {
      if (state.past.length === 0 || state.live) return state;
      const previous = state.past[state.past.length - 1];
      return {
        ...state,
        present: previous.value,
        presentLabel: "",
        past: state.past.slice(0, -1),
        future: [
          { value: state.present, label: previous.label },
          ...state.future,
        ].slice(0, HISTORY_LIMIT),
        lastKey: null,
      };
    }
    case "redo": {
      if (state.future.length === 0 || state.live) return state;
      const [next, ...rest] = state.future;
      return {
        ...state,
        present: next.value,
        presentLabel: next.label,
        past: push(state.past, { value: state.present, label: next.label }),
        future: rest,
        lastKey: null,
      };
    }
    default:
      return state;
  }
}

/** What "Undo" would take back, or null when there is nothing. */
export function undoLabel<T>(state: StudioHistory<T>): string | null {
  return state.past.length ? state.past[state.past.length - 1].label : null;
}

/** What "Redo" would put back, or null when there is nothing. */
export function redoLabel<T>(state: StudioHistory<T>): string | null {
  return state.future.length ? state.future[0].label : null;
}
