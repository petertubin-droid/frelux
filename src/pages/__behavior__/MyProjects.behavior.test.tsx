/**
 * Behavioural tests for My Projects (/my-projects): a person reviews their
 * saved estimates, contractor workspaces and on-device estimates, opens,
 * duplicates, deletes and syncs them, and recovers from failures. The data
 * layer, device storage and toasts are mocked; each test checks what the
 * person sees, what is called and where they are sent.
 */
import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";

const auth: { user: { id: string } | null } = { user: { id: "u1" } };
const toast = vi.fn();
const confirmFn = vi.fn();
const q = {
  fetchUserProjects: vi.fn(),
  deleteUserProject: vi.fn(),
  duplicateUserProject: vi.fn(),
  saveUserProject: vi.fn(),
  createShareableLink: vi.fn(),
};
const fetchContractorProjects = vi.fn();
const deleteContractorProject = vi.fn();
const local = { list: [] as Array<Record<string, unknown>> };
const deleteLocalProject = vi.fn((id: string) => {
  local.list = local.list.filter((p) => p.id !== id);
});

vi.mock("@/lib/auth", () => ({ useAuth: () => auth }));
vi.mock("@/components/ui/Toast", () => ({ useToast: () => ({ toast }) }));
vi.mock("@/lib/seo", () => ({ useSeo: vi.fn(), SITE_URL: "https://frelux.test" }));
vi.mock("@/lib/queries", () => {
  const empty = async () => ({ data: [], error: null });
  return {
    fetchUserProjects: (...a: unknown[]) => q.fetchUserProjects(...a),
    deleteUserProject: (...a: unknown[]) => q.deleteUserProject(...a),
    duplicateUserProject: (...a: unknown[]) => q.duplicateUserProject(...a),
    saveUserProject: (...a: unknown[]) => q.saveUserProject(...a),
    createShareableLink: (...a: unknown[]) => q.createShareableLink(...a),
    fetchFavoriteColors: empty,
    fetchFavoritePalettes: empty,
    fetchUserCollections: empty,
    fetchCollectionColors: empty,
    fetchRecentlyViewedColors: empty,
    createUserCollection: empty,
    deleteUserCollection: async () => ({ error: null }),
    renameUserCollection: empty,
    moveColorToCollection: empty,
    clearRecentlyViewed: empty,
    togglePinRecentlyViewed: empty,
  };
});
vi.mock("@/lib/contractor", () => ({
  fetchContractorProjects: (...a: unknown[]) => fetchContractorProjects(...a),
  deleteContractorProject: (...a: unknown[]) => deleteContractorProject(...a),
}));
vi.mock("@/lib/local-projects", () => ({
  getLocalProjects: () => local.list,
  deleteLocalProject: (id: string) => deleteLocalProject(id),
}));
vi.mock("@/components/calculators/AdaptiveCalibrationPanel", () => ({
  AdaptiveCalibrationPanel: () => null,
}));
vi.mock("@/components/location/LocationCard", () => ({ default: () => null }));

import MyProjects from "@/pages/MyProjects";

const estimate = (id: string, name: string, extra = {}) => ({
  id,
  name,
  project_type: "tile",
  project_data: { rooms: 2 },
  description: "",
  updated_at: "2026-12-01T00:00:00Z",
  location: null,
  ...extra,
});
const workspace = (id: string, name: string) => ({
  id,
  name,
  status: "in_progress",
  project_type: "new_build",
  building_type: "duplex",
  client_name: "Ada",
});

function Where() {
  const l = useLocation();
  return (
    <div data-testid="where" data-state={JSON.stringify(l.state ?? null)}>
      {l.pathname + l.search}
    </div>
  );
}
function open() {
  render(
    <MemoryRouter initialEntries={["/my-projects"]}>
      <Routes>
        <Route path="/my-projects" element={<MyProjects />} />
        <Route path="*" element={<Where />} />
      </Routes>
    </MemoryRouter>,
  );
}
// The card is the nearest ancestor of the title that also holds its actions.
async function card(name: string) {
  let el: HTMLElement | null = (await screen.findByText(name)).closest("h4");
  while (el && !el.querySelector("button")) el = el.parentElement;
  return el as HTMLElement;
}

describe("My Projects: what a person sees", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    auth.user = { id: "u1" };
    local.list = [];
    confirmFn.mockReturnValue(true);
    vi.stubGlobal("confirm", confirmFn);
    q.fetchUserProjects.mockResolvedValue({ data: [estimate("e1", "Kitchen tiles")], error: null });
    q.deleteUserProject.mockResolvedValue({ error: null });
    q.duplicateUserProject.mockResolvedValue({ error: null });
    q.saveUserProject.mockResolvedValue({ data: estimate("e9", "Synced paint"), error: null });
    q.createShareableLink.mockResolvedValue({ data: { id: "sh1" } });
    fetchContractorProjects.mockResolvedValue([]);
    deleteContractorProject.mockResolvedValue(undefined);
  });

  it("lists saved estimates and contractor workspaces with a total count", async () => {
    fetchContractorProjects.mockResolvedValue([workspace("w1", "Lekki Duplex")]);
    open();
    expect(await screen.findByText("Kitchen tiles")).toBeTruthy();
    expect(screen.getByText("Lekki Duplex")).toBeTruthy();
    expect(screen.getByText(/Client: Ada/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "All (2)" })).toBeTruthy();
  });

  it("shows an empty state when nothing is saved", async () => {
    q.fetchUserProjects.mockResolvedValue({ data: [], error: null });
    open();
    expect(await screen.findByText("No saved projects or estimates yet")).toBeTruthy();
  });

  it("filters estimates by search text", async () => {
    q.fetchUserProjects.mockResolvedValue({
      data: [estimate("e1", "Kitchen tiles"), estimate("e2", "Bedroom paint")],
      error: null,
    });
    open();
    await screen.findByText("Kitchen tiles");
    fireEvent.change(screen.getByLabelText("Search projects"), { target: { value: "bed" } });
    expect(screen.queryByText("Kitchen tiles")).toBeNull();
    expect(screen.getByText("Bedroom paint")).toBeTruthy();
  });

  it("opens an estimate in its calculator with the saved data", async () => {
    open();
    fireEvent.click(within(await card("Kitchen tiles")).getByRole("button", { name: /Open/ }));
    const where = await screen.findByTestId("where");
    expect(where.textContent).toBe("/tile-calculator");
    expect(JSON.parse(where.getAttribute("data-state")!)).toMatchObject({
      projectId: "e1",
      projectName: "Kitchen tiles",
      projectData: { rooms: 2 },
    });
  });

  it("deletes an estimate after confirmation", async () => {
    open();
    fireEvent.click(within(await card("Kitchen tiles")).getByTitle("Delete"));
    await waitFor(() => expect(screen.queryByText("Kitchen tiles")).toBeNull());
    expect(q.deleteUserProject).toHaveBeenCalledWith("e1");
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: "Estimate deleted" }));
  });

  it("keeps the estimate when the person cancels the delete", async () => {
    confirmFn.mockReturnValue(false);
    open();
    fireEvent.click(within(await card("Kitchen tiles")).getByTitle("Delete"));
    expect(q.deleteUserProject).not.toHaveBeenCalled();
    expect(screen.getByText("Kitchen tiles")).toBeTruthy();
  });

  it("keeps the estimate and says so when the delete fails", async () => {
    q.deleteUserProject.mockResolvedValue({ error: "permission denied" });
    open();
    fireEvent.click(within(await card("Kitchen tiles")).getByTitle("Delete"));
    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith(
        expect.objectContaining({ title: "Could not delete estimate", type: "error" }),
      ),
    );
    expect(screen.getByText("Kitchen tiles")).toBeTruthy();
    expect(toast).not.toHaveBeenCalledWith(expect.objectContaining({ title: "Estimate deleted" }));
  });

  it("duplicates an estimate and reloads the list", async () => {
    open();
    fireEvent.click(within(await card("Kitchen tiles")).getByTitle("Duplicate"));
    await waitFor(() => expect(q.fetchUserProjects).toHaveBeenCalledTimes(2));
    expect(q.duplicateUserProject).toHaveBeenCalledWith("e1");
  });

  it("says so when duplicating fails", async () => {
    q.duplicateUserProject.mockResolvedValue({ error: "Project not found" });
    open();
    fireEvent.click(within(await card("Kitchen tiles")).getByTitle("Duplicate"));
    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith(
        expect.objectContaining({ title: "Could not duplicate estimate", message: "Project not found" }),
      ),
    );
    expect(q.fetchUserProjects).toHaveBeenCalledTimes(1);
  });

  it("copies a share link for an estimate", async () => {
    const writeText = vi.fn();
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    open();
    fireEvent.click(within(await card("Kitchen tiles")).getByTitle("Share"));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith("https://frelux.test/shared/sh1"));
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: "Share link copied" }));
  });

  it("reports a share link that could not be created", async () => {
    q.createShareableLink.mockResolvedValue({ data: null });
    open();
    fireEvent.click(within(await card("Kitchen tiles")).getByTitle("Share"));
    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: "Failed to create share link" })),
    );
  });

  it("deletes a contractor workspace, and reports a failure", async () => {
    fetchContractorProjects.mockResolvedValue([workspace("w1", "Lekki Duplex"), workspace("w2", "Ikoyi Flat")]);
    deleteContractorProject.mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error("Workspace is locked"));
    open();
    fireEvent.click(within(await card("Lekki Duplex")).getByTitle("Delete"));
    await waitFor(() => expect(screen.queryByText("Lekki Duplex")).toBeNull());
    fireEvent.click(within(await card("Ikoyi Flat")).getByTitle("Delete"));
    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: "Workspace is locked", type: "error" })),
    );
    expect(screen.getByText("Ikoyi Flat")).toBeTruthy();
  });

  it("a guest sees device estimates and a sign-in prompt without any cloud fetch", async () => {
    auth.user = null;
    local.list = [{ id: "d1", name: "Device paint", type: "paint_calc", data: {}, createdAt: "2026-12-01", updatedAt: "2026-12-01" }];
    open();
    expect(await screen.findByText("Guest Device Mode")).toBeTruthy();
    expect(screen.getByText("Device paint")).toBeTruthy();
    expect(q.fetchUserProjects).not.toHaveBeenCalled();
  });

  it("syncs a device estimate to the cloud account", async () => {
    local.list = [{ id: "d1", name: "Device paint", type: "paint_calc", data: { a: 1 }, createdAt: "2026-12-01", updatedAt: "2026-12-01" }];
    open();
    fireEvent.click(within(await card("Device paint")).getByTitle("Upload to Cloud Account"));
    await waitFor(() => expect(screen.getByText("Synced paint")).toBeTruthy());
    expect(q.saveUserProject).toHaveBeenCalledWith("Device paint", "paint_calc", { a: 1 });
    expect(deleteLocalProject).toHaveBeenCalledWith("d1");
    expect(screen.queryByText("Device paint")).toBeNull();
  });

  it("keeps the device estimate when cloud sync fails", async () => {
    q.saveUserProject.mockResolvedValue({ data: null, error: "quota exceeded" });
    local.list = [{ id: "d1", name: "Device paint", type: "paint_calc", data: {}, createdAt: "2026-12-01", updatedAt: "2026-12-01" }];
    open();
    fireEvent.click(within(await card("Device paint")).getByTitle("Upload to Cloud Account"));
    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: "Failed to sync to cloud", message: "quota exceeded" })),
    );
    expect(deleteLocalProject).not.toHaveBeenCalled();
    expect(screen.getByText("Device paint")).toBeTruthy();
  });

  it("removes a device estimate after confirmation", async () => {
    local.list = [{ id: "d1", name: "Device paint", type: "paint_calc", data: {}, createdAt: "2026-12-01", updatedAt: "2026-12-01" }];
    open();
    fireEvent.click(within(await card("Device paint")).getByTitle("Delete from device"));
    await waitFor(() => expect(screen.queryByText("Device paint")).toBeNull());
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: "Estimate removed from device" }));
  });
});
