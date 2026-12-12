import { describe, expect, it } from "vitest";
import {
  COMMIT_COALESCE_MS,
  createHistory,
  HISTORY_LIMIT,
  historyReducer,
  redoLabel,
  undoLabel,
  type HistoryAction,
  type StudioHistory,
} from "@/lib/plans/studio-history";

const run = (
  state: StudioHistory<number>,
  ...actions: HistoryAction<number>[]
) => actions.reduce(historyReducer<number>, state);

describe("Plan Studio history", () => {
  it("undoes and redoes commits in order, with labels", () => {
    let h = run(
      createHistory(0),
      { type: "commit", value: 1, label: "add room", now: 0 },
      { type: "commit", value: 2, label: "move Bedroom", now: 5000 },
    );
    expect(h.present).toBe(2);
    expect(undoLabel(h)).toBe("move Bedroom");
    h = run(h, { type: "undo" });
    expect(h.present).toBe(1);
    expect(undoLabel(h)).toBe("add room");
    expect(redoLabel(h)).toBe("move Bedroom");
    h = run(h, { type: "undo" });
    expect(h.present).toBe(0);
    expect(undoLabel(h)).toBeNull();
    h = run(h, { type: "undo" });
    expect(h.present).toBe(0);
    h = run(h, { type: "redo" }, { type: "redo" });
    expect(h.present).toBe(2);
    expect(redoLabel(h)).toBeNull();
  });

  it("drops the redo branch when a new edit is made", () => {
    const h = run(
      createHistory(0),
      { type: "commit", value: 1, now: 0 },
      { type: "undo" },
      { type: "commit", value: 5, now: 10_000 },
    );
    expect(h.future).toHaveLength(0);
    expect(h.present).toBe(5);
  });

  it("joins keystrokes in the same field into one step", () => {
    const h = run(
      createHistory(0),
      { type: "commit", value: 1, coalesceKey: "name", now: 0 },
      { type: "commit", value: 2, coalesceKey: "name", now: 200 },
      { type: "commit", value: 3, coalesceKey: "name", now: 400 },
    );
    expect(h.past).toHaveLength(1);
    expect(run(h, { type: "undo" }).present).toBe(0);
  });

  it("starts a new step after the typing pauses or the field changes", () => {
    const h = run(
      createHistory(0),
      { type: "commit", value: 1, coalesceKey: "name", now: 0 },
      {
        type: "commit",
        value: 2,
        coalesceKey: "name",
        now: COMMIT_COALESCE_MS + 1,
      },
      {
        type: "commit",
        value: 3,
        coalesceKey: "width",
        now: COMMIT_COALESCE_MS + 2,
      },
    );
    expect(h.past.map((entry) => entry.value)).toEqual([0, 1, 2]);
  });

  it("does not join typing onto a step that was just undone", () => {
    const h = run(
      createHistory(0),
      { type: "commit", value: 1, coalesceKey: "name", now: 0 },
      { type: "undo" },
      { type: "commit", value: 9, coalesceKey: "name", now: 100 },
    );
    expect(h.past.map((entry) => entry.value)).toEqual([0]);
    expect(run(h, { type: "undo" }).present).toBe(0);
  });

  it("records a whole drag as one step", () => {
    let h = run(createHistory(0), { type: "beginLive" });
    for (let step = 1; step <= 30; step += 1) {
      h = run(h, { type: "live", value: step });
    }
    h = run(h, { type: "endLive", label: "move Kitchen" });
    expect(h.present).toBe(30);
    expect(h.past).toHaveLength(1);
    expect(undoLabel(h)).toBe("move Kitchen");
    expect(run(h, { type: "undo" }).present).toBe(0);
  });

  it("records nothing for a click that did not move anything", () => {
    const h = run(
      createHistory(0),
      { type: "beginLive" },
      { type: "endLive", label: "move Kitchen" },
    );
    expect(h.past).toHaveLength(0);
  });

  it("ignores undo while a drag is under way", () => {
    const h = run(
      createHistory(0),
      { type: "commit", value: 1, now: 0 },
      { type: "beginLive" },
      { type: "live", value: 2 },
      { type: "undo" },
    );
    expect(h.present).toBe(2);
  });

  it("gives the same answer when an updater is replayed", () => {
    // React may run a reducer twice; a pure reducer cannot double-record.
    const start = run(createHistory(0), { type: "commit", value: 1, now: 0 });
    const action: HistoryAction<number> = {
      type: "commit",
      value: (current) => current + 1,
      now: 10_000,
    };
    const once = historyReducer(start, action);
    const twice = historyReducer(start, action);
    expect(once).toEqual(twice);
    expect(once.past).toHaveLength(2);
  });

  it("keeps a bounded history", () => {
    let h = createHistory(0);
    for (let step = 1; step <= HISTORY_LIMIT + 25; step += 1) {
      h = historyReducer(h, { type: "commit", value: step, now: step * 5000 });
    }
    expect(h.past).toHaveLength(HISTORY_LIMIT);
  });

  it("treats a commit that changes nothing as no step", () => {
    const h = run(createHistory(0), {
      type: "commit",
      value: (current) => current,
    });
    expect(h.past).toHaveLength(0);
  });
});
