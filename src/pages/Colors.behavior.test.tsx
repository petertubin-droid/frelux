import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "@/components/ui/Toast";

const mockFetchPaintColors = vi.fn();
const mockFetchColorCombinations = vi.fn();

vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: null, loading: false })),
}));
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));
vi.mock("@/lib/analytics", () => ({ track: vi.fn() }));
vi.mock("@/lib/achievements", () => ({ trackColorView: vi.fn() }));
vi.mock("@/lib/smart-defaults", () => ({ trackRecentTool: vi.fn() }));
vi.mock("@/lib/queries", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/queries")>();
  return {
    ...actual,
    fetchColorFamilies: vi.fn().mockRejectedValue(new Error("families down")),
    fetchColorCategories: vi.fn().mockRejectedValue(new Error("categories down")),
    fetchFavoriteColorIds: vi.fn().mockResolvedValue({ ids: new Set() }),
    logAnalyticsEvent: vi.fn(),
    fetchPaintColors: (...a: unknown[]) => mockFetchPaintColors(...a),
    fetchColorCombinations: (...a: unknown[]) => mockFetchColorCombinations(...a),
  };
});

describe("Colors page behavior", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFetchPaintColors.mockResolvedValue({
      data: [
        {
          id: "c1",
          name: "Ivory Whisper",
          slug: "ivory-whisper",
          hex_code: "#F5F2EA",
          brand: "FRELUX",
          is_interior: true,
          is_exterior: false,
        },
      ],
      total: 1,
      error: null,
    });
    mockFetchColorCombinations.mockResolvedValue({
      data: [
        {
          id: "pal-1",
          title: "Coastal Calm",
          slug: "coastal-calm",
          description: "Soft blues and warm whites",
          main_color_code: "#F5F2EA",
          secondary_color_code: "#4B7B99",
          accent_color_code: "#1E3A5F",
          style: "Coastal",
          image_url: "/assets/headers/colors.jpg",
        },
      ],
      error: null,
    });
  });

  async function renderColors() {
    const Colors = (await import("@/pages/Colors")).default;
    return render(
      <MemoryRouter>
        <ToastProvider>
          <Colors />
        </ToastProvider>
      </MemoryRouter>,
    );
  }

  it("loads colors even when filter metadata fetches reject (regression)", async () => {
    await renderColors();
    await waitFor(() => {
      expect(screen.getByText("Ivory Whisper")).toBeInTheDocument();
    });
  });

  it("switches to Palettes tab and displays combinations", async () => {
    await renderColors();
    await waitFor(() => {
      expect(screen.getByText("Ivory Whisper")).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole("button", { name: /Palettes/i }));
    await waitFor(() => {
      expect(mockFetchColorCombinations).toHaveBeenCalled();
      expect(screen.getByText("Coastal Calm")).toBeInTheDocument();
    });
  });
});
