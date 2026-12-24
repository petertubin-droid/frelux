import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";

// Admin > Conversational Language Packs against an in-memory pack store.
// `saved: false` / `deleted: false` is what the query layer reports when
// row-level security refuses a write without an error.

type Pack = {
  id: string;
  language_code: string;
  category: string;
  keywords: string[];
  weight: number;
  description: string | null;
  source_reference: string;
  is_active: boolean;
  sort_order: number;
};

const db = vi.hoisted(() => ({
  packs: [] as Pack[],
  loadError: null as null | { message: string },
  loadThrows: false,
  logError: null as null | { message: string },
  rls: false,
  writes: [] as { op: string; id?: string; data?: Record<string, unknown> }[],
  next: 1,
}));

vi.mock("@/lib/estimation/queries", () => ({
  fetchConversationalPacks: vi.fn(async () => {
    if (db.loadThrows) throw new TypeError("Failed to fetch");
    if (db.loadError) return { data: [], error: db.loadError };
    return { data: db.packs.map((p) => ({ ...p, keywords: [...p.keywords] })), error: null };
  }),
  fetchConversationalParseLog: vi.fn(async () =>
    db.logError
      ? { data: [], error: db.logError }
      : {
          data: [
            {
              id: "l1",
              raw_thread: "Good afternoon, how much is paint for a 2 bedroom flat",
              detected_language: "en",
              intent: "paint",
              extracted_params: {},
              had_estimate: false,
              language_override: false,
              created_at: "2026-10-03T06:00:00Z",
            },
          ],
          error: null,
        },
  ),
  createConversationalPack: vi.fn(async (data: Record<string, unknown>) => {
    db.writes.push({ op: "create", data });
    if (db.rls) return { error: null, saved: false };
    db.packs.push({ ...(data as unknown as Pack), id: `n${db.next++}` });
    return { error: null, saved: true };
  }),
  updateConversationalPack: vi.fn(async (id: string, data: Record<string, unknown>) => {
    db.writes.push({ op: "update", id, data });
    if (db.rls) return { error: null, saved: false };
    const p = db.packs.find((x) => x.id === id)!;
    Object.assign(p, data);
    return { error: null, saved: true };
  }),
  deleteConversationalPack: vi.fn(async (id: string) => {
    db.writes.push({ op: "delete", id });
    if (db.rls) return { error: null, deleted: false };
    db.packs = db.packs.filter((x) => x.id !== id);
    return { error: null, deleted: true };
  }),
}));

beforeEach(() => {
  db.packs = [
    {
      id: "p1",
      language_code: "en",
      category: "greeting",
      keywords: ["hello", "good afternoon"],
      weight: 1,
      description: "Openers seen in chats",
      source_reference: "FRELUX conversational seed v1",
      is_active: true,
      sort_order: 110,
    },
    {
      id: "p2",
      language_code: "en",
      category: "surface_paint",
      keywords: ["paint", "painting"],
      weight: 2,
      description: null,
      source_reference: "FRELUX conversational seed v1",
      is_active: true,
      sort_order: 220,
    },
  ];
  db.loadError = null;
  db.loadThrows = false;
  db.logError = null;
  db.rls = false;
  db.writes = [];
  db.next = 1;
  window.confirm = vi.fn(() => true);
});

async function renderPage() {
  const Comp = (await import("@/pages/admin/AdminConversationalPacks")).default;
  render(
    <MemoryRouter>
      <Comp />
    </MemoryRouter>,
  );
  await screen.findByText(/hello, good afternoon/).catch(() => undefined);
}

const dialog = () => screen.getByRole("dialog");

async function fill(user: ReturnType<typeof userEvent.setup>, label: RegExp, value: string) {
  const box = within(dialog()).getByLabelText(label);
  await user.clear(box);
  if (value) await user.type(box, value);
}

describe("Admin conversational language packs", () => {
  it("names each row's buttons by language and category, not just 'en'", async () => {
    await renderPage();
    expect(screen.getByRole("button", { name: "Edit en greeting pack" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Delete en surface_paint pack" })).toBeInTheDocument();
  });

  it("creates a pack with trimmed, de-duplicated keywords and shows it", async () => {
    const user = userEvent.setup();
    await renderPage();
    await user.click(screen.getByRole("button", { name: /add pack/i }));
    await user.selectOptions(within(dialog()).getByLabelText(/^Category/), "surface_tile");
    await fill(user, /^Keywords/, " tile, Tiles ,tile, TILE,  floor tile ");
    await fill(user, /^Weight/, "1.5");
    await fill(user, /^Source reference/, "Lagos chat sample 2026-11");
    await user.click(within(dialog()).getByRole("button", { name: "Create pack" }));

    expect(await screen.findByRole("status")).toHaveTextContent("The en surface_tile pack was created.");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(db.writes[0].data).toMatchObject({
      category: "surface_tile",
      keywords: ["tile", "Tiles", "floor tile"],
      weight: 1.5,
      description: null,
      sort_order: 0,
    });
    expect(await screen.findByText("tile, Tiles, floor tile")).toBeInTheDocument();
  });

  it("shows a refused save inside the dialog, where the admin can see it", async () => {
    const user = userEvent.setup();
    await renderPage();
    await user.click(screen.getByRole("button", { name: /add pack/i }));
    await fill(user, /^Keywords/, "wetin, sabi");
    await user.click(within(dialog()).getByRole("button", { name: "Create pack" }));
    expect(within(dialog()).getByRole("alert")).toHaveTextContent(/source reference is required/i);

    await fill(user, /^Source reference/, "Pidgin phrase book p.12");
    await fill(user, /^Weight/, "");
    await user.click(within(dialog()).getByRole("button", { name: "Create pack" }));
    expect(within(dialog()).getByRole("alert")).toHaveTextContent(/Weight must be a positive number/);

    await fill(user, /^Weight/, "2");
    await fill(user, /^Sort order/, "1.5");
    await user.click(within(dialog()).getByRole("button", { name: "Create pack" }));
    expect(within(dialog()).getByRole("alert")).toHaveTextContent("Sort order must be a whole number.");
    expect(db.writes).toEqual([]);
  });

  it("clears an emptied description instead of keeping the old text", async () => {
    const user = userEvent.setup();
    await renderPage();
    await user.click(screen.getByRole("button", { name: "Edit en greeting pack" }));
    expect(within(dialog()).getByLabelText(/^Description/)).toHaveValue("Openers seen in chats");
    await fill(user, /^Description/, "");
    await user.click(within(dialog()).getByRole("button", { name: "Save changes" }));
    await screen.findByRole("status");
    expect(db.writes[0]).toMatchObject({ op: "update", id: "p1" });
    expect(db.writes[0].data).toHaveProperty("description", null);
    expect(db.packs[0].description).toBeNull();
  });

  it("says an edit was not saved when row-level security returned no row", async () => {
    db.rls = true;
    const user = userEvent.setup();
    await renderPage();
    await user.click(screen.getByRole("button", { name: "Edit en surface_paint pack" }));
    await fill(user, /^Weight/, "3");
    await user.click(within(dialog()).getByRole("button", { name: "Save changes" }));
    expect(await within(dialog()).findByRole("alert")).toHaveTextContent(
      "The en surface_paint pack was not saved.",
    );
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("keeps a pack whose delete was refused, and removes it when the delete works", async () => {
    const user = userEvent.setup();
    await renderPage();
    db.rls = true;
    await user.click(screen.getByRole("button", { name: "Delete en greeting pack" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("The en greeting pack was not deleted.");
    expect(screen.getByText(/hello, good afternoon/)).toBeInTheDocument();

    db.rls = false;
    await user.click(screen.getByRole("button", { name: "Delete en greeting pack" }));
    expect(await screen.findByRole("status")).toHaveTextContent("The en greeting pack was deleted.");
    await waitFor(() => expect(screen.queryByText(/hello, good afternoon/)).not.toBeInTheDocument());
  });

  it("does not delete when the admin cancels", async () => {
    window.confirm = vi.fn(() => false);
    const user = userEvent.setup();
    await renderPage();
    await user.click(screen.getByRole("button", { name: "Delete en greeting pack" }));
    expect(db.writes).toEqual([]);
  });

  it("does not claim 'No packs configured' when the read failed, and Try again recovers", async () => {
    db.loadThrows = true;
    const user = userEvent.setup();
    await renderPage();
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not load language packs");
    expect(screen.queryByText(/No packs configured/)).not.toBeInTheDocument();

    db.loadThrows = false;
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText(/hello, good afternoon/)).toBeInTheDocument();
  });

  it("says the parse log could not load instead of 'No parses logged yet'", async () => {
    db.logError = { message: "permission denied for table conversational_parse_log" };
    await renderPage();
    expect(await screen.findByText(/Recent parses could not be loaded/)).toBeInTheDocument();
    expect(screen.queryByText("No parses logged yet.")).not.toBeInTheDocument();
  });

  it("closes the dialog with Escape without saving", async () => {
    const user = userEvent.setup();
    await renderPage();
    await user.click(screen.getByRole("button", { name: /add pack/i }));
    expect(screen.getByRole("dialog", { name: "Add language pack" })).toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(db.writes).toEqual([]);
  });
});
