import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Document Studio (/document-studio), batch S31: a paid builder edits a
 * quote, fills a materials table and payment schedule, and exports. The page
 * and `validateStudioConfig` / `studioEditorProblems` run as they are; only
 * sign-in, plan, storage, saved-data reads/writes and the PDF function stand in.
 */

const m = vi.hoisted(() => ({
  useAuth: vi.fn(),
  useSubscription: vi.fn(),
  listTemplates: vi.fn(),
  listDocuments: vi.fn(),
  saveTemplate: vi.fn(),
  archiveTemplate: vi.fn(),
  generatePdf: vi.fn(),
  fetchProjects: vi.fn(),
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({ useAuth: () => m.useAuth() }));
vi.mock("@/lib/subscription", () => ({ useSubscription: () => m.useSubscription() }));
vi.mock("@/lib/queries", () => ({ fetchUserProjects: (...a: unknown[]) => m.fetchProjects(...a) }));
vi.mock("@/lib/supabase", () => ({
  supabase: {
    storage: {
      from: () => ({
        upload: vi.fn().mockResolvedValue({ error: null }),
        createSignedUrl: vi.fn().mockResolvedValue({ data: { signedUrl: "https://example.com/l.png" }, error: null }),
      }),
    },
  },
}));
vi.mock("sonner", () => ({
  toast: {
    error: (...a: unknown[]) => m.toastError(...a),
    success: (...a: unknown[]) => m.toastSuccess(...a),
    info: vi.fn(),
  },
}));
vi.mock("@/components/documents/ScreenProtection", () => ({
  ScreenProtection: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
vi.mock("@/components/documents/DocumentSubscriptionGate", () => ({
  DocumentSubscriptionGate: ({ open }: { open: boolean }) => (open ? <div data-testid="sub-gate" /> : null),
}));
vi.mock("@/lib/document-studio", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/document-studio")>();
  return {
    ...actual,
    listStudioTemplates: (...a: unknown[]) => m.listTemplates(...a),
    listStudioDocuments: (...a: unknown[]) => m.listDocuments(...a),
    saveStudioTemplate: (...a: unknown[]) => m.saveTemplate(...a),
    archiveStudioTemplate: (...a: unknown[]) => m.archiveTemplate(...a),
    generateStudioPdf: (...a: unknown[]) => m.generatePdf(...a),
    downloadStudioDocument: vi.fn(),
    consumeStudioImport: vi.fn(() => null),
  };
});

const template = (over: Record<string, unknown> = {}) => ({
  id: "tpl-1",
  name: "Roof quote",
  document_type: "quotation",
  version: 2,
  config: {
    pageSize: "a4",
    orientation: "portrait",
    currency: "USD",
    locale: "en-US",
    accentColor: "#7C3AED",
    watermark: false,
    blocks: [{ id: "h1", type: "heading", text: "Roofing works" }],
  },
  updated_at: "2026-12-01T00:00:00.000Z",
  ...over,
});

async function renderStudio() {
  const DocumentStudio = (await import("@/pages/DocumentStudio")).default;
  return render(
    <MemoryRouter>
      <DocumentStudio />
    </MemoryRouter>,
  );
}

const preview = () => screen.getByRole("region", { name: "Document preview" });
const exportBtn = () => screen.getByRole("button", { name: /Export PDF/i });

function setUsd() {
  fireEvent.change(screen.getByLabelText(/Currency \(ISO 4217\)/), { target: { value: "usd" } });
  fireEvent.change(screen.getByLabelText(/^Locale/), { target: { value: "en-US" } });
}

/** Fill the starter materials section with rows of [label, qty, unit, price]. */
function fillMaterials(rows: Array<[string, string, string, string]>) {
  rows.forEach(() => fireEvent.click(screen.getByRole("button", { name: /Add material$/ })));
  const names = screen.getAllByLabelText("Material name");
  const qtys = screen.getAllByLabelText("Quantity");
  const units = screen.getAllByLabelText("Unit");
  const prices = screen.getAllByLabelText("Unit price");
  rows.forEach(([l, q, u, p], i) => {
    fireEvent.change(names[i], { target: { value: l } });
    fireEvent.change(qtys[i], { target: { value: q } });
    fireEvent.change(units[i], { target: { value: u } });
    fireEvent.change(prices[i], { target: { value: p } });
  });
}

describe("Document Studio editor (S31)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    m.useAuth.mockReturnValue({ user: { id: "u1", email: "pro@example.com" }, isAdmin: false, loading: false });
    m.useSubscription.mockReturnValue({ isActive: true, plan: "pro" });
    m.listTemplates.mockResolvedValue([template()]);
    m.listDocuments.mockResolvedValue([]);
    m.saveTemplate.mockImplementation(async (input: Record<string, unknown>) => ({
      ...template(),
      ...input,
      id: (input.id as string) ?? "tpl-new",
      version: 1,
    }));
    m.archiveTemplate.mockResolvedValue(undefined);
    m.generatePdf.mockResolvedValue(undefined);
    m.fetchProjects.mockResolvedValue({ data: [] });
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("adds line totals into the subtotal: 12 × $4,500 + 3.5 × $2,000 = $61,000.00", async () => {
    await renderStudio();
    await screen.findByText("Roof quote");
    setUsd();
    fillMaterials([
      ["Roofing sheet bundle", "12", "bundle", "4500"],
      ["Timber 2x4", "3.5", "m3", "2000"],
    ]);
    const p = within(preview());
    expect(p.getByText("$54,000.00")).toBeInTheDocument();
    expect(p.getByText("$7,000.00")).toBeInTheDocument();
    expect(p.getByText(/Material subtotal: \$61,000\.00/)).toBeInTheDocument();
    fireEvent.click(exportBtn());
    await waitFor(() => expect(m.generatePdf).toHaveBeenCalledTimes(1));
    const [, config] = m.generatePdf.mock.calls[0];
    expect(config.currency).toBe("USD");
    expect(config.blocks.find((b: { type: string }) => b.type === "materials").rows).toEqual([
      { label: "Roofing sheet bundle", quantity: 12, unit: "bundle", unitPrice: 4500 },
      { label: "Timber 2x4", quantity: 3.5, unit: "m3", unitPrice: 2000 },
    ]);
  });

  it("refuses a negative quantity instead of subtracting it from the subtotal", async () => {
    await renderStudio();
    await screen.findByText("Roof quote");
    setUsd();
    fillMaterials([
      ["Cement", "10", "bag", "100"],
      ["Sand", "-5", "t", "100"],
    ]);
    const alert = screen.getByRole("alert", { name: "Fix before export" });
    expect(alert).toHaveTextContent("row 2: quantity cannot be negative");
    expect(exportBtn()).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: /Save template/i }));
    expect(m.saveTemplate).not.toHaveBeenCalled();
    expect(m.toastError).toHaveBeenCalledWith(expect.stringContaining("quantity cannot be negative"));
  });

  it("refuses a two-letter currency before the PDF is requested", async () => {
    await renderStudio();
    await screen.findByText("Roof quote");
    fireEvent.change(screen.getByLabelText(/Currency \(ISO 4217\)/), { target: { value: "us" } });
    expect(screen.getByRole("alert", { name: "Fix before export" })).toHaveTextContent(
      "three-letter ISO 4217 code",
    );
    expect(exportBtn()).toBeDisabled();
    expect(m.generatePdf).not.toHaveBeenCalled();
  });

  it("warns when milestones add up to 90% and blocks 130%", async () => {
    await renderStudio();
    await screen.findByText("Roof quote");
    fireEvent.click(screen.getByRole("button", { name: /Add payment schedule/i }));
    const pcts = () => screen.getAllByLabelText("Milestone percentage");
    fireEvent.change(pcts()[1], { target: { value: "60" } });
    expect(screen.getByRole("status")).toHaveTextContent("milestones add up to 90%, not 100%");
    expect(exportBtn()).not.toBeDisabled();
    fireEvent.change(pcts()[1], { target: { value: "100" } });
    expect(screen.getByRole("alert", { name: "Fix before export" })).toHaveTextContent(
      "milestones add up to 130%, more than 100%",
    );
    expect(exportBtn()).toBeDisabled();
    fireEvent.change(pcts()[1], { target: { value: "70" } });
    expect(screen.queryByRole("alert", { name: "Fix before export" })).not.toBeInTheDocument();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("a failed load says so with Try again, not 'No saved templates yet'", async () => {
    m.listTemplates.mockRejectedValueOnce(new Error("offline"));
    await renderStudio();
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("could not be loaded");
    expect(screen.queryByText("No saved templates yet.")).not.toBeInTheDocument();
    expect(screen.queryByText("No generated PDFs yet.")).not.toBeInTheDocument();
    fireEvent.click(within(alert).getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Roof quote")).toBeInTheDocument();
    expect(m.listTemplates).toHaveBeenCalledTimes(2);
  });

  it("an invalid template leaves the editor as it was", async () => {
    m.listTemplates.mockResolvedValue([
      template({
        id: "bad",
        name: "Broken quote",
        config: { blocks: [{ id: "x", type: "materials", rows: [{ quantity: -1, unitPrice: 5 }] }] },
      }),
    ]);
    await renderStudio();
    fireEvent.click(await screen.findByText("Broken quote"));
    await waitFor(() => expect(m.toastError).toHaveBeenCalledWith("This template has invalid data."));
    expect(screen.getByLabelText(/Template name/)).toHaveValue("Untitled document");
    expect(within(preview()).getByRole("heading", { name: "Untitled document" })).toBeInTheDocument();
  });

  it("archiving asks first; cancelling keeps the template", async () => {
    const confirm = vi.fn().mockReturnValueOnce(false).mockReturnValueOnce(true);
    vi.stubGlobal("confirm", confirm);
    await renderStudio();
    fireEvent.click(await screen.findByText("Roof quote"));
    await waitFor(() => expect(screen.getByLabelText(/Template name/)).toHaveValue("Roof quote"));
    fireEvent.click(screen.getByRole("button", { name: "Archive Roof quote" }));
    expect(confirm).toHaveBeenLastCalledWith(expect.stringContaining("unsaved changes will be cleared"));
    expect(m.archiveTemplate).not.toHaveBeenCalled();
    expect(screen.getByLabelText(/Template name/)).toHaveValue("Roof quote");
    fireEvent.click(screen.getByRole("button", { name: "Archive Roof quote" }));
    await waitFor(() => expect(m.archiveTemplate).toHaveBeenCalledWith("tpl-1"));
    await waitFor(() => expect(screen.getByLabelText(/Template name/)).toHaveValue("Untitled document"));
  });

  it("a generated PDF is not reported as failed when only the list refresh fails", async () => {
    m.listDocuments.mockResolvedValueOnce([]).mockRejectedValueOnce(new Error("timeout"));
    await renderStudio();
    await screen.findByText("Roof quote");
    fireEvent.click(exportBtn());
    await waitFor(() => expect(m.toastSuccess).toHaveBeenCalledWith("PDF generated and saved to My Documents."));
    await waitFor(() => expect(m.toastError).toHaveBeenCalled());
    expect(m.toastError).not.toHaveBeenCalledWith("timeout");
    expect(m.toastError).toHaveBeenCalledWith(expect.stringContaining("The PDF was generated"));
  });

  it("a double tap on Export PDF asks the server once", async () => {
    let finish: () => void = () => {};
    m.generatePdf.mockImplementation(() => new Promise<void>((r) => (finish = r)));
    await renderStudio();
    await screen.findByText("Roof quote");
    const btn = exportBtn();
    fireEvent.click(btn);
    fireEvent.click(btn);
    expect(m.generatePdf).toHaveBeenCalledTimes(1);
    finish();
    await waitFor(() => expect(m.toastSuccess).toHaveBeenCalled());
  });

  it("a failed saved-project read says so in the dialog, not 'No saved projects found'", async () => {
    m.fetchProjects.mockResolvedValueOnce({ error: "network" }).mockResolvedValueOnce({ data: [] });
    await renderStudio();
    await screen.findByText("Roof quote");
    fireEvent.click(screen.getByRole("button", { name: /Import from Project/i }));
    const dialog = await screen.findByRole("dialog");
    const alert = await within(dialog).findByRole("alert");
    expect(alert).toHaveTextContent("could not be loaded");
    expect(within(dialog).queryByText("No saved projects found in your workspace.")).not.toBeInTheDocument();
    fireEvent.click(within(alert).getByRole("button", { name: "Try again" }));
    expect(await within(dialog).findByText("No saved projects found in your workspace.")).toBeInTheDocument();
  });
});
