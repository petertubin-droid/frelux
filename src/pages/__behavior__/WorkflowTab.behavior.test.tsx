/**
 * Contractor project → Workflow tab (RFIs, submittals, change orders), as a
 * project owner uses it. The tab runs as it is; only the workflow reads and
 * writes, notification probes and exports stand in.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import type {
  WorkflowDocument,
  WorkflowEvent,
} from "@/lib/workflow/workflow-engine";

const q = vi.hoisted(() => ({
  fetchProjectWorkflowDocuments: vi.fn(),
  fetchWorkflowEvents: vi.fn(),
  createWorkflowDocument: vi.fn(),
  transitionWorkflowDocument: vi.fn(),
  addWorkflowComment: vi.fn(),
  addWorkflowRevision: vi.fn(),
}));
const att = vi.hoisted(() => ({
  listWorkflowAttachments: vi.fn(),
  uploadWorkflowAttachment: vi.fn(),
  deleteWorkflowAttachment: vi.fn(),
  getAttachmentUrl: vi.fn(),
}));

vi.mock("@/lib/workflow/queries", () => q);
vi.mock("@/lib/workflow/attachments", () => att);
vi.mock("@/lib/workflow/participants", () => ({
  listWorkflowParticipants: vi.fn().mockResolvedValue([]),
  inviteWorkflowParticipant: vi.fn(),
  removeWorkflowParticipant: vi.fn(),
}));
vi.mock("@/lib/workflow/exports", () => ({
  exportWorkflowDocumentsCsv: vi.fn(),
  exportWorkflowAudit: vi.fn(),
}));
vi.mock("@/lib/workflow/notifications", () => ({
  isEmailNotifyActive: vi.fn().mockResolvedValue(false),
  isPushNotifyActive: vi.fn().mockResolvedValue(false),
}));
vi.mock("@/lib/workflow/push", () => ({
  isWorkflowPushSupported: () => false,
  isWorkflowPushEnabled: vi.fn().mockResolvedValue(false),
  subscribeWorkflowPush: vi.fn(),
  unsubscribeWorkflowPush: vi.fn(),
}));

import { WorkflowTab } from "@/pages/contractor/WorkflowTab";

const base = {
  project_id: "proj-1",
  priority: "normal" as const,
  description: null,
  assignee: null,
  currency: "USD",
  revision_no: 1,
  created_by: null,
  created_at: "2026-12-01T09:00:00Z",
  updated_at: "2026-12-01T09:00:00Z",
  due_date: null,
  amount: null,
};
const rfi: WorkflowDocument = {
  ...base,
  id: "d1",
  doc_type: "rfi",
  status: "open",
  reference_code: "RFI-0001",
  title: "Slab thickness in zone B",
} as WorkflowDocument;
const submittal: WorkflowDocument = {
  ...base,
  id: "d2",
  doc_type: "submittal",
  status: "draft",
  reference_code: "SUB-0001",
  title: "Tile samples",
} as WorkflowDocument;

const created: WorkflowEvent = {
  id: "e1",
  document_id: "d1",
  event_type: "created",
  from_status: null,
  to_status: "draft",
  actor: "owner",
  note: "Created as RFI-0001",
  created_at: "2026-12-01T09:00:00Z",
};

function renderTab() {
  return render(<WorkflowTab projectId="proj-1" currency="USD" />);
}

async function expand(title: string) {
  const card = (await screen.findByText(title)).closest("li")!;
  fireEvent.click(within(card).getByRole("button", { name: "Expand details" }));
  return card;
}

beforeEach(() => {
  vi.clearAllMocks();
  q.fetchProjectWorkflowDocuments.mockResolvedValue([rfi, submittal]);
  q.fetchWorkflowEvents.mockResolvedValue([created]);
  q.createWorkflowDocument.mockResolvedValue({ id: "new" });
  q.addWorkflowComment.mockResolvedValue(undefined);
  att.listWorkflowAttachments.mockResolvedValue([]);
  att.deleteWorkflowAttachment.mockResolvedValue(undefined);
});

describe("Workflow tab", () => {
  it("shows the status change in the open card's audit trail", async () => {
    renderTab();
    const answered: WorkflowEvent = {
      ...created,
      id: "e2",
      event_type: "transition",
      from_status: "open",
      to_status: "answered",
      note: null,
      created_at: "2026-12-02T09:00:00Z",
    };
    q.transitionWorkflowDocument.mockResolvedValue({
      ...rfi,
      status: "answered",
    });
    const card = await expand("Slab thickness in zone B");
    await within(card).findByText(/Created as RFI-0001/);

    q.fetchProjectWorkflowDocuments.mockResolvedValue([
      { ...rfi, status: "answered" },
      submittal,
    ]);
    q.fetchWorkflowEvents.mockResolvedValue([created, answered]);
    fireEvent.click(within(card).getByRole("button", { name: "Answered" }));

    expect(
      await within(card).findByText("Open → Answered"),
    ).toBeInTheDocument();
    expect(q.transitionWorkflowDocument).toHaveBeenCalledWith(rfi, "answered");
    expect(within(card).queryByText("Loading history…")).toBeNull();
  });

  it("says when the history cannot be read, and Try again reads it", async () => {
    q.fetchWorkflowEvents.mockRejectedValueOnce(new Error("offline"));
    renderTab();
    const card = await expand("Slab thickness in zone B");
    const alert = await within(card).findByRole("alert");
    expect(alert).toHaveTextContent("History could not be loaded.");
    expect(within(card).queryByText("Loading history…")).toBeNull();

    fireEvent.click(within(alert).getByRole("button", { name: "Try again" }));
    expect(
      await within(card).findByText(/Created as RFI-0001/),
    ).toBeInTheDocument();
  });

  it("says a record with no events has no history, not that it is loading", async () => {
    q.fetchWorkflowEvents.mockResolvedValue([]);
    renderTab();
    const card = await expand("Slab thickness in zone B");
    expect(
      await within(card).findByText("No history recorded yet."),
    ).toBeInTheDocument();
  });

  it("does not call a project empty when its items failed to load", async () => {
    q.fetchProjectWorkflowDocuments.mockRejectedValueOnce(new Error("timeout"));
    renderTab();
    expect(
      await screen.findByText("Workflow items could not be loaded."),
    ).toBeInTheDocument();
    expect(screen.queryByText("No workflow items yet")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(
      await screen.findByText("Slab thickness in zone B"),
    ).toBeInTheDocument();
    expect(
      screen.queryByText("Workflow items could not be loaded."),
    ).toBeNull();
  });

  it("names the filtered type properly when it has no items", async () => {
    renderTab();
    await screen.findByText("Tile samples");
    fireEvent.click(screen.getByRole("tab", { name: "change orders" }));
    expect(screen.getByText("No change orders yet")).toBeInTheDocument();
    q.fetchProjectWorkflowDocuments.mockResolvedValue([submittal]);
    fireEvent.click(screen.getByRole("button", { name: "Refresh" }));
    await waitFor(() =>
      expect(q.fetchProjectWorkflowDocuments).toHaveBeenCalledTimes(2),
    );
    fireEvent.click(screen.getByRole("tab", { name: "rfi" }));
    expect(await screen.findByText("No RFIs yet")).toBeInTheDocument();
  });

  it("refuses a negative change-order amount and sends a valid one as a number", async () => {
    renderTab();
    await screen.findByText("Tile samples");
    fireEvent.click(screen.getByRole("button", { name: /New workflow item/ }));
    fireEvent.change(screen.getByLabelText("Type"), {
      target: { value: "change_order" },
    });
    fireEvent.change(screen.getByLabelText("Title"), {
      target: { value: "Terrace waterproofing" },
    });
    fireEvent.change(screen.getByLabelText("Amount (USD)"), {
      target: { value: "-250" },
    });
    // Submit the form directly: the box's min="0" only stops browsers that
    // validate natively; the page must refuse the amount itself.
    fireEvent.submit(
      screen.getByRole("button", { name: "Create" }).closest("form")!,
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Enter an amount of 0 or more.",
    );
    expect(q.createWorkflowDocument).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText("Amount (USD)"), {
      target: { value: "1250.5" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create" }));
    await waitFor(() =>
      expect(q.createWorkflowDocument).toHaveBeenCalledTimes(1),
    );
    expect(q.createWorkflowDocument.mock.calls[0][0]).toMatchObject({
      doc_type: "change_order",
      title: "Terrace waterproofing",
      amount: 1250.5,
      currency: "USD",
    });
    // The earlier refusal does not linger after a good save.
    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
  });

  it("does not carry a half-typed note onto the next card", async () => {
    renderTab();
    const first = await expand("Slab thickness in zone B");
    fireEvent.change(
      within(first).getByPlaceholderText("Add a note to the record…"),
      {
        target: { value: "Waiting on engineer" },
      },
    );
    const second = await expand("Tile samples");
    const box = within(second).getByPlaceholderText(
      "Add a note to the record…",
    );
    expect(box).toHaveValue("");
    expect(within(second).getByRole("button", { name: "Note" })).toBeDisabled();
    expect(q.addWorkflowComment).not.toHaveBeenCalled();
  });

  it("asks before deleting an attached file, naming it", async () => {
    att.listWorkflowAttachments.mockResolvedValue([
      {
        id: "a1",
        document_id: "d1",
        file_name: "zone-b.pdf",
        storage_path: "d1/zone-b.pdf",
        size_bytes: 4096,
        content_type: "application/pdf",
        uploaded_by: null,
        created_at: "2026-12-01T10:00:00Z",
      },
    ]);
    const confirm = vi.fn().mockReturnValueOnce(false);
    window.confirm = confirm;
    renderTab();
    const card = await expand("Slab thickness in zone B");
    fireEvent.click(
      await within(card).findByRole("button", { name: "Delete zone-b.pdf" }),
    );
    expect(confirm).toHaveBeenCalledWith("Delete zone-b.pdf from this record?");
    expect(att.deleteWorkflowAttachment).not.toHaveBeenCalled();

    confirm.mockReturnValueOnce(true);
    fireEvent.click(
      within(card).getByRole("button", { name: "Delete zone-b.pdf" }),
    );
    await waitFor(() =>
      expect(att.deleteWorkflowAttachment).toHaveBeenCalledTimes(1),
    );
  });

  it("shows record words in the visitor's language (French)", async () => {
    localStorage.setItem("frelux_lang", "fr");
    try {
      const { LanguageProvider } = await import("@/lib/i18n");
      q.fetchProjectWorkflowDocuments.mockResolvedValue([
        { ...rfi, priority: "high" },
        submittal,
      ]);
      q.fetchWorkflowEvents.mockResolvedValue([
        {
          ...created,
          id: "e2",
          event_type: "transition",
          from_status: "draft",
          to_status: "open",
          note: null,
          actor: "Ada",
        },
      ]);
      render(
        <LanguageProvider>
          <WorkflowTab projectId="proj-1" currency="USD" />
        </LanguageProvider>,
      );
      const card = (
        await screen.findByText("Slab thickness in zone B")
      ).closest("li")!;
      expect(within(card).getByText("Ouverte")).toBeInTheDocument();
      expect(
        within(card).getByLabelText("Priorité : Élevée"),
      ).toHaveTextContent("Élevée");
      expect(within(card).getByText("Rév. 1")).toBeInTheDocument();
      fireEvent.click(
        within(card).getByRole("button", { name: "Afficher les détails" }),
      );
      expect(
        await within(card).findByText("Brouillon → Ouverte"),
      ).toBeInTheDocument();
      expect(within(card).getByText(/par Ada/)).toBeInTheDocument();
      // Transition buttons for an open RFI.
      expect(
        within(card).getByRole("button", { name: "Répondue" }),
      ).toBeInTheDocument();
      expect(
        within(card).getByRole("button", { name: "Clôturée" }),
      ).toBeInTheDocument();
      // A reviewer is a "Réviseur", not a film critic; a viewer is not a TV viewer.
      const role = within(card).getByLabelText(
        /rôle|role/i,
      ) as HTMLSelectElement;
      const options = Array.from(role.options).map((o) =>
        o.textContent?.trim(),
      );
      expect(options).toEqual(["Réviseur", "Lecteur"]);
      expect(within(card).getByText(/Non partagé/)).toBeInTheDocument();
      expect(within(card).getByText("Ajouter un fichier")).toBeInTheDocument();
      expect(
        within(card).queryByText(/\bopen\b|\bhigh\b|Rev 1|Add file/),
      ).toBeNull();
    } finally {
      localStorage.removeItem("frelux_lang");
    }
  });

  it("does not show a slow answer for the previous project under the new one", async () => {
    let answerOld!: (docs: WorkflowDocument[]) => void;
    q.fetchProjectWorkflowDocuments.mockImplementation((projectId: string) =>
      projectId === "proj-1"
        ? new Promise<WorkflowDocument[]>((resolve) => {
            answerOld = resolve;
          })
        : Promise.resolve([
            { ...submittal, project_id: "proj-2", title: "Kerb samples" },
          ]),
    );
    const view = render(<WorkflowTab projectId="proj-1" currency="USD" />);
    view.rerender(<WorkflowTab projectId="proj-2" currency="USD" />);
    expect(await screen.findByText("Kerb samples")).toBeInTheDocument();

    answerOld([rfi]);
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByText("Slab thickness in zone B")).toBeNull();
    expect(screen.getByText("Kerb samples")).toBeInTheDocument();
  });

  it("closes the open card and its draft when switching project", async () => {
    q.fetchProjectWorkflowDocuments.mockImplementation((projectId: string) =>
      Promise.resolve(
        projectId === "proj-1" ? [rfi] : [{ ...rfi, project_id: "proj-2" }],
      ),
    );
    const view = renderTab();
    const card = await expand("Slab thickness in zone B");
    fireEvent.change(
      within(card).getByPlaceholderText("Add a note to the record…"),
      {
        target: { value: "For project one only" },
      },
    );
    view.rerender(<WorkflowTab projectId="proj-2" currency="USD" />);
    await waitFor(() =>
      expect(q.fetchProjectWorkflowDocuments).toHaveBeenCalledWith("proj-2"),
    );
    await screen.findByText("Slab thickness in zone B");
    expect(
      screen.queryByPlaceholderText("Add a note to the record…"),
    ).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Expand details" }));
    expect(
      screen.getByPlaceholderText("Add a note to the record…"),
    ).toHaveValue("");
  });
});
