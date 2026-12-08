/**
 * The account library's pure part: the mapping between a saved row and the
 * drawing the page opens, and the columns a save writes.
 *
 * The database half is proved outside vitest, because the test setup mocks the
 * Supabase client. What is proved here is that a row cannot lose the facts a list
 * shows, and that those facts are derived from the drawing rather than typed in.
 */
import { describe, expect, it } from "vitest";

import {
  presetRowFor,
  toAccountPreset,
  type AccountPresetRow,
} from "../preset-library";
import { emptyPreset, type PresetDocument } from "../preset-document";

const document: PresetDocument = {
  ...emptyPreset("  Two storey house  "),
  typeKey: "wa-4br-duplex",
  description: "A duplex drawn in the studio",
  storeys: 2,
  rooms: [
    {
      id: "a",
      name: "Living",
      spaceType: "living_room",
      x: 0,
      y: 0,
      w: 5,
      h: 4,
      ceilingM: 3,
      doors: 1,
      windows: 1,
      floor: 0,
    },
    {
      id: "b",
      name: "Bed",
      spaceType: "bedroom",
      x: 0,
      y: 0,
      w: 4,
      h: 4,
      ceilingM: 3,
      doors: 1,
      windows: 1,
      floor: 1,
    },
  ],
};

describe("account presets: what a save writes", () => {
  it("derives the list columns from the drawing", () => {
    const row = presetRowFor("user-1", document);
    expect(row.user_id).toBe("user-1");
    expect(row.name).toBe("Two storey house");
    expect(row.type_key).toBe("wa-4br-duplex");
    expect(row.floors).toBe(2);
    // The drawing itself is stored whole, so nothing is reconstructed on load.
    expect(row.document).toBe(document);
  });

  it("never writes a blank name", () => {
    const unnamed = { ...document, name: "   " };
    expect(presetRowFor("user-1", unnamed).name).toBe("Untitled plan");
  });

  it("counts the floors that are drawn, not the ones claimed", () => {
    const claimed = { ...document, storeys: 5 };
    expect(presetRowFor("user-1", claimed).floors).toBe(2);
  });
});

describe("account presets: what a load reads", () => {
  const row: AccountPresetRow = {
    id: "preset-1",
    user_id: "user-1",
    name: "Two storey house",
    description: "",
    type_key: null,
    floors: 2,
    document,
    created_at: "2026-12-08T08:00:00.000Z",
    updated_at: "2026-12-08T09:30:00.000Z",
  };

  it("carries the drawing and the facts a list shows", () => {
    const preset = toAccountPreset(row);
    expect(preset.id).toBe("preset-1");
    expect(preset.name).toBe("Two storey house");
    expect(preset.floors).toBe(2);
    expect(preset.document).toBe(document);
    expect(preset.updatedAt).toBe("2026-12-08T09:30:00.000Z");
  });

  it("fills the gaps a null column leaves rather than printing null", () => {
    const preset = toAccountPreset({ ...row, description: null as never });
    expect(preset.description).toBe("");
    expect(preset.typeKey).toBeNull();
  });

  it("survives a row saved before floors were counted", () => {
    const legacy = toAccountPreset({ ...row, floors: undefined as never });
    expect(legacy.floors).toBe(1);
  });
});
