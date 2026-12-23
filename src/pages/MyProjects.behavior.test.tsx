import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "@/components/ui/Toast";

const mockUseAuth = vi.fn();
const mockFetchUserProjects = vi.fn();
const mockDeleteUserProject = vi.fn();
const mockDuplicateUserProject = vi.fn();
const mockSaveUserProject = vi.fn();
const mockFetchFavoriteColors = vi.fn();
const mockFetchFavoritePalettes = vi.fn();
const mockFetchUserCollections = vi.fn();
const mockFetchCollectionColors = vi.fn();
const mockFetchRecentlyViewedColors = vi.fn();
const mockFetchContractorProjects = vi.fn();
const mockGetLocalProjects = vi.fn();
const mockDeleteLocalProject = vi.fn();

vi.mock("@/lib/auth", () => ({
  useAuth: () => mockUseAuth(),
}));
vi.mock("@/lib/queries", () => ({
  fetchUserProjects: (...a: unknown[]) => mockFetchUserProjects(...a),
  deleteUserProject: (...a: unknown[]) => mockDeleteUserProject(...a),
  duplicateUserProject: (...a: unknown[]) => mockDuplicateUserProject(...a),
  saveUserProject: (...a: unknown[]) => mockSaveUserProject(...a),
  fetchFavoriteColors: (...a: unknown[]) => mockFetchFavoriteColors(...a),
  fetchFavoritePalettes: (...a: unknown[]) => mockFetchFavoritePalettes(...a),
  fetchUserCollections: (...a: unknown[]) => mockFetchUserCollections(...a),
  createUserCollection: vi.fn().mockResolvedValue({ data: null, error: null }),
  deleteUserCollection: vi.fn().mockResolvedValue({ error: null }),
  fetchCollectionColors: (...a: unknown[]) => mockFetchCollectionColors(...a),
  renameUserCollection: vi.fn().mockResolvedValue({ error: null }),
  moveColorToCollection: vi.fn().mockResolvedValue({ error: null }),
  fetchRecentlyViewedColors: (...a: unknown[]) => mockFetchRecentlyViewedColors(...a),
  clearRecentlyViewed: vi.fn().mockResolvedValue({ error: null }),
  togglePinRecentlyViewed: vi.fn().mockResolvedValue({ error: null }),
  createShareableLink: vi.fn().mockResolvedValue({ data: null, error: null }),
}));
vi.mock("@/lib/contractor", () => ({
  fetchContractorProjects: (...a: unknown[]) => mockFetchContractorProjects(...a),
  deleteContractorProject: vi.fn().mockResolvedValue(true),
}));
vi.mock("@/lib/local-projects", () => ({
  getLocalProjects: (...a: unknown[]) => mockGetLocalProjects(...a),
  deleteLocalProject: (...a: unknown[]) => mockDeleteLocalProject(...a),
}));
vi.mock("@/components/calculators/AdaptiveCalibrationPanel", () => ({
  AdaptiveCalibrationPanel: () => null,
}));

describe("MyProjects page behavior", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("confirm", vi.fn(() => true));
    mockGetLocalProjects.mockReturnValue([]);
    mockFetchUserProjects.mockResolvedValue({
      data: [
        {
          id: "proj-1",
          name: "Villa Exterior Paint",
          project_type: "paint_calc",
          project_data: {},
          updated_at: "2026-11-12T00:00:00.000Z",
        },
        {
          id: "proj-2",
          name: "Kitchen Tile Plan",
          project_type: "tile",
          project_data: {},
          updated_at: "2026-11-11T00:00:00.000Z",
        },
      ],
      error: null,
    });
    mockFetchContractorProjects.mockResolvedValue([]);
    mockFetchFavoriteColors.mockResolvedValue({ data: [], error: null });
    mockFetchFavoritePalettes.mockResolvedValue({ data: [], error: null });
    mockFetchUserCollections.mockResolvedValue({
      data: [{ id: "col-1", name: "Warm Interiors", user_id: "u1", created_at: "2026-10-01T00:00:00Z" }],
      error: null,
    });
    mockFetchCollectionColors.mockResolvedValue({ data: [], error: null });
    mockFetchRecentlyViewedColors.mockResolvedValue({ data: [], error: null });
    mockDeleteUserProject.mockResolvedValue({ error: null });
    mockDuplicateUserProject.mockResolvedValue({ error: null });
    mockSaveUserProject.mockResolvedValue({ data: null, error: null });
  });

  async function renderPage() {
    const MyProjects = (await import("@/pages/MyProjects")).default;
    return render(
      <MemoryRouter>
        <ToastProvider>
          <MyProjects />
        </ToastProvider>
      </MemoryRouter>,
    );
  }

  it("shows guest device mode banner and local device estimates when signed out", async () => {
    mockUseAuth.mockReturnValue({ user: null, loading: false });
    mockGetLocalProjects.mockReturnValue([
      {
        id: "loc-1",
        name: "Offline Screed Estimate",
        type: "screeding_calc",
        data: {},
        updatedAt: "2026-11-15T00:00:00.000Z",
      },
    ]);

    await renderPage();
    expect(screen.getByText(/Guest Device Mode/i)).toBeInTheDocument();
    expect(screen.getByText("Offline Screed Estimate")).toBeInTheDocument();
    const signInLinks = screen.getAllByRole("link", { name: /Sign in to sync/i });
    expect(signInLinks.length).toBeGreaterThan(0);
    expect(signInLinks[0]).toHaveAttribute("href", "/login/?redirect=/my-projects");
  });

  it("filters estimates via search and stays ready even when a collection color fetch rejects (regression)", async () => {
    mockUseAuth.mockReturnValue({ user: { id: "u1", email: "u@example.com" }, loading: false });
    mockFetchCollectionColors.mockRejectedValue(new Error("rls error"));

    await renderPage();
    await waitFor(() => {
      expect(screen.getByText("Villa Exterior Paint")).toBeInTheDocument();
      expect(screen.getByText("Kitchen Tile Plan")).toBeInTheDocument();
    });

    const searchInput = screen.getByPlaceholderText(/search/i);
    fireEvent.change(searchInput, { target: { value: "Villa" } });
    expect(screen.getByText("Villa Exterior Paint")).toBeInTheDocument();
    expect(screen.queryByText("Kitchen Tile Plan")).not.toBeInTheDocument();
  });

  it("keeps the estimate card when delete fails", async () => {
    mockUseAuth.mockReturnValue({ user: { id: "u1", email: "u@example.com" }, loading: false });
    mockDeleteUserProject.mockResolvedValueOnce({ error: "Permission denied" });

    await renderPage();
    await waitFor(() => {
      expect(screen.getByText("Villa Exterior Paint")).toBeInTheDocument();
    });

    const deleteButtons = screen.getAllByTitle(/Delete/i);
    fireEvent.click(deleteButtons[0]);
    await waitFor(() => {
      expect(mockDeleteUserProject).toHaveBeenCalledWith("proj-1");
    });
    expect(screen.getByText("Villa Exterior Paint")).toBeInTheDocument();
  });
});
