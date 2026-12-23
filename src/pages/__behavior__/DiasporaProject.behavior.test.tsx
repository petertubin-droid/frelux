/**
 * Diaspora tracker, one project's workspace (`/diaspora-tracker/:projectId`).
 *
 * The page, the role matrix, the budget summary and the delivery check run for
 * real; only the data layer, the role lookup and SEO stand in. Each test
 * checks what the viewer sees and exactly what the page sends.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  render,
  screen,
  fireEvent,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import DiasporaProject from "../DiasporaProject";
import { readNumber } from "@/lib/diaspora/permissions";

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
  budget: 25000000,
  currency: "NGN",
};
const expense = (over: Record<string, unknown>) => ({
  id: "e",
  category: "material",
  name: "Item",
  amount: 0,
  currency: "NGN",
  spent_at: "2026-12-01",
  status: "approved",
  receipt_path: null,
  recipient: null,
  decision_note: null,
  ...over,
});
const expenses = [
  expense({ id: "e1", name: "Cement, 300 bags", amount: 4000000 }),
  expense({ id: "e2", name: "Blocks", amount: 1500000 }),
  expense({
    id: "e3",
    name: "Iron rods",
    amount: 2000000,
    status: "submitted",
  }),
  expense({ id: "e4", name: "Architect", amount: 300, currency: "USD" }),
];
const stages = [
  { id: "s1", stage_name: "Foundation", status: "submitted" },
  { id: "s2", stage_name: "Blockwork", status: "pending" },
];

function setRole(role: string) {
  rpc.mockResolvedValue({ data: role, error: null });
}

beforeEach(() => {
  vi.clearAllMocks();
  setRole("owner");
  q.currentUserId.mockResolvedValue("u-owner");
  q.fetchProjectMeta.mockResolvedValue({ project, stages, members: [] });
  q.fetchDailyReports.mockResolvedValue([]);
  q.fetchExpenses.mockResolvedValue(expenses);
  q.fetchDeliveries.mockResolvedValue([]);
  q.fetchAttachments.mockResolvedValue([]);
  q.fetchActivity.mockResolvedValue([]);
  for (const fn of [
    q.submitDailyReport,
    q.submitExpense,
    q.decideExpense,
    q.recordDelivery,
    q.decideMilestone,
  ])
    fn.mockResolvedValue({});
});

async function open(tab?: string) {
  render(
    <MemoryRouter initialEntries={["/diaspora-tracker/p1"]}>
      <Routes>
        <Route
          path="/diaspora-tracker/:projectId"
          element={<DiasporaProject />}
        />
      </Routes>
    </MemoryRouter>,
  );
  await screen.findByRole("heading", { name: "Lekki duplex" });
  await waitFor(() => expect(rpc).toHaveBeenCalled());
  if (tab) fireEvent.click(screen.getByRole("button", { name: tab }));
}
const field = (label: string) => screen.getByLabelText(label);
const type = (label: string, value: string) =>
  fireEvent.change(field(label), { target: { value } });
const tile = (label: string) =>
  screen.getByText(label, { selector: "p" }).nextElementSibling?.textContent;

describe("Diaspora project workspace", () => {
  it("adds approved spend in the project's currency only and says what it left out", async () => {
    await open();
    // 4,000,000 + 1,500,000 approved; 2,000,000 waiting; the USD 300 fee is
    // listed but not converted.
    expect(tile("Budget")).toBe("₦25,000,000");
    expect(tile("Approved spend")).toBe("₦5,500,000");
    expect(tile("Pending approval")).toBe("₦2,000,000");
    expect(tile("Remaining")).toBe("₦19,500,000");
    expect(screen.getByText("22%")).toBeInTheDocument(); // 5.5 / 25
    expect(
      screen.getByText(/Expenses in USD are listed but not added/),
    ).toBeInTheDocument();
    expect(screen.getByText(/1 expense awaiting approval/)).toBeInTheDocument();
  });

  it("says a failed read failed, instead of showing an empty ledger, and Try again recovers", async () => {
    q.fetchExpenses.mockRejectedValueOnce(new Error("network"));
    render(
      <MemoryRouter initialEntries={["/diaspora-tracker/p1"]}>
        <Routes>
          <Route
            path="/diaspora-tracker/:projectId"
            element={<DiasporaProject />}
          />
        </Routes>
      </MemoryRouter>,
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "We could not load this project",
    );
    expect(screen.queryByText(/not available to you/)).not.toBeInTheDocument();
    expect(screen.queryByText("₦0")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await screen.findByRole("heading", { name: "Lekki duplex" });
    expect(tile("Approved spend")).toBe("₦5,500,000");
  });

  it("tells someone without access that the project is not available", async () => {
    q.fetchProjectMeta.mockResolvedValue({
      project: null,
      stages: [],
      members: [],
    });
    render(
      <MemoryRouter initialEntries={["/diaspora-tracker/p1"]}>
        <Routes>
          <Route
            path="/diaspora-tracker/:projectId"
            element={<DiasporaProject />}
          />
        </Routes>
      </MemoryRouter>,
    );
    expect(
      await screen.findByText(/This project is not available to you/),
    ).toBeInTheDocument();
  });

  it("refuses a worker count that is not a whole number, and sends a report once with trimmed text", async () => {
    setRole("site_manager");
    await open("Site reports");
    type("Work completed", "  Cast ground-floor columns  ");
    const submit = screen.getByRole("button", { name: "Submit daily report" });
    for (const bad of ["abc", "2.5"]) {
      type("Workers present", bad);
      expect(screen.getByRole("alert")).toHaveTextContent(
        "workers present as a whole number",
      );
      expect(submit).toBeDisabled();
    }
    type("Workers present", "6");
    type("Delays and issues", " Rain after 2pm ");
    fireEvent.click(submit);
    fireEvent.click(submit);
    await screen.findByText("Report submitted.");
    expect(q.submitDailyReport).toHaveBeenCalledTimes(1);
    expect(q.submitDailyReport).toHaveBeenCalledWith(
      expect.objectContaining({
        projectId: "p1",
        workers: 6,
        workPerformed: "Cast ground-floor columns",
        delays: "Rain after 2pm",
      }),
    );
    expect(field("Work completed")).toHaveValue("");
  });

  it("lets a contractor submit an expense typed with commas, but not approve one", async () => {
    setRole("contractor");
    await open("Expenses");
    expect(
      screen.getByText("Only the project owner can approve expenditure."),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Approve Iron rods/ }),
    ).not.toBeInTheDocument();
    type("Description", "  Sand, 2 trips ");
    type("Amount (NGN)", "-5");
    expect(screen.getByRole("alert")).toHaveTextContent(
      "number above 0, in NGN",
    );
    type("Amount (NGN)", "1,250,000");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Submit expense" }));
    await screen.findByText("Expense submitted for approval.");
    expect(q.submitExpense).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "Sand, 2 trips",
        amount: 1250000,
        currency: "NGN",
      }),
    );
  });

  it("only announces an approval that saved; a refused one is named", async () => {
    await open("Expenses");
    q.decideExpense.mockResolvedValueOnce({
      error: "This was not saved: your role on this project does not allow it",
    });
    fireEvent.click(screen.getByRole("button", { name: "Approve Iron rods" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "This was not saved",
    );
    expect(screen.queryByText("Expense approved.")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Approve Iron rods" }));
    await screen.findByText("Expense approved.");
    expect(q.decideExpense).toHaveBeenLastCalledWith({
      id: "e3",
      projectId: "p1",
      decision: "approved",
    });
  });

  it("refuses a delivery with more accepted than delivered or a blank quantity, and shows the shortfall", async () => {
    setRole("site_manager");
    q.fetchDeliveries.mockResolvedValue([
      {
        id: "d1",
        description: "Cement",
        quantity_ordered: 100,
        quantity_delivered: 95,
        quantity_accepted: 93,
        supplier: "Dangote depot",
        delivery_date: "2026-12-02",
      },
    ]);
    await open("Materials");
    const row = screen.getByText("Cement").closest("tr")!;
    expect(within(row).getByText("5 short, 2 rejected")).toBeInTheDocument();

    const description = screen.getAllByRole("textbox")[0];
    fireEvent.change(description, { target: { value: " Sharp sand " } });
    const inputs = screen.getAllByRole("textbox");
    const [ordered, delivered, accepted] = inputs.slice(1, 4);
    fireEvent.change(ordered, { target: { value: "10" } });
    fireEvent.change(delivered, { target: { value: "10" } });
    expect(screen.getByRole("alert")).toHaveTextContent(
      "quantity ordered, delivered and accepted",
    );
    fireEvent.change(accepted, { target: { value: "12" } });
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Accepted cannot be more than was delivered.",
    );
    const record = screen.getByRole("button", { name: /Record delivery/ });
    expect(record).toBeDisabled();
    fireEvent.change(accepted, { target: { value: "9" } });
    fireEvent.click(record);
    await screen.findByText("Delivery recorded.");
    expect(q.recordDelivery).toHaveBeenCalledWith(
      expect.objectContaining({
        description: "Sharp sand",
        quantityOrdered: 10,
        quantityDelivered: 10,
        quantityAccepted: 9,
        unitPrice: null,
      }),
    );
  });

  it("asks only the owner or inspector to decide a submitted milestone", async () => {
    setRole("inspector");
    await open("Milestones");
    expect(
      screen.getByText(/1 milestone\s*awaiting your decision/),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Dispute" }));
    await screen.findByText("Milestone disputed.");
    expect(q.decideMilestone).toHaveBeenCalledWith({
      id: "s1",
      projectId: "p1",
      decision: "disputed",
    });
  });

  it("does not ask a contractor to decide a milestone", async () => {
    setRole("contractor");
    await open("Milestones");
    expect(
      screen.queryByText(/awaiting your decision/),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Approve" }),
    ).not.toBeInTheDocument();
  });

  it("says when the viewer's role could not be checked, and Try again restores the actions", async () => {
    rpc.mockResolvedValueOnce({ data: null, error: { message: "timeout" } });
    await open("Expenses");
    expect(screen.getByRole("alert")).toHaveTextContent(
      "We could not check your role",
    );
    expect(
      screen.queryByRole("button", { name: "Approve Iron rods" }),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(
      await screen.findByRole("button", { name: "Approve Iron rods" }),
    ).toBeInTheDocument();
  });

  it("invites by a full email address, lower-cased, and shows the link", async () => {
    q.inviteParticipant.mockResolvedValue({
      link: "https://frelux.test/diaspora-tracker/invite?token=t1",
      error: null,
    });
    await open("Team");
    const create = screen.getByRole("button", { name: /Create invitation/ });
    type("Email of the person you are inviting", "ada@example");
    expect(create).toBeDisabled();
    type("Email of the person you are inviting", " Ada@Example.com ");
    fireEvent.click(create);
    await screen.findByText("Invitation created. It expires in 72 hours.");
    expect(q.inviteParticipant).toHaveBeenCalledWith({
      projectId: "p1",
      email: "ada@example.com",
      role: "site_manager",
    });
    expect(
      screen.getByText("https://frelux.test/diaspora-tracker/invite?token=t1"),
    ).toBeInTheDocument();
  });
});

describe("readNumber", () => {
  it("accepts separators and refuses anything else", () => {
    expect(readNumber("1,250,000")).toBe(1250000);
    expect(readNumber(" 12.5 ")).toBe(12.5);
    for (const bad of ["", "abc", "-5", "1.2.3", "5kg"])
      expect(readNumber(bad)).toBeNull();
  });
});
