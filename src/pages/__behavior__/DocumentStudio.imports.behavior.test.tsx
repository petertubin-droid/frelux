import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { stageStudioImport } from "@/lib/document-studio";

/**
 * Document Studio (/document-studio): what arrives from outside the editor.
 * A calculator hands its result over, a saved project is imported from the
 * dialog, and a company logo is uploaded. The page, the hand-over storage and
 * `convertSavedProjectToDocument` run as they are; only sign-in, plan, file
 * storage and saved-data reads stand in.
 */

const m = vi.hoisted(() => ({
  useAuth: vi.fn(),
  useSubscription: vi.fn(),
  generatePdf: vi.fn(),
  fetchProjects: vi.fn(),
  upload: vi.fn(),
  sign: vi.fn(),
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
  toastInfo: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({ useAuth: () => m.useAuth() }));
vi.mock("@/lib/subscription", () => ({ useSubscription: () => m.useSubscription() }));
vi.mock("@/lib/queries", () => ({ fetchUserProjects: (...a: unknown[]) => m.fetchProjects(...a) }));
vi.mock("@/lib/supabase", () => ({
  supabase: {
    storage: {
      from: () => ({
        upload: (...a: unknown[]) => m.upload(...a),
        createSignedUrl: (...a: unknown[]) => m.sign(...a),
      }),
    },
  },
}));
vi.mock("sonner", () => ({
  toast: {
    error: (...a: unknown[]) => m.toastError(...a),
    success: (...a: unknown[]) => m.toastSuccess(...a),
    info: (...a: unknown[]) => m.toastInfo(...a),
  },
}));
vi.mock("@/components/documents/ScreenProtection", () => ({
  ScreenProtection: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
vi.mock("@/components/documents/DocumentSubscriptionGate", () => ({
  DocumentSubscriptionGate: () => null,
}));
vi.mock("@/lib/document-studio", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/document-studio")>();
  return {
    ...actual,
    listStudioTemplates: vi.fn().mockResolvedValue([]),
    listStudioDocuments: vi.fn().mockResolvedValue([]),
    generateStudioPdf: (...a: unknown[]) => m.generatePdf(...a),
    downloadStudioDocument: vi.fn(),
  };
});

async function renderStudio(path = "/document-studio") {
  const DocumentStudio = (await import("@/pages/DocumentStudio")).default;
  const view = render(
    <MemoryRouter initialEntries={[path]}>
      <DocumentStudio />
    </MemoryRouter>,
  );
  await screen.findByText("No saved templates yet.", {}, { timeout: 10_000 }).catch(() => undefined);
  return view;
}

const preview = () => screen.getByRole("region", { name: "Document preview" });
const currency = () => screen.getByLabelText(/Currency \(ISO 4217\)/) as HTMLInputElement;
const logoPicker = () => screen.getByLabelText("Company logo upload") as HTMLInputElement;
const file = (name: string, type: string, bytes = 1024) =>
  new File([new Uint8Array(bytes)], name, { type });

const project = (over: Record<string, unknown> = {}) => ({
  id: "p1",
  name: "Lekki duplex roof",
  project_type: "roofing_estimate",
  description: "Client wants long-span aluminium.",
  location: { city: "Lagos" },
  updated_at: "2026-12-20T10:00:00.000Z",
  project_data: {
    currency: "NGN",
    materials: [
      { name: "Roofing sheet", quantity: 40, unit: "sheet", unitPrice: 12000 },
      { name: "Ridge cap", quantity: "6", unit: "pc", unit_price: "3500" },
      { name: "Nails", quantity: 5, unit: "kg" },
    ],
  },
  ...over,
});

describe("Document Studio imports and logo", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.sessionStorage.clear();
    m.useAuth.mockReturnValue({ user: { id: "u1", email: "pro@example.com" }, isAdmin: false, loading: false });
    m.useSubscription.mockReturnValue({ isActive: true, plan: "pro" });
    m.generatePdf.mockResolvedValue(undefined);
    m.fetchProjects.mockResolvedValue({ data: [project()] });
    m.upload.mockResolvedValue({ error: null });
    m.sign.mockResolvedValue({ data: { signedUrl: "https://files.test/logo.png" }, error: null });
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("calculator hand-over", () => {
    const payload = {
      title: "Paint estimate - 3 bedroom flat",
      materials: [
        { label: "Emulsion paint 20 L", quantity: 4, unit: "bucket", unitPrice: 45000 },
        { label: "Primer 4 L", quantity: 2, unit: "tin", unitPrice: 9000 },
      ],
      notes: "Two coats on walls and ceiling.",
      document_type: "material_schedule",
      currency: "NGN",
    };

    it("fills the document: 4 × 45,000 + 2 × 9,000 = 198,000 in naira", async () => {
      stageStudioImport(payload);
      await renderStudio("/document-studio?calculatorImport=1");
      const p = within(preview());
      expect(p.getByRole("heading", { level: 2 })).toHaveTextContent("Paint estimate - 3 bedroom flat");
      expect(p.getByText("Two coats on walls and ceiling.")).toBeInTheDocument();
      expect(p.getByText("Emulsion paint 20 L")).toBeInTheDocument();
      expect(currency().value).toBe("NGN");
      expect(p.getByText(/Material subtotal:.*198,000\.00/)).toBeInTheDocument();
      expect(screen.getByLabelText("Document type")).toHaveValue("material_schedule");
      expect(m.toastInfo).toHaveBeenCalledTimes(1);
    });

    it("is used once: reopening the same link starts a blank document", async () => {
      stageStudioImport(payload);
      const first = await renderStudio("/document-studio?calculatorImport=1");
      expect(within(preview()).getByText("Emulsion paint 20 L")).toBeInTheDocument();
      first.unmount();
      await renderStudio("/document-studio?calculatorImport=1");
      expect(within(preview()).queryByText("Emulsion paint 20 L")).not.toBeInTheDocument();
    });

    it("is ignored without the calculatorImport link", async () => {
      stageStudioImport(payload);
      await renderStudio("/document-studio");
      expect(within(preview()).queryByText("Emulsion paint 20 L")).not.toBeInTheDocument();
      expect(m.toastInfo).not.toHaveBeenCalled();
    });

    it("takes a lower-case currency code as its upper-case code, so export stays open", async () => {
      stageStudioImport({ ...payload, currency: "usd" });
      await renderStudio("/document-studio?calculatorImport=1");
      expect(currency().value).toBe("USD");
      expect(screen.queryByRole("alert", { name: "Fix before export" })).not.toBeInTheDocument();
      expect(within(preview()).getByText(/Material subtotal:.*\$198,000\.00/)).toBeInTheDocument();
    });

    it("keeps the document's own currency when the calculator sends a name instead of a code", async () => {
      await renderStudio();
      const own = currency().value;
      document.body.innerHTML = "";
      stageStudioImport({ ...payload, currency: "Naira" });
      await renderStudio("/document-studio?calculatorImport=1");
      expect(currency().value).toBe(own);
      expect(screen.queryByRole("alert", { name: "Fix before export" })).not.toBeInTheDocument();
    });

    it("sends no empty paragraph to the PDF when the calculator has no notes", async () => {
      stageStudioImport({ ...payload, notes: "" });
      await renderStudio("/document-studio?calculatorImport=1");
      fireEvent.click(screen.getByRole("button", { name: /Export PDF/i }));
      await waitFor(() => expect(m.generatePdf).toHaveBeenCalledTimes(1));
      const [, config] = m.generatePdf.mock.calls[0];
      expect(config.blocks.map((b: { type: string }) => b.type)).toEqual(["heading", "materials"]);
    });

    it("turns a negative or unreadable quantity into 0 rather than a negative line", async () => {
      stageStudioImport({
        ...payload,
        materials: [
          { label: "Sand", quantity: -3, unit: "t", unitPrice: 20000 },
          { label: "Cement", quantity: "ten" as unknown as number, unit: "bag", unitPrice: 9500 },
          { label: "Gravel", quantity: 2, unit: "t", unitPrice: 30000 },
        ],
      });
      await renderStudio("/document-studio?calculatorImport=1");
      expect(within(preview()).getByText(/Material subtotal:.*60,000\.00/)).toBeInTheDocument();
      expect(screen.queryByRole("alert", { name: "Fix before export" })).not.toBeInTheDocument();
    });

    it("says so when the stored hand-over is damaged", async () => {
      window.sessionStorage.setItem("frelux.document-studio.import.v1", "{not json");
      await renderStudio("/document-studio?calculatorImport=1");
      expect(m.toastError).toHaveBeenCalledWith("The calculator data could not be imported safely.");
      expect(window.sessionStorage.getItem("frelux.document-studio.import.v1")).toBeNull();
    });
  });

  describe("saved project import", () => {
    async function importFirst() {
      fireEvent.click(screen.getByRole("button", { name: /Import from Project/i }));
      const dialog = await screen.findByRole("dialog");
      expect(await within(dialog).findByText("Lekki duplex roof")).toBeInTheDocument();
      fireEvent.click(within(dialog).getByRole("button", { name: "Import" }));
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    }

    it("lists the project with its kind in plain words", async () => {
      await renderStudio();
      fireEvent.click(screen.getByRole("button", { name: /Import from Project/i }));
      const dialog = await screen.findByRole("dialog");
      expect(await within(dialog).findByText(/roofing estimate/)).toBeInTheDocument();
    });

    it("brings in priced rows: 40 × 12,000 + 6 × 3,500 = 501,000, and names the row it left out", async () => {
      await renderStudio();
      await importFirst();
      const p = within(preview());
      expect(p.getByRole("heading", { level: 2 })).toHaveTextContent("Lekki duplex roof");
      expect(p.getByText("Roofing sheet")).toBeInTheDocument();
      expect(p.getByText("Ridge cap")).toBeInTheDocument();
      expect(p.queryByText("Nails")).not.toBeInTheDocument();
      expect(p.getByText(/Material subtotal:.*501,000\.00/)).toBeInTheDocument();
      expect(p.getByText(/Client wants long-span aluminium\./)).toBeInTheDocument();
      expect(p.getByText(/Project Location: Lagos/)).toBeInTheDocument();
      expect(p.getByText(/1 saved line item\(s\) were omitted/)).toBeInTheDocument();
      expect(currency().value).toBe("NGN");
      expect(screen.getByLabelText("Document type")).toHaveValue("material_schedule");
      expect(m.toastSuccess).toHaveBeenCalledWith("Imported data from Lekki duplex roof");
    });

    it("a BOQ project becomes a bill of quantities; one with no rows a project summary", async () => {
      m.fetchProjects.mockResolvedValue({ data: [project({ project_type: "BOQ_generator" })] });
      await renderStudio();
      await importFirst();
      expect(screen.getByLabelText("Document type")).toHaveValue("bill_of_quantities");

      document.body.innerHTML = "";
      m.fetchProjects.mockResolvedValue({ data: [project({ project_data: {} })] });
      await renderStudio();
      await importFirst();
      expect(screen.getByLabelText("Document type")).toHaveValue("project_summary");
      expect(within(preview()).queryByText("Bill of Materials / Schedule")).not.toBeInTheDocument();
    });

    it("exports exactly the imported rows", async () => {
      await renderStudio();
      await importFirst();
      fireEvent.click(screen.getByRole("button", { name: /Export PDF/i }));
      await waitFor(() => expect(m.generatePdf).toHaveBeenCalledTimes(1));
      const [, config] = m.generatePdf.mock.calls[0];
      const rows = config.blocks.find((b: { type: string }) => b.type === "materials").rows;
      expect(rows).toEqual([
        { label: "Roofing sheet", quantity: 40, unit: "sheet", unitPrice: 12000 },
        { label: "Ridge cap", quantity: 6, unit: "pc", unitPrice: 3500 },
      ]);
    });
  });

  describe("company logo", () => {
    it("uploads a PNG into the owner's folder and shows it on the document", async () => {
      await renderStudio();
      fireEvent.change(logoPicker(), { target: { files: [file("logo.png", "image/png")] } });
      expect(await within(preview()).findByRole("img", { name: "Company logo" })).toHaveAttribute(
        "src",
        "https://files.test/logo.png",
      );
      const [path, sent, options] = m.upload.mock.calls[0];
      expect(path).toMatch(/^u1\/[0-9a-f-]+\.png$/);
      expect(sent.name).toBe("logo.png");
      expect(options).toEqual({ upsert: false, contentType: "image/png" });
      expect(m.toastSuccess).toHaveBeenCalledWith("Logo uploaded and attached to template.");
    });

    it("Remove takes the logo off the document and offers the picker again", async () => {
      await renderStudio();
      fireEvent.change(logoPicker(), { target: { files: [file("logo.webp", "image/webp")] } });
      await within(preview()).findByRole("img", { name: "Company logo" });
      fireEvent.click(screen.getByRole("button", { name: "Remove" }));
      expect(within(preview()).queryByRole("img", { name: "Company logo" })).not.toBeInTheDocument();
      expect(logoPicker()).toBeEnabled();
    });

    it("refuses a PDF and a file over 2 MB without uploading", async () => {
      await renderStudio();
      fireEvent.change(logoPicker(), { target: { files: [file("logo.pdf", "application/pdf")] } });
      expect(m.toastError).toHaveBeenLastCalledWith("Please upload a PNG, JPEG, or WebP image.");
      fireEvent.change(logoPicker(), {
        target: { files: [file("big.jpg", "image/jpeg", 2 * 1024 * 1024 + 1)] },
      });
      expect(m.toastError).toHaveBeenLastCalledWith("Logo file size must not exceed 2MB.");
      expect(m.upload).not.toHaveBeenCalled();
    });

    it("accepts a file of exactly 2 MB", async () => {
      await renderStudio();
      fireEvent.change(logoPicker(), {
        target: { files: [file("ok.jpg", "image/jpeg", 2 * 1024 * 1024)] },
      });
      await waitFor(() => expect(m.upload).toHaveBeenCalledTimes(1));
      expect(m.upload.mock.calls[0][0]).toMatch(/\.jpg$/);
    });

    it("a failed upload says why, shows no logo and lets the builder try again", async () => {
      m.upload.mockResolvedValueOnce({ error: new Error("Storage is full") });
      await renderStudio();
      fireEvent.change(logoPicker(), { target: { files: [file("logo.png", "image/png")] } });
      await waitFor(() => expect(m.toastError).toHaveBeenCalledWith("Storage is full"));
      expect(within(preview()).queryByRole("img", { name: "Company logo" })).not.toBeInTheDocument();
      await waitFor(() => expect(logoPicker()).toBeEnabled());
      fireEvent.change(logoPicker(), { target: { files: [file("logo.png", "image/png")] } });
      expect(await within(preview()).findByRole("img", { name: "Company logo" })).toBeInTheDocument();
    });

    it("is closed to the free plan, with the reason on the page", async () => {
      m.useSubscription.mockReturnValue({ isActive: false, plan: "free" });
      await renderStudio();
      expect(logoPicker()).toBeDisabled();
      expect(screen.getByText(/Upgrade to Professional to upload/)).toBeInTheDocument();
    });
  });
});
