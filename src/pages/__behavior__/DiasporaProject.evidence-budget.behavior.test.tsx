/**
 * Diaspora project workspace, second batch: filing evidence from the page,
 * removing it, the budget tiles on one basis, readable dates and labels, and
 * the page in another language.
 *
 * The page, role matrix, budget summary, evidence rules, display helpers and
 * the i18n layer are real; the data layer, role lookup, SEO and geolocation
 * stand in.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import DiasporaProject from "../DiasporaProject";

const q = vi.hoisted(() => ({
  currentUserId: vi.fn(),
  decideExpense: vi.fn(),
  decideMilestone: vi.fn(),
  fetchActivity: vi.fn(),
  fetchAttachments: vi.fn(),
  fetchDailyReports: vi.fn(),
  fetchDeliveries: vi.fn(),
  fetchExpenses: vi.fn(),
  fetchProjectMeta: vi.fn(),
  inviteParticipant: vi.fn(),
  recordDelivery: vi.fn(),
  removeAttachment: vi.fn(),
  signedEvidenceUrl: vi.fn(),
  submitDailyReport: vi.fn(),
  submitExpense: vi.fn(),
  uploadEvidence: vi.fn(),
}));
vi.mock("@/lib/diaspora/queries", () => q);
vi.mock("@/lib/seo", () => ({ useSeo: vi.fn() }));
const rpc = vi.hoisted(() => vi.fn());
vi.mock("@/lib/supabase", () => ({ supabase: { rpc } }));

const project = {
  id: "p1",
  name: "Lekki duplex",
  project_type: "Residential",
  budget: 10000000,
  currency: "NGN",
};
const expense = (over: Record<string, unknown>) => ({
  id: "e",
  category: "material",
  name: "Item",
  amount: 0,
  currency: "NGN",
  spent_at: "2026-12-02",
  status: "approved",
  receipt_path: null,
  recipient: null,
  decision_note: null,
  ...over,
});
const photo = {
  id: "a1",
  file_name: "slab-pour.jpg",
  kind: "progress",
  description: "Ground floor slab",
  gps_lat: 6.44,
  gps_lon: 3.47,
  uploaded_by: "u-site",
  captured_at: "2026-12-02T09:30:00Z",
  created_at: "2026-12-02T09:30:00Z",
};

let geo: { getCurrentPosition: ReturnType<typeof vi.fn> };

beforeEach(() => {
  vi.clearAllMocks();
  rpc.mockResolvedValue({ data: "owner", error: null });
  q.currentUserId.mockResolvedValue("u-owner");
  q.fetchProjectMeta.mockResolvedValue({ project, stages: [], members: [] });
  q.fetchDailyReports.mockResolvedValue([]);
  q.fetchExpenses.mockResolvedValue([]);
  q.fetchDeliveries.mockResolvedValue([]);
  q.fetchAttachments.mockResolvedValue([]);
  q.fetchActivity.mockResolvedValue([]);
  q.uploadEvidence.mockResolvedValue({ attachmentId: "a9", error: null });
  q.removeAttachment.mockResolvedValue({});
  q.submitExpense.mockResolvedValue({});
  q.recordDelivery.mockResolvedValue({});
  geo = {
    getCurrentPosition: vi.fn((ok: PositionCallback) =>
      ok({
        coords: { latitude: 6.4281, longitude: 3.4219 },
      } as GeolocationPosition),
    ),
  };
  Object.defineProperty(navigator, "geolocation", {
    value: geo,
    configurable: true,
  });
});
afterEach(() => {
  localStorage.removeItem("frelux_lang");
});

async function open(tab?: string, wrap?: (n: JSX.Element) => JSX.Element) {
  const tree = (
    <MemoryRouter initialEntries={["/diaspora-tracker/p1"]}>
      <Routes>
        <Route
          path="/diaspora-tracker/:projectId"
          element={<DiasporaProject />}
        />
      </Routes>
    </MemoryRouter>
  );
  render(wrap ? wrap(tree) : tree);
  await screen.findByRole("heading", { name: "Lekki duplex" });
  await waitFor(() => expect(q.currentUserId).toHaveBeenCalled());
  if (tab) fireEvent.click(screen.getByRole("button", { name: tab }));
}
const tile = (label: string) =>
  screen.getByText(label, { selector: "p" }).nextElementSibling?.textContent;
const file = (name: string, type: string, bytes = 2048) =>
  new File([new Uint8Array(bytes)], name, { type });
const pick = (f: File) =>
  fireEvent.change(screen.getByLabelText("Photo, video or document"), {
    target: { files: [f] },
  });

describe("Diaspora project: evidence", () => {
  it("uploads a site photo with its description and the device's position, then clears the form", async () => {
    await open();
    const upload = screen.getByRole("button", { name: /Upload evidence/ });
    expect(upload).toBeDisabled(); // no file yet
    pick(file("columns.jpg", "image/jpeg"));
    fireEvent.change(screen.getByLabelText("What it shows (optional)"), {
      target: { value: "  First-floor columns cast " },
    });
    fireEvent.click(upload);
    fireEvent.click(upload); // a double tap files it once
    await screen.findByText("Evidence uploaded.");
    expect(q.uploadEvidence).toHaveBeenCalledTimes(1);
    const sent = q.uploadEvidence.mock.calls[0][0];
    expect(sent).toMatchObject({
      projectId: "p1",
      kind: "progress",
      description: "First-floor columns cast",
      gps: { lat: 6.4281, lon: 3.4219 },
    });
    expect(sent.file.name).toBe("columns.jpg");
    expect(screen.getByLabelText("What it shows (optional)")).toHaveValue("");
    expect(
      screen.getByRole("button", { name: /Upload evidence/ }),
    ).toBeDisabled();
    expect(q.fetchAttachments).toHaveBeenCalledTimes(2); // reloaded
  });

  it("says when the position was not available and saves without it; GPS can be switched off", async () => {
    geo.getCurrentPosition.mockImplementation(
      (_ok: PositionCallback, fail: PositionErrorCallback) =>
        fail({ code: 1 } as GeolocationPositionError),
    );
    await open();
    pick(file("blocks.png", "image/png"));
    fireEvent.click(screen.getByRole("button", { name: /Upload evidence/ }));
    await screen.findByText(
      /location was not available, so it was saved without GPS/,
    );
    expect(q.uploadEvidence.mock.calls[0][0].gps).toBeNull();

    geo.getCurrentPosition.mockClear();
    fireEvent.click(screen.getByLabelText("Record where I am (GPS)"));
    pick(file("blocks-2.png", "image/png"));
    fireEvent.click(screen.getByRole("button", { name: /Upload evidence/ }));
    await waitFor(() => expect(q.uploadEvidence).toHaveBeenCalledTimes(2));
    expect(geo.getCurrentPosition).not.toHaveBeenCalled();
    expect(await screen.findByText("Evidence uploaded.")).toBeInTheDocument();
  });

  it("refuses a file of the wrong type or over 60 MB before uploading", async () => {
    await open();
    pick(
      file(
        "notes.docx",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      ),
    );
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Evidence must be a photo",
    );
    expect(
      screen.getByRole("button", { name: /Upload evidence/ }),
    ).toBeDisabled();

    fireEvent.change(screen.getByLabelText("Kind of evidence"), {
      target: { value: "receipt" },
    });
    pick(file("receipt.mp4", "video/mp4"));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Receipts must be a PDF, JPEG or PNG file.",
    );
    pick(file("receipt.pdf", "application/pdf"));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Kind of evidence"), {
      target: { value: "video" },
    });
    const big = file("walkthrough.mp4", "video/mp4", 8);
    Object.defineProperty(big, "size", { value: 60 * 1024 * 1024 + 1 });
    pick(big);
    expect(screen.getByRole("alert")).toHaveTextContent("60 MB or smaller");
    expect(q.uploadEvidence).not.toHaveBeenCalled();
  });

  it("names an upload the server refused", async () => {
    q.uploadEvidence.mockResolvedValueOnce({
      attachmentId: null,
      error: "new row violates row-level security policy",
    });
    await open();
    pick(file("slab.jpg", "image/jpeg"));
    fireEvent.click(screen.getByRole("button", { name: /Upload evidence/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "row-level security",
    );
    expect(screen.queryByText("Evidence uploaded.")).not.toBeInTheDocument();
  });

  it("offers receipts only to roles that may file them", async () => {
    rpc.mockResolvedValue({ data: "site_manager", error: null });
    await open();
    const kinds = Array.from(
      (screen.getByLabelText("Kind of evidence") as HTMLSelectElement).options,
    ).map((o) => o.value);
    expect(kinds).toEqual(["progress", "material", "inspection", "video"]);
  });

  it("shows each file's kind, note, GPS and time, and lets the owner remove it after confirming", async () => {
    q.fetchAttachments.mockResolvedValue([photo]);
    await open();
    expect(screen.getByText("Ground floor slab")).toBeInTheDocument();
    expect(
      screen.getByText(/Progress photo · GPS captured · 2 Dec 2026/),
    ).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", { name: "Remove slab-pour.jpg" }),
    );
    expect(q.removeAttachment).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Keep" }));
    fireEvent.click(
      screen.getByRole("button", { name: "Remove slab-pour.jpg" }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Yes, remove slab-pour.jpg" }),
    );
    await screen.findByText("Evidence removed.");
    expect(q.removeAttachment).toHaveBeenCalledWith({
      id: "a1",
      projectId: "p1",
    });
  });

  it("lets a participant remove only their own files", async () => {
    rpc.mockResolvedValue({ data: "contractor", error: null });
    q.currentUserId.mockResolvedValue("u-site");
    q.fetchAttachments.mockResolvedValue([
      photo,
      {
        ...photo,
        id: "a2",
        file_name: "rebar.jpg",
        uploaded_by: "u-other",
        gps_lat: null,
      },
    ]);
    await open();
    expect(
      await screen.findByRole("button", { name: "Remove slab-pour.jpg" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Remove rebar.jpg" }),
    ).not.toBeInTheDocument();
    expect(screen.getByText(/Progress photo · no GPS/)).toBeInTheDocument();
  });
});

describe("Diaspora project: budget, dates and language", () => {
  it("keeps Remaining on approved spend and states what pending approvals would leave", async () => {
    // Budget 10,000,000; approved 7,000,000; pending 4,000,000.
    q.fetchExpenses.mockResolvedValue([
      expense({ id: "e1", amount: 7000000 }),
      expense({ id: "e2", amount: 4000000, status: "submitted" }),
    ]);
    await open();
    // Remaining is on approved spend: 10,000,000 − 7,000,000 = 3,000,000.
    // The old tile said "Over budget ₦1,000,000" here (approved + pending)
    // while its "Remaining" figure counted approved spend only.
    expect(tile("Remaining")).toBe("₦3,000,000");
    expect(screen.queryByText("Over budget", { selector: "p" })).toBeNull();
    // …and approving the pending 4,000,000 would overshoot by 1,000,000.
    expect(
      screen.getByText(
        "If every pending expense is approved, the project will be ₦1,000,000 over budget.",
      ),
    ).toBeInTheDocument();
  });

  it("says Over budget, by approved spend, once approvals pass the budget", async () => {
    q.fetchExpenses.mockResolvedValue([
      expense({ id: "e1", amount: 10500000 }),
      expense({ id: "e2", amount: 500000, status: "submitted" }),
    ]);
    await open();
    expect(tile("Over budget")).toBe("₦500,000");
    expect(screen.getByText("100%")).toBeInTheDocument();
    expect(
      screen.getByText(
        "If every pending expense is approved, the project will be ₦1,000,000 over budget.",
      ),
    ).toBeInTheDocument();
  });

  it("states what will remain when pending spend fits", async () => {
    q.fetchExpenses.mockResolvedValue([
      expense({ id: "e1", amount: 2500000 }),
      expense({ id: "e2", amount: 1500000, status: "submitted" }),
    ]);
    await open();
    expect(tile("Remaining")).toBe("₦7,500,000");
    expect(
      screen.getByText(
        "If every pending expense is approved, ₦6,000,000 of the budget will remain.",
      ),
    ).toBeInTheDocument();
  });

  it("shows dates, categories and states as words, and sends the delivery date and payment method chosen", async () => {
    q.fetchExpenses.mockResolvedValue([
      expense({
        id: "e1",
        name: "Architect",
        amount: 450000,
        category: "professional_fees",
        status: "submitted",
      }),
    ]);
    await open("Expenses");
    const row = screen.getByText("Architect").closest("tr")!;
    expect(row).toHaveTextContent("2 Dec 2026");
    expect(row).toHaveTextContent("Professional fees");
    expect(row).toHaveTextContent("Awaiting approval");
    expect(row).not.toHaveTextContent("professional_fees");

    fireEvent.change(screen.getByLabelText("Description"), {
      target: { value: "Diesel" },
    });
    fireEvent.change(screen.getByLabelText("Amount (NGN)"), {
      target: { value: "85,000" },
    });
    fireEvent.change(screen.getByLabelText("Payment method"), {
      target: { value: "Mobile money" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Submit expense" }));
    await screen.findByText("Expense submitted for approval.");
    expect(q.submitExpense).toHaveBeenCalledWith(
      expect.objectContaining({ amount: 85000, paymentMethod: "Mobile money" }),
    );

    fireEvent.click(screen.getByRole("button", { name: "Materials" }));
    fireEvent.change(screen.getByLabelText("Material"), {
      target: { value: "Granite" },
    });
    fireEvent.change(screen.getByLabelText("Ordered"), {
      target: { value: "30" },
    });
    fireEvent.change(screen.getByLabelText("Delivered"), {
      target: { value: "30" },
    });
    fireEvent.change(screen.getByLabelText("Accepted"), {
      target: { value: "30" },
    });
    fireEvent.change(screen.getByLabelText("Delivery date"), {
      target: { value: "2026-12-20" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Record delivery/ }));
    await screen.findByText("Delivery recorded.");
    expect(q.recordDelivery).toHaveBeenCalledWith(
      expect.objectContaining({
        deliveryDate: "2026-12-20",
        quantityAccepted: 30,
      }),
    );
  });

  it("shows the workspace in the visitor's language (French), with French dates", async () => {
    localStorage.setItem("frelux_lang", "fr");
    q.fetchExpenses.mockResolvedValue([
      expense({ id: "e1", name: "Ciment", amount: 7000000 }),
    ]);
    const { LanguageProvider } = await import("@/lib/i18n");
    const fr = (await import("@/lib/i18n/locales/fr.json")).default as Record<
      string,
      string
    >;
    await open(undefined, (n) => <LanguageProvider>{n}</LanguageProvider>);
    expect(
      await screen.findByText(fr["Approved spend"], { selector: "p" }),
    ).toBeInTheDocument();
    expect(fr["Approved spend"]).not.toBe("Approved spend");
    expect(
      screen.getByRole("button", { name: fr["Expenses"] }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: fr["Recent evidence"] }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: fr["Expenses"] }));
    const row = screen.getByText("Ciment").closest("tr")!;
    expect(row).toHaveTextContent("2 déc. 2026");
    expect(row).toHaveTextContent(fr["Materials"]);
  });
});
