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
  async (_userId: string, document: PresetDocument) => ({
    id: "preset-new",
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
  saveAccountPreset: (userId: string, document: PresetDocument) =>
    saveAccountPreset(userId, document),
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
});
