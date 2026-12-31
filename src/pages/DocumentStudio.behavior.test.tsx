import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockUseAuth = vi.fn();
const mockUseSubscription = vi.fn();
const mockListStudioTemplates = vi.fn();
const mockListStudioDocuments = vi.fn();
const mockSaveStudioTemplate = vi.fn();
const mockArchiveStudioTemplate = vi.fn();
const mockGenerateStudioPdf = vi.fn();
const mockToastError = vi.fn();
const mockToastSuccess = vi.fn();

vi.mock("@/lib/auth", () => ({
  useAuth: () => mockUseAuth(),
}));
vi.mock("@/lib/subscription", () => ({
  useSubscription: () => mockUseSubscription(),
}));
vi.mock("@/lib/queries", () => ({
  fetchUserProjects: vi.fn().mockResolvedValue({ data: [] }),
}));
vi.mock("@/lib/supabase", () => ({
  supabase: {
    storage: {
      from: () => ({
        upload: vi.fn().mockResolvedValue({ error: null }),
        createSignedUrl: vi.fn().mockResolvedValue({ data: { signedUrl: "https://example.com/logo.png" }, error: null }),
      }),
    },
  },
}));
vi.mock("sonner", () => ({
  toast: {
    error: (...a: unknown[]) => mockToastError(...a),
    success: (...a: unknown[]) => mockToastSuccess(...a),
    info: vi.fn(),
  },
}));
vi.mock("@/components/documents/ScreenProtection", () => ({
  ScreenProtection: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
vi.mock("@/components/documents/DocumentSubscriptionGate", () => ({
  DocumentSubscriptionGate: ({ open }: { open: boolean }) =>
    open ? <div data-testid="sub-gate">Upgrade required</div> : null,
}));
vi.mock("@/lib/document-studio", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/document-studio")>();
  return {
    ...actual,
    listStudioTemplates: (...a: unknown[]) => mockListStudioTemplates(...a),
    listStudioDocuments: (...a: unknown[]) => mockListStudioDocuments(...a),
    saveStudioTemplate: (...a: unknown[]) => mockSaveStudioTemplate(...a),
    archiveStudioTemplate: (...a: unknown[]) => mockArchiveStudioTemplate(...a),
    generateStudioPdf: (...a: unknown[]) => mockGenerateStudioPdf(...a),
    downloadStudioDocument: vi.fn(),
    consumeStudioImport: vi.fn(() => null),
  };
});

describe("DocumentStudio page behavior", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockListStudioTemplates.mockResolvedValue([
      {
        id: "tpl-1",
        name: "Client Quote Template",
        document_type: "quotation",
        version: 1,
        config: {
          pageSize: "a4",
          orientation: "portrait",
          currency: "USD",
          locale: "en-US",
          accentColor: "#7C3AED",
          watermark: false,
          blocks: [{ id: "b1", type: "heading", text: "Roofing Quote" }],
        },
        updated_at: "2026-11-10T00:00:00.000Z",
      },
    ]);
    mockListStudioDocuments.mockResolvedValue([]);
    mockSaveStudioTemplate.mockResolvedValue({
      id: "tpl-saved",
      name: "Untitled document",
      document_type: "quotation",
      version: 1,
      config: {
        pageSize: "a4",
        orientation: "portrait",
        currency: "NGN",
        locale: "en-NG",
        accentColor: "#7C3AED",
        watermark: true,
        blocks: [],
      },
      updated_at: "2026-11-12T00:00:00.000Z",
    });
    mockArchiveStudioTemplate.mockResolvedValue(undefined);
    mockGenerateStudioPdf.mockResolvedValue(undefined);
  });

  async function renderStudio() {
    const DocumentStudio = (await import("@/pages/DocumentStudio")).default;
    return render(
      <MemoryRouter>
        <DocumentStudio />
      </MemoryRouter>,
    );
  }

  it("gates free non-admin users on PDF export and template saving", async () => {
    mockUseAuth.mockReturnValue({
      user: { id: "u1", email: "free@example.com" },
      isAdmin: false,
      loading: false,
    });
    mockUseSubscription.mockReturnValue({ isActive: false, plan: "free" });

    await renderStudio();
    await waitFor(() => {
      expect(screen.getByText("Client Quote Template")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /Export PDF/i }));
    expect(screen.getByTestId("sub-gate")).toBeInTheDocument();
    expect(mockGenerateStudioPdf).not.toHaveBeenCalled();

    const saveBtn = screen.getByRole("button", { name: /Save template/i });
    expect(saveBtn).toBeDisabled();
    expect(mockSaveStudioTemplate).not.toHaveBeenCalled();
  });

  it("allows admins to save and export PDFs without a paid subscription (regression)", async () => {
    mockUseAuth.mockReturnValue({
      user: { id: "admin-1", email: "admin@frelux.test" },
      isAdmin: true,
      loading: false,
    });
    mockUseSubscription.mockReturnValue({ isActive: false, plan: "free" });

    await renderStudio();
    await waitFor(() => {
      expect(screen.getByText("Client Quote Template")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /Export PDF/i }));
    await waitFor(() => {
      expect(mockGenerateStudioPdf).toHaveBeenCalled();
    });
    expect(screen.queryByTestId("sub-gate")).not.toBeInTheDocument();

    // Saving waits until the export has finished and the button is free.
    const saveButton = screen.getByRole("button", { name: /Save template/i });
    await waitFor(() => expect(saveButton).toBeEnabled());
    fireEvent.click(saveButton);
    await waitFor(() => {
      expect(mockSaveStudioTemplate).toHaveBeenCalled();
    });
  });

  it("keeps the Save button named while an export is running", async () => {
    mockUseAuth.mockReturnValue({
      user: { id: "admin-1", email: "admin@frelux.test" },
      isAdmin: true,
      loading: false,
    });
    mockUseSubscription.mockReturnValue({ isActive: false, plan: "free" });
    let finishExport!: () => void;
    mockGenerateStudioPdf.mockImplementation(
      () => new Promise<void>((resolve) => (finishExport = resolve)),
    );

    await renderStudio();
    await waitFor(() => {
      expect(screen.getByText("Client Quote Template")).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole("button", { name: /Export PDF/i }));
    await waitFor(() => expect(mockGenerateStudioPdf).toHaveBeenCalled());

    // Mid-export: still findable by name, busy, and not clickable.
    const saveButton = screen.getByRole("button", { name: /Save template/i });
    expect(saveButton).toBeDisabled();
    expect(saveButton).toHaveAttribute("aria-busy", "true");

    finishExport();
    await waitFor(() => expect(saveButton).toBeEnabled());
    expect(saveButton).toHaveAttribute("aria-busy", "false");
  });

  it("archives a saved template and removes it from the list", async () => {
    mockUseAuth.mockReturnValue({
      user: { id: "u1", email: "pro@example.com" },
      isAdmin: false,
      loading: false,
    });
    mockUseSubscription.mockReturnValue({ isActive: true, plan: "pro" });

    await renderStudio();
    await waitFor(() => {
      expect(screen.getByText("Client Quote Template")).toBeInTheDocument();
    });

    vi.stubGlobal("confirm", vi.fn(() => true));
    fireEvent.click(screen.getByRole("button", { name: /Archive Client Quote Template/i }));
    await waitFor(() => {
      expect(mockArchiveStudioTemplate).toHaveBeenCalledWith("tpl-1");
      expect(screen.queryByText("Client Quote Template")).not.toBeInTheDocument();
    });
  });
});
