/**
 * Building plan presets admin: list, publish rules, unpublish, delete with
 * confirmation, and what the page says when the store fails.
 */
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { PublishedPresetRow } from "@/lib/plans/published-presets";

const listMock = vi.fn<() => Promise<PublishedPresetRow[]>>();
const statusMock = vi.fn<(id: string, s: string) => Promise<void>>();
const deleteMock = vi.fn<(id: string) => Promise<void>>();

vi.mock("@/lib/plans/published-preset-store", () => ({
  listAllPresets: () => listMock(),
  setPresetStatus: (id: string, s: string) => statusMock(id, s),
  deletePreset: (id: string) => deleteMock(id),
}));
// Publishability is the validator's job (tested in lib); here a draft named
// "Unfinished" stands for one with errors.
vi.mock("@/lib/plans/published-presets", async (orig) => ({
  ...(await orig<typeof import("@/lib/plans/published-presets")>()),
  canPublish: (d: { name: string }) => d.name !== "Unfinished",
}));

import AdminPlanPresets from "@/pages/admin/AdminPlanPresets";

function row(p: Partial<PublishedPresetRow>): PublishedPresetRow {
  return {
    id: "p1",
    slug: "three-bed",
    status: "draft",
    type_key: "custom-type",
    tier: "standard",
    variant_label: "A",
    roof_style: "gable",
    name: "Three bed",
    summary: "",
    ceiling_height_m: 3,
    source_image_path: null,
    source_image_url: null,
    rooms: [],
    openings: [],
    floor_area_m2: "120.50",
    wall_area_m2: 0,
    external_wall_m: 0,
    internal_wall_m: 0,
    ...p,
  } as PublishedPresetRow;
}

const LIVE = row({
  id: "live",
  name: "Bungalow",
  status: "published",
  slug: "bungalow-a",
});
const DRAFT = row({ id: "draft", name: "Three bed" });
const BROKEN = row({ id: "broken", name: "Unfinished" });

function renderPage(state?: unknown) {
  return render(
    <MemoryRouter initialEntries={[{ pathname: "/admin/presets", state }]}>
      <AdminPlanPresets />
    </MemoryRouter>,
  );
}
const rowFor = (name: string) =>
  screen.getByRole("link", { name }).closest("tr") as HTMLElement;

beforeEach(() => {
  listMock.mockReset().mockResolvedValue([LIVE, DRAFT, BROKEN]);
  statusMock.mockReset().mockResolvedValue();
  deleteMock.mockReset().mockResolvedValue();
});
afterEach(() => vi.unstubAllGlobals());

describe("AdminPlanPresets", () => {
  it("lists each plan with tier, area and status", async () => {
    renderPage();
    const live = await screen.findByRole("link", { name: "Bungalow" });
    const tr = live.closest("tr") as HTMLElement;
    expect(within(tr).getByText("Standard A")).toBeInTheDocument();
    expect(within(tr).getByText("120.5 m²")).toBeInTheDocument();
    expect(within(tr).getByText("published")).toBeInTheDocument();
    expect(within(tr).getByRole("link", { name: "View" })).toHaveAttribute(
      "href",
      "/building-types/custom-type#published-bungalow-a",
    );
  });

  it("publishes a valid draft and refreshes; a draft with errors cannot be published", async () => {
    renderPage();
    await screen.findByRole("link", { name: "Three bed" });
    const broken = within(rowFor("Unfinished")).getByRole("button", {
      name: "Publish",
    });
    expect(broken).toBeDisabled();
    expect(broken).toHaveAttribute(
      "title",
      "Open the plan and fix its errors first",
    );
    fireEvent.click(
      within(rowFor("Three bed")).getByRole("button", { name: "Publish" }),
    );
    await waitFor(() =>
      expect(statusMock).toHaveBeenCalledWith("draft", "published"),
    );
    await waitFor(() => expect(listMock).toHaveBeenCalledTimes(2));
  });

  it("unpublishing archives the plan", async () => {
    renderPage();
    await screen.findByRole("link", { name: "Bungalow" });
    fireEvent.click(
      within(rowFor("Bungalow")).getByRole("button", { name: "Unpublish" }),
    );
    await waitFor(() =>
      expect(statusMock).toHaveBeenCalledWith("live", "archived"),
    );
  });

  it("deletes only after confirmation", async () => {
    // jsdom here has no window.confirm; stub it for this test.
    const confirm = vi.fn().mockReturnValueOnce(false);
    vi.stubGlobal("confirm", confirm);
    renderPage();
    await screen.findByRole("link", { name: "Three bed" });
    fireEvent.click(
      within(rowFor("Three bed")).getByRole("button", { name: "Delete" }),
    );
    expect(confirm).toHaveBeenCalledWith(
      "Delete “Three bed”? This cannot be undone.",
    );
    expect(deleteMock).not.toHaveBeenCalled();
    confirm.mockReturnValueOnce(true);
    fireEvent.click(
      within(rowFor("Three bed")).getByRole("button", { name: "Delete" }),
    );
    await waitFor(() => expect(deleteMock).toHaveBeenCalledWith("draft"));
  });

  it("a failed change shows the error and keeps the table", async () => {
    statusMock.mockRejectedValueOnce(
      new Error("new row violates row-level security"),
    );
    renderPage();
    await screen.findByRole("link", { name: "Bungalow" });
    fireEvent.click(
      within(rowFor("Bungalow")).getByRole("button", { name: "Unpublish" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "new row violates row-level security",
    );
    expect(screen.getByRole("link", { name: "Bungalow" })).toBeInTheDocument();
  });

  it("a failed refresh after a change never claims the library is empty", async () => {
    renderPage();
    await screen.findByRole("link", { name: "Three bed" });
    listMock.mockRejectedValueOnce(new Error("network error"));
    fireEvent.click(
      within(rowFor("Three bed")).getByRole("button", { name: "Publish" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent("network error");
    expect(screen.queryByText("No presets yet")).toBeNull();
    expect(screen.getByRole("link", { name: "Three bed" })).toBeInTheDocument();
  });

  it("first load failure shows the error and the empty state", async () => {
    listMock.mockRejectedValueOnce(new Error("relation does not exist"));
    renderPage();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "relation does not exist",
    );
    expect(screen.getByText("No presets yet")).toBeInTheDocument();
  });

  it("confirms a plan just published from the editor", async () => {
    renderPage({ published: "Duplex B" });
    expect(screen.getByRole("status")).toHaveTextContent(
      "“Duplex B” is published and live on the site.",
    );
  });
});
