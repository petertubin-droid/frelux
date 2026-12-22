// Site-wide batch C1: a contractor keeping their client list in the CRM.
// The page is real; @/lib/crm is replaced by an in-memory store with the same
// contract (throws on failure, scoped to the user), so the tests see every
// write the page makes.

import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const auth = vi.hoisted(() => ({
  user: { id: "u1" } as { id: string } | null,
}));
vi.mock("@/lib/auth", () => ({
  useAuth: () => ({ user: auth.user, loading: false, isAdmin: false }),
}));

type Client = {
  id: string;
  user_id: string;
  name: string;
  company: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  notes: string | null;
};
type Comm = {
  id: string;
  client_id: string;
  type: string;
  subject: string | null;
  body: string | null;
  created_at: string;
};

const db = vi.hoisted(() => ({
  clients: [] as Client[],
  comms: [] as Comm[],
  projects: [] as Record<string, unknown>[],
  failList: false,
  failDetail: false,
  failAddComm: false,
  next: 1,
}));

const crm = vi.hoisted(() => ({
  getClients: vi.fn(async (userId: string) => {
    if (db.failList) throw new Error("relation \"x\" does not exist");
    return db.clients.filter((c) => c.user_id === userId).map((c) => ({ ...c }));
  }),
  createClient: vi.fn(async (userId: string, input: Partial<Client>) => {
    const c: Client = {
      id: `c${db.next++}`,
      user_id: userId,
      name: input.name ?? "",
      company: input.company ?? null,
      email: input.email ?? null,
      phone: input.phone ?? null,
      address: input.address ?? null,
      notes: input.notes ?? null,
    };
    db.clients.unshift(c);
    return c;
  }),
  updateClient: vi.fn(
    async (id: string, userId: string, updates: Partial<Client>) => {
      const c = db.clients.find((x) => x.id === id && x.user_id === userId)!;
      Object.assign(c, updates);
      return c;
    },
  ),
  deleteClient: vi.fn(async (id: string) => {
    db.clients = db.clients.filter((c) => c.id !== id);
  }),
  getClientCommunications: vi.fn(async (clientId: string) => {
    if (db.failDetail) throw new Error("relation \"x\" does not exist");
    return db.comms.filter((c) => c.client_id === clientId);
  }),
  addClientCommunication: vi.fn(
    async (
      clientId: string,
      _u: string,
      input: { type: string; subject?: string; body?: string },
    ) => {
      if (db.failAddComm) throw new Error("relation \"x\" does not exist");
      const c: Comm = {
        id: `m${db.next++}`,
        client_id: clientId,
        type: input.type,
        subject: input.subject ?? null,
        body: input.body ?? null,
        created_at: "2026-12-01T09:00:00Z",
      };
      db.comms.push(c);
      return c;
    },
  ),
  deleteClientCommunication: vi.fn(async (id: string) => {
    db.comms = db.comms.filter((c) => c.id !== id);
  }),
  getClientProjects: vi.fn(async (_u: string, name: string) =>
    db.projects.filter((p) => p.client_name === name),
  ),
}));
vi.mock("@/lib/crm", () => crm);

import ClientManagement from "@/pages/ClientManagement";

function renderPage() {
  return render(
    <MemoryRouter>
      <ClientManagement />
    </MemoryRouter>,
  );
}

const seed = (over: Partial<Client> = {}): Client => ({
  id: `c${db.next++}`,
  user_id: "u1",
  name: "Ada Okafor",
  company: "Okafor Homes",
  email: "ada@example.com",
  phone: "+234 801 234 5678",
  address: "12 Allen Ave, Ikeja",
  notes: null,
  ...over,
});

beforeEach(() => {
  vi.clearAllMocks();
  auth.user = { id: "u1" };
  db.clients = [];
  db.comms = [];
  db.projects = [];
  db.failList = db.failDetail = db.failAddComm = false;
  window.confirm = vi.fn(() => true);
});

describe("Client Management: a contractor's client list", () => {
  it("signed out, it asks to sign in and reads nothing", () => {
    auth.user = null;
    renderPage();
    expect(
      screen.getByText("Please sign in to access the CRM."),
    ).toBeInTheDocument();
    expect(crm.getClients).not.toHaveBeenCalled();
  });

  it("adds a client with trimmed fields and blank optionals left empty", async () => {
    renderPage();
    expect(
      await screen.findByText(/No clients yet/),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /add client/i }));
    fireEvent.change(screen.getByLabelText(/Name/), {
      target: { value: "  Kwame Mensah  " },
    });
    fireEvent.change(screen.getByLabelText("Company"), {
      target: { value: "   " },
    });
    fireEvent.change(screen.getByLabelText("Phone"), {
      target: { value: " +233 20 123 4567 " },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create" }));

    expect(await screen.findByText("Kwame Mensah")).toBeInTheDocument();
    expect(crm.createClient).toHaveBeenCalledWith("u1", {
      name: "Kwame Mensah",
      company: undefined,
      email: undefined,
      phone: "+233 20 123 4567",
      address: undefined,
      notes: undefined,
    });
    expect(screen.getByText("1 client")).toBeInTheDocument();
  });

  it("a name of only spaces is refused, nothing is saved", async () => {
    renderPage();
    await screen.findByText(/No clients yet/);
    fireEvent.click(screen.getByRole("button", { name: /add client/i }));
    fireEvent.change(screen.getByLabelText(/Name/), {
      target: { value: "   " },
    });
    fireEvent.submit(screen.getByRole("button", { name: "Create" }));
    expect(
      await screen.findByText("Enter the client's name."),
    ).toBeInTheDocument();
    expect(crm.createClient).not.toHaveBeenCalled();
  });

  it("edits a client; clearing a field clears it, and the open details update", async () => {
    db.clients = [seed({ id: "a" })];
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: /view details/i }));
    const dialog = await screen.findByRole("dialog", { name: "Ada Okafor" });
    expect(within(dialog).getByText("Okafor Homes")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Edit Ada Okafor" }));
    fireEvent.change(screen.getByLabelText("Company"), {
      target: { value: "" },
    });
    fireEvent.change(screen.getByLabelText(/Name/), {
      target: { value: "Ada Okafor-Bello" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Update" }));

    await waitFor(() =>
      expect(crm.updateClient).toHaveBeenCalledWith("a", "u1", {
        name: "Ada Okafor-Bello",
        company: null,
        email: "ada@example.com",
        phone: "+234 801 234 5678",
        address: "12 Allen Ave, Ikeja",
        notes: null,
      }),
    );
    const updated = await screen.findByRole("dialog", {
      name: "Ada Okafor-Bello",
    });
    expect(within(updated).queryByText("Okafor Homes")).toBeNull();
  });

  it("deletes only after confirming", async () => {
    db.clients = [seed({ id: "a" }), seed({ id: "b", name: "Lena Fischer" })];
    renderPage();
    await screen.findByText("2 clients");
    vi.mocked(window.confirm).mockReturnValueOnce(false);
    fireEvent.click(screen.getByRole("button", { name: "Delete Lena Fischer" }));
    expect(crm.deleteClient).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Delete Lena Fischer" }));
    await screen.findByText("1 client");
    expect(crm.deleteClient).toHaveBeenCalledWith("b", "u1");
    expect(screen.queryByText("Lena Fischer")).toBeNull();
  });

  it("a failed load shows the error, not 'No clients yet'", async () => {
    db.failList = true;
    renderPage();
    expect(await screen.findByText("Failed to load clients")).toBeInTheDocument();
    expect(screen.queryByText(/No clients yet/)).toBeNull();
  });

  it("logs a call in the client's history; an empty log is refused", async () => {
    db.clients = [seed({ id: "a" })];
    db.projects = [
      {
        id: "p1",
        client_name: "Ada Okafor",
        name: "Duplex, Lekki",
        status: "in_progress",
        total_project_cost: 45000000,
        currency_symbol: "₦",
        created_at: "2026-10-01T00:00:00Z",
      },
    ];
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: /view details/i }));
    const dialog = await screen.findByRole("dialog", { name: "Ada Okafor" });
    expect(await within(dialog).findByText("Duplex, Lekki")).toBeInTheDocument();
    expect(within(dialog).getByText("in progress")).toBeInTheDocument();
    expect(within(dialog).getByText(/₦45,000,000\.00/)).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole("button", { name: "+ Log" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Save" }));
    expect(
      await within(dialog).findByText(
        "Add a subject or details before saving the log.",
      ),
    ).toBeInTheDocument();
    expect(crm.addClientCommunication).not.toHaveBeenCalled();

    fireEvent.change(within(dialog).getByLabelText("Communication type"), {
      target: { value: "call" },
    });
    fireEvent.change(within(dialog).getByLabelText("Subject"), {
      target: { value: " Agreed roof finish " },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save" }));
    expect(
      await within(dialog).findByText("Agreed roof finish"),
    ).toBeInTheDocument();
    expect(crm.addClientCommunication).toHaveBeenCalledWith("a", "u1", {
      type: "call",
      subject: "Agreed roof finish",
      body: undefined,
    });
  });

  it("a failed history load or log save is shown, not hidden", async () => {
    db.clients = [seed({ id: "a" })];
    db.failDetail = true;
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: /view details/i }));
    const dialog = await screen.findByRole("dialog", { name: "Ada Okafor" });
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "Could not load this client's projects and history.",
    );
    expect(within(dialog).queryByText(/No communications logged yet/)).toBeNull();
    expect(within(dialog).queryByText(/No projects linked/)).toBeNull();

    db.failDetail = false;
    db.failAddComm = true;
    fireEvent.click(within(dialog).getByRole("button", { name: "+ Log" }));
    fireEvent.change(within(dialog).getByLabelText("Subject"), {
      target: { value: "Site visit" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save" }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "Failed to save the log.",
    );
  });
});
