/**
 * Diaspora Site Tracker: the owner's project list and the "Create a project"
 * form. The data layer is mocked; what is checked is what the visitor sees
 * and exactly what the page sends to createProject.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import DiasporaTracker from "../DiasporaTracker";

const q = vi.hoisted(() => ({
  fetchMyTrackedProjects: vi.fn(),
  fetchPlanLimits: vi.fn(),
  createProject: vi.fn(),
}));
vi.mock("@/lib/diaspora/queries", () => q);
vi.mock("@/lib/seo", () => ({ useSeo: vi.fn() }));

const project = {
  id: "p1",
  name: "Lekki duplex, phase 1",
  description: null,
  project_type: "site_tracker",
  building_type: "land_development",
  location: null,
  budget: 25000000,
  currency: "NGN",
  start_date: null,
  end_date: null,
  progress_percentage: 0,
  status: "in_progress",
  created_at: "2026-03-01T10:00:00Z",
  role: "owner",
};

beforeEach(() => {
  vi.clearAllMocks();
  q.fetchMyTrackedProjects.mockResolvedValue([]);
  q.fetchPlanLimits.mockResolvedValue([]);
  q.createProject.mockResolvedValue({ projectId: "new", error: null });
});

async function open() {
  render(
    <MemoryRouter>
      <DiasporaTracker />
    </MemoryRouter>,
  );
  await waitFor(() =>
    expect(screen.queryByLabelText("Loading projects")).not.toBeInTheDocument(),
  );
}
const type = (label: RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const create = () =>
  fireEvent.click(screen.getByRole("button", { name: /Create project/i }));

describe("Diaspora Site Tracker", () => {
  it("lists a project with its readable type and role, linked to its workspace", async () => {
    q.fetchMyTrackedProjects.mockResolvedValue([project]);
    await open();
    const link = screen.getByRole("link", { name: /Lekki duplex, phase 1/ });
    expect(link).toHaveAttribute("href", "/diaspora-tracker/p1");
    expect(link).toHaveTextContent("Land development");
    expect(link).not.toHaveTextContent("land_development");
    expect(link).toHaveTextContent("Project owner");
  });

  it("sends a budget typed with commas as a number, with the description and dates", async () => {
    await open();
    type(/Project name/, "  Ikoyi terrace  ");
    fireEvent.change(screen.getByLabelText(/Project type/), {
      target: { value: "renovation" },
    });
    type(/Budget/, "25,000,000");
    type(/Expected start/, "2026-03-01");
    type(/Expected completion/, "2026-12-01");
    type(/Description/, "Two-storey, 4 units");
    create();
    await waitFor(() => expect(q.createProject).toHaveBeenCalledTimes(1));
    expect(q.createProject).toHaveBeenCalledWith({
      name: "Ikoyi terrace",
      projectType: "renovation",
      description: "Two-storey, 4 units",
      budget: 25000000,
      currency: "NGN",
      startDate: "2026-03-01",
      endDate: "2026-12-01",
    });
    // the form is cleared and the list reloaded
    await waitFor(() =>
      expect(screen.getByLabelText(/Project name/)).toHaveValue(""),
    );
    expect(q.fetchMyTrackedProjects).toHaveBeenCalledTimes(2);
  });

  it("leaves a blank budget unset rather than 0", async () => {
    await open();
    type(/Project name/, "Abuja bungalow");
    create();
    await waitFor(() => expect(q.createProject).toHaveBeenCalledTimes(1));
    expect(q.createProject.mock.calls[0][0].budget).toBeNull();
    expect(q.createProject.mock.calls[0][0].description).toBeUndefined();
  });

  it("refuses a budget that is not a number, a negative one, and an end before the start", async () => {
    await open();
    type(/Project name/, "Abuja bungalow");
    type(/Budget/, "25m");
    create();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "The budget must be a number of 0 or more in naira",
    );
    type(/Budget/, "-100");
    create();
    expect(screen.getByRole("alert")).toHaveTextContent(/number of 0 or more/);
    type(/Budget/, "100");
    type(/Expected start/, "2026-06-01");
    type(/Expected completion/, "2026-05-01");
    create();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "The expected completion date is before the expected start.",
    );
    expect(q.createProject).not.toHaveBeenCalled();
  });

  it("names a short project name and shows a create error from the server", async () => {
    await open();
    type(/Project name/, "ab");
    create();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Give the project a name of at least three characters.",
    );
    q.createProject.mockResolvedValue({
      projectId: null,
      error: "Sign in to create a project.",
    });
    type(/Project name/, "Abuja bungalow");
    create();
    expect(await screen.findByText("Sign in to create a project.")).toBeInTheDocument();
    expect(screen.getByLabelText(/Project name/)).toHaveValue("Abuja bungalow");
  });

  it("says the list could not load instead of spinning forever or claiming there are no projects", async () => {
    q.fetchMyTrackedProjects.mockRejectedValue(new Error("network"));
    await open();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Your projects could not be loaded.",
    );
    expect(screen.queryByText(/No projects yet/)).not.toBeInTheDocument();
  });
});
