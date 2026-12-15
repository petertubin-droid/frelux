/**
 * The account library on the page, with an in-memory account.
 *
 * Vitest mocks the Supabase client, so a real round trip cannot be proved here.
 * What is proved is the page's half of it: a signed-in owner sees their presets,
 * opening one puts that drawing on the board, saving writes through the library
 * module, and deleting removes it. The library module itself is mocked, so a
 * failure here is a page failure rather than a network one.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

import PlanStudio from "./PlanStudio";
import { BuildingSizeProvider } from "@/lib/measurement/building-size-context";
import { emptyPreset, type PresetDocument } from "@/lib/plans/preset-document";

vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));
vi.mock("@/lib/international/market-context", () => ({
  useMarket: () => ({
    market: { marketCode: "NG", currencyCode: "NGN" },
    marketCode: "NG",
  }),
  useSeoOfferCurrency: () => "NGN",
  useProjectLocationCurrency: () => ({
    projectCurrencyCode: "NGN",
    projectCurrencySymbol: "₦",
  }),
}));

vi.mock("@/lib/auth", () => ({
  useAuthSafe: () => ({ user: { id: "user-1", email: "owner@example.com" } }),
}));

const saved: PresetDocument = {
  ...emptyPreset("Account duplex"),
  storeys: 1,
  rooms: [
    {
      id: "living",
      name: "Living",
      spaceType: "living_room",
      x: 0,
      y: 0,
      w: 6,
      h: 5,
      ceilingM: 3,
      doors: 1,
      windows: 2,
      floor: 0,
    },
  ],
};

const saveAccountPreset = vi.fn(
  async (
    _userId: string,
    document: PresetDocument,
    existingId?: string | null,
  ) => ({
    id: existingId ?? "preset-new",
    name: document.name,
    description: "",
    typeKey: null,
    floors: 1,
    document,
    updatedAt: new Date().toISOString(),
  }),
);

const deleteAccountPreset = vi.fn(async () => undefined);

vi.mock("@/lib/plans/preset-library", () => ({
  accountLibraryAvailable: () => true,
  listAccountPresets: async () => [
    {
      id: "preset-1",
      name: "Account duplex",
      description: "",
      typeKey: null,
      floors: 1,
      document: saved,
      updatedAt: "2026-12-08T09:00:00.000Z",
    },
  ],
  saveAccountPreset: (
    userId: string,
    document: PresetDocument,
    existingId?: string | null,
  ) => saveAccountPreset(userId, document, existingId),
  deleteAccountPreset: () => deleteAccountPreset(),
}));

const renderStudio = () =>
  render(
    <MemoryRouter initialEntries={["/plan-studio"]}>
      <BuildingSizeProvider>
        <PlanStudio />
      </BuildingSizeProvider>
    </MemoryRouter>,
  );

describe("Plan Studio: the account library", () => {
  beforeEach(() => {
    window.localStorage.clear();
    saveAccountPreset.mockClear();
    deleteAccountPreset.mockClear();
  });

  it("lists the presets on the account", async () => {
    renderStudio();
    expect(await screen.findByText("Account duplex")).toBeDefined();
    expect(screen.getByText(/1 floor ·/)).toBeDefined();
  });

  it("opens an account preset onto the board", async () => {
    renderStudio();
    const entry = await screen.findByText("Account duplex");
    fireEvent.click(entry);
    // 6 x 5 m of living room, measured from the loaded drawing.
    expect(screen.getByText(/6\.00 × 5\.00/)).toBeDefined();
    expect(screen.getByText(/30\.00 m² floor/)).toBeDefined();
  });

  it("saves the drawing to the account", async () => {
    renderStudio();
    await screen.findByText("Account duplex");
    fireEvent.click(screen.getByRole("button", { name: /Add room/ }));
    fireEvent.click(screen.getByRole("button", { name: /Save to library/ }));
    await waitFor(() => expect(saveAccountPreset).toHaveBeenCalled());
    expect(saveAccountPreset.mock.calls[0][0]).toBe("user-1");
    // What was written is the drawing on the board, rooms and all.
    expect(saveAccountPreset.mock.calls[0][1].rooms.length).toBe(1);
  });

  it("deletes a preset from the account", async () => {
    renderStudio();
    await screen.findByText("Account duplex");
    fireEvent.click(
      screen.getByRole("button", {
        name: /Delete Account duplex from your library/,
      }),
    );
    await waitFor(() => expect(deleteAccountPreset).toHaveBeenCalled());
    await waitFor(() =>
      expect(screen.queryByText("Account duplex")).toBeNull(),
    );
  });

  const importFile = (document: PresetDocument) => {
    const input = screen.getByLabelText(
      "Import a preset JSON file",
    ) as HTMLInputElement;
    const file = new File([JSON.stringify(document)], "other.json", {
      type: "application/json",
    });
    fireEvent.change(input, { target: { files: [file] } });
  };

  // Regression: opening an account plan and then importing a file made the
  // next save overwrite the account plan with the imported drawing.
  it("forgets the open account preset when another drawing is imported", async () => {
    renderStudio();
    fireEvent.click(await screen.findByText("Account duplex"));
    expect(
      screen.getByRole("button", { name: /Update in library/ }),
    ).toBeDefined();
    importFile({ ...saved, name: "Imported bungalow" });
    await screen.findByText(/Imported "Imported bungalow"/);
    fireEvent.click(screen.getByRole("button", { name: /Save to library/ }));
    await waitFor(() => expect(saveAccountPreset).toHaveBeenCalled());
    // A new preset, not an update of preset-1.
    expect(saveAccountPreset.mock.calls[0][2]).toBeNull();
  });

  // Regression: a save that came back after a different drawing was loaded
  // linked itself to that drawing, so the next save overwrote the first plan.
  it("does not link a late save to a drawing loaded while it ran", async () => {
    let finish: (() => void) | null = null;
    saveAccountPreset.mockImplementationOnce(
      (_userId, document) =>
        new Promise((resolve) => {
          finish = () =>
            resolve({
              id: "preset-late",
              name: document.name,
              description: "",
              typeKey: null,
              floors: 1,
              document,
              updatedAt: new Date().toISOString(),
            });
        }),
    );
    renderStudio();
    await screen.findByText("Account duplex");
    fireEvent.click(screen.getByRole("button", { name: /Add room/ }));
    fireEvent.click(screen.getByRole("button", { name: /Save to library/ }));
    await waitFor(() => expect(finish).not.toBeNull());
    importFile({ ...saved, name: "Second plan" });
    await screen.findByText(/Imported "Second plan"/);
    finish!();
    // Wait for the save to land before reading the button.
    expect(await screen.findByText(/Saved ".*" to your library\./)).toBeDefined();
    expect(
      screen.getByRole("button", { name: /Save to library/ }),
    ).toBeDefined();
    expect(screen.queryByRole("button", { name: /Update in library/ })).toBeNull();
  });

  // Regression: a file the browser could not read left the visitor with no
  // message at all.
  it("says so when an imported file cannot be read", async () => {
    renderStudio();
    await screen.findByText("Account duplex");
    const input = screen.getByLabelText(
      "Import a preset JSON file",
    ) as HTMLInputElement;
    const broken = new File(["{}"], "broken.json");
    Object.defineProperty(broken, "text", {
      value: () => Promise.reject(new Error("unreadable")),
    });
    fireEvent.change(input, { target: { files: [broken] } });
    expect(await screen.findByText(/Import failed/)).toBeDefined();
  });
});
