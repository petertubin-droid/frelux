/**
 * Behavioural tests for a shared project (/shared/:id): someone opens a link
 * the owner sent them and reads the project's colours and estimate summary.
 * The share lookup, project fetch and colour query are mocked with the shapes
 * the database really returns: a project's figures live in `project_data`.
 */
import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useNavigate } from "react-router-dom";

const fetchSharedResource = vi.fn();
const fetchSharedProject = vi.fn();
const colourQuery = vi.fn();

vi.mock("@/lib/queries", () => ({
  fetchSharedResource: (...a: unknown[]) => fetchSharedResource(...a),
  fetchSharedProject: (...a: unknown[]) => fetchSharedProject(...a),
}));
vi.mock("@/lib/supabase", () => ({
  supabase: {
    from: (table: string) => ({
      select: () => ({ in: (col: string, ids: string[]) => colourQuery(table, col, ids) }),
    }),
  },
}));
vi.mock("@/lib/seo", () => ({ useSeo: vi.fn() }));

import SharedProject from "@/pages/SharedProject";

const link = (extra = {}) => ({
  data: { id: "link-1", resource_type: "project", resource_id: "p1", ...extra },
  error: null,
});
// The shape get_public_shared_project returns: no owner, figures nested.
const project = (project_data: Record<string, unknown> = {}, extra = {}) => ({
  id: "p1",
  name: "12 Adeola Street",
  description: "Three bedroom bungalow",
  project_type: "tile_estimate",
  created_at: "2026-02-14T09:30:00Z",
  updated_at: "2026-02-15T09:30:00Z",
  project_data,
  ...extra,
});

function Switcher() {
  const nav = useNavigate();
  return <button onClick={() => nav("/shared/link-2")}>next link</button>;
}
function open(id = "link-1") {
  render(
    <MemoryRouter initialEntries={[`/shared/${id}`]}>
      <Routes>
        <Route
          path="/shared/:id"
          element={
            <>
              <SharedProject />
              <Switcher />
            </>
          }
        />
        <Route path="/" element={<div>home page</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  fetchSharedResource.mockResolvedValue(link());
  fetchSharedProject.mockResolvedValue({ data: project(), error: null });
  colourQuery.mockResolvedValue({ data: [], error: null });
});

describe("Shared project: opening a link", () => {
  it("shows a loading message, then the project with its type and date", async () => {
    open();
    expect(screen.getByText("Loading shared project...")).toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: "12 Adeola Street" })).toBeInTheDocument();
    expect(screen.getByText("Three bedroom bungalow")).toBeInTheDocument();
    expect(screen.getByText("tile estimate")).toBeInTheDocument();
    expect(screen.getByText(/Created/)).toBeInTheDocument();
    expect(screen.getByText(/owner can revoke access/i)).toBeInTheDocument();
    expect(fetchSharedResource).toHaveBeenCalledWith("link-1");
    expect(fetchSharedProject).toHaveBeenCalledWith("link-1", "p1");
  });

  it("explains an invalid or expired link and offers the homepage", async () => {
    fetchSharedResource.mockResolvedValue({ data: null, error: null });
    open();
    expect(await screen.findByText("This share link is invalid or has expired.")).toBeInTheDocument();
    expect(fetchSharedProject).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("link", { name: /go to homepage/i }));
    expect(screen.getByText("home page")).toBeInTheDocument();
  });

  it("explains when the project cannot be loaded", async () => {
    fetchSharedProject.mockResolvedValue({ data: null, error: "permission denied" });
    open();
    expect(await screen.findByText(/unable to load project data/i)).toBeInTheDocument();
  });

  it("explains when the shared project has been deleted", async () => {
    // A deleted or hidden row comes back as no data and no error.
    fetchSharedProject.mockResolvedValue({ data: null, error: null });
    open();
    expect(await screen.findByText(/unable to load project data/i)).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Shared Project" })).not.toBeInTheDocument();
  });

  it("does not hang on the loading message when the lookup fails outright", async () => {
    fetchSharedResource.mockRejectedValue(new Error("Failed to fetch"));
    open();
    expect(await screen.findByText(/could not open this share link/i)).toBeInTheDocument();
    expect(screen.queryByText("Loading shared project...")).not.toBeInTheDocument();
  });

  it("loads the new project when the person follows another share link", async () => {
    fetchSharedResource.mockImplementation(async (id: string) =>
      id === "link-1" ? { data: null, error: null } : link({ id: "link-2", resource_id: "p2" }),
    );
    fetchSharedProject.mockResolvedValue({ data: project({}, { id: "p2", name: "Second home" }), error: null });
    open();
    await screen.findByText("This share link is invalid or has expired.");
    fireEvent.click(screen.getByText("next link"));
    expect(await screen.findByRole("heading", { name: "Second home" })).toBeInTheDocument();
    expect(screen.queryByText("This share link is invalid or has expired.")).not.toBeInTheDocument();
  });
});

describe("Shared project: what the recipient reads", () => {
  it("shows the saved estimate figures from the project's data", async () => {
    fetchSharedProject.mockResolvedValue({
      data: project({
        market_code: "NG",
        total_cost: 1250000,
        area: 148,
        materials: [{ name: "Cement", quantity: 96, unit: "bag" }],
      }),
      error: null,
    });
    open();
    expect(await screen.findByText("Project Estimation Summary")).toBeInTheDocument();
    expect(screen.getByText("Total cost")).toBeInTheDocument();
    expect(screen.getByText(/1,250,000/)).toBeInTheDocument();
    expect(screen.getByText("148")).toBeInTheDocument();
    expect(screen.getByText("Cement")).toBeInTheDocument();
  });

  it("shows a calculator's saved estimate, including its final cost, with readable labels", async () => {
    fetchSharedProject.mockResolvedValue({
      data: project({
        result: { surfaceArea: 42.5, tilesNeeded: 310, grandTotal: 845000 },
        labourConfig: { dayRate: 15000 },
      }),
      error: null,
    });
    open();
    expect(await screen.findByText("Estimate")).toBeInTheDocument();
    expect(screen.getByText("Surface area")).toBeInTheDocument();
    expect(screen.getByText("Tiles needed")).toBeInTheDocument();
    expect(screen.getByText("Grand total")).toBeInTheDocument();
    expect(screen.getByText("845,000")).toBeInTheDocument();
    expect(screen.queryByText(/^Result$/)).not.toBeInTheDocument();
    // Other saved inputs stay private.
    expect(screen.queryByText(/Day rate/i)).not.toBeInTheDocument();
  });

  it("never shows fields outside the share list", async () => {
    fetchSharedProject.mockResolvedValue({
      data: project({ area: 20, client_phone: "+234 800 000 0000", internal_notes: "markup 30%" }),
      error: null,
    });
    open();
    await screen.findByText("Project Estimation Summary");
    expect(screen.queryByText(/\+234 800/)).not.toBeInTheDocument();
    expect(screen.queryByText(/markup 30%/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Client phone/i)).not.toBeInTheDocument();
  });

  it("leaves out the summary when nothing shareable was saved", async () => {
    fetchSharedProject.mockResolvedValue({ data: project({ area: null, materials: [], summary: "  " }), error: null });
    open();
    await screen.findByRole("heading", { name: "12 Adeola Street" });
    expect(screen.queryByText("Project Estimation Summary")).not.toBeInTheDocument();
  });

  it("shows the project's saved colours, linking to each colour page", async () => {
    fetchSharedProject.mockResolvedValue({
      data: project({ saved_colors: [{ color_id: "c1" }, { color_id: "c2" }, {}] }),
      error: null,
    });
    colourQuery.mockResolvedValue({
      data: [
        { id: "c1", name: "Sea Mist", slug: "sea-mist", hex_code: "#A1B2C3" },
        { id: "c2", name: "Night Sky", slug: "night-sky", hex_code: "#112233" },
      ],
      error: null,
    });
    open();
    expect(await screen.findByText("Sea Mist")).toBeInTheDocument();
    expect(colourQuery).toHaveBeenCalledWith("paint_colors", "id", ["c1", "c2"]);
    expect(screen.getByText("Night Sky").closest("a")).toHaveAttribute("href", "/colors/paint/night-sky/");
  });

  it("still shows the project when its colours cannot be loaded", async () => {
    fetchSharedProject.mockResolvedValue({ data: project({ saved_colors: [{ color_id: "c1" }], area: 30 }), error: null });
    colourQuery.mockRejectedValue(new Error("network down"));
    open();
    expect(await screen.findByText("Project Estimation Summary")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Colors" })).not.toBeInTheDocument();
  });
});
