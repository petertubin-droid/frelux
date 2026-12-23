import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { HEADER_IMAGE_LIBRARY } from "@/config/page-header-images";

// Admin > Header Images against an in-memory header_image_overrides table.
// Row-level security refusals come back as PostgREST reports them: no
// error and no rows.

const state = vi.hoisted(() => ({
  rows: [] as { route: string; image_url: string }[],
  loadError: null as null | { message: string },
  rlsBlocksWrites: false,
  writes: [] as { op: string; route?: string; image_url?: string }[],
}));

vi.mock("@/lib/supabase", () => {
  function from(table: string) {
    if (table !== "header_image_overrides") throw new Error(`unexpected ${table}`);
    let op: "select" | "upsert" | "delete" = "select";
    let payload: { route: string; image_url: string } | null = null;
    let route: string | undefined;
    const chain: Record<string, unknown> = {};
    const run = () => {
      if (op === "select") {
        if (state.loadError) return Promise.resolve({ data: null, error: state.loadError });
        return Promise.resolve({ data: state.rows.map((r) => ({ ...r })), error: null });
      }
      state.writes.push({ op, route: payload?.route ?? route, image_url: payload?.image_url });
      if (state.rlsBlocksWrites) return Promise.resolve({ data: [], error: null });
      if (op === "upsert") {
        state.rows = state.rows.filter((r) => r.route !== payload!.route);
        state.rows.push({ ...payload! });
        return Promise.resolve({ data: [{ route: payload!.route }], error: null });
      }
      const had = state.rows.some((r) => r.route === route);
      state.rows = state.rows.filter((r) => r.route !== route);
      return Promise.resolve({ data: had ? [{ route }] : [], error: null });
    };
    chain.select = vi.fn(() => chain);
    chain.eq = vi.fn((_c: string, v: string) => {
      route = v;
      return chain;
    });
    chain.upsert = vi.fn((p: { route: string; image_url: string }) => {
      op = "upsert";
      payload = p;
      return chain;
    });
    chain.delete = vi.fn(() => {
      op = "delete";
      return chain;
    });
    chain.then = (res: (v: unknown) => unknown, rej?: (e: unknown) => unknown) =>
      run().then(res, rej);
    return chain;
  }
  return { supabase: { from }, isSupabaseConfigured: true };
});

// The site-wide loader is cached and swallows errors; the admin must not
// rely on it. Make it lie, so a test fails if the page reads it.
vi.mock("@/lib/header-image-overrides", () => ({
  fetchHeaderImageOverrides: vi.fn().mockResolvedValue({}),
  resetHeaderImageOverridesCache: vi.fn(),
  useHeaderImageOverrides: vi.fn(() => ({})),
}));

vi.mock("@/lib/queries", () => ({
  fetchMediaFolders: vi.fn().mockResolvedValue({ data: [], error: null }),
  fetchMediaItems: vi.fn().mockResolvedValue({ data: [], error: null }),
  uploadMediaImage: vi.fn(),
  deleteMediaItem: vi.fn().mockResolvedValue({ error: null }),
}));

const pick = HEADER_IMAGE_LIBRARY[1];
const other = HEADER_IMAGE_LIBRARY[2];

beforeEach(() => {
  state.rows = [];
  state.loadError = null;
  state.rlsBlocksWrites = false;
  state.writes = [];
  window.confirm = vi.fn(() => true);
});

async function renderPage() {
  const Comp = (await import("@/pages/admin/AdminHeaderImages")).default;
  render(
    <MemoryRouter>
      <Comp />
    </MemoryRouter>,
  );
}

async function search(user: ReturnType<typeof userEvent.setup>, q: string) {
  const box = await screen.findByRole("searchbox", { name: "Search pages" });
  await user.clear(box);
  await user.type(box, q);
}

const card = (title: string) => screen.getByRole("group", { name: title });

describe("Admin header images", () => {
  it("reads the saved images from the table, not the cached site loader", async () => {
    state.rows = [{ route: "/paint-calculator", image_url: pick.src }];
    await renderPage();
    expect(await screen.findByText(/1 custom/)).toBeInTheDocument();
    expect(within(card("Painting Calculator")).getByText("Custom")).toBeInTheDocument();
    expect(
      within(card("Painting Calculator")).getByRole("button", { name: "Reset Painting Calculator" }),
    ).toBeInTheDocument();
  });

  it("says when the current images could not load and hides the grid, with Try again", async () => {
    state.loadError = { message: "permission denied" };
    const user = userEvent.setup();
    await renderPage();
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Couldn't load header images");
    // Before, this read "0 custom" over a grid of defaults, as if nothing were set.
    expect(screen.getByText(/custom count unknown/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Change / })).not.toBeInTheDocument();

    state.loadError = null;
    state.rows = [{ route: "/paint-calculator", image_url: pick.src }];
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText(/1 custom/)).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("saves a library image for a page and marks it custom", async () => {
    const user = userEvent.setup();
    await renderPage();
    await search(user, "/tile-calculator");
    await user.click(screen.getByRole("button", { name: "Change Tile Calculator" }));
    await user.click(within(card("Tile Calculator")).getByTitle(pick.label));

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Saved: /tile-calculator now uses a custom header image.",
    );
    expect(state.rows).toEqual([{ route: "/tile-calculator", image_url: pick.src }]);
    expect(within(card("Tile Calculator")).getByText("Custom")).toBeInTheDocument();
    expect(screen.getByText(/1 custom/)).toBeInTheDocument();
  });

  it("says a save was refused by row-level security instead of 'Saved'", async () => {
    state.rlsBlocksWrites = true;
    const user = userEvent.setup();
    await renderPage();
    await search(user, "/tile-calculator");
    await user.click(screen.getByRole("button", { name: "Change Tile Calculator" }));
    await user.click(within(card("Tile Calculator")).getByTitle(pick.label));

    expect(await screen.findByRole("alert")).toHaveTextContent("/tile-calculator was not saved.");
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(within(card("Tile Calculator")).queryByText("Custom")).not.toBeInTheDocument();
  });

  it("says a reset was refused instead of 'back to its default'", async () => {
    state.rows = [{ route: "/paint-calculator", image_url: pick.src }];
    const user = userEvent.setup();
    await renderPage();
    state.rlsBlocksWrites = true;
    await user.click(await screen.findByRole("button", { name: "Reset Painting Calculator" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("/paint-calculator was not reset.");
    expect(within(card("Painting Calculator")).getByText("Custom")).toBeInTheDocument();

    state.rlsBlocksWrites = false;
    await user.click(screen.getByRole("button", { name: "Reset Painting Calculator" }));
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Reset: /paint-calculator is back to its niche default.",
    );
    expect(within(card("Painting Calculator")).queryByText("Custom")).not.toBeInTheDocument();
    expect(state.rows).toEqual([]);
  });

  it("does not reset when the admin cancels", async () => {
    state.rows = [{ route: "/paint-calculator", image_url: pick.src }];
    window.confirm = vi.fn(() => false);
    const user = userEvent.setup();
    await renderPage();
    await user.click(await screen.findByRole("button", { name: "Reset Painting Calculator" }));
    expect(state.writes).toEqual([]);
  });

  it("tells the admin when a page shows an image inherited from its parent route", async () => {
    state.rows = [{ route: "/colors", image_url: pick.src }];
    const user = userEvent.setup();
    await renderPage();
    await search(user, "/colors");
    const child = card("Compare Colors");
    expect(child).toHaveTextContent("Uses the custom image set for /colors.");
    expect(within(child).queryByText("Custom")).not.toBeInTheDocument();

    // Giving the child its own image ends the inheritance.
    await user.click(within(child).getByRole("button", { name: /^Change / }));
    await user.click(within(child).getByTitle(other.label));
    await screen.findByRole("status");
    expect(child).not.toHaveTextContent("Uses the custom image set for /colors.");
    expect(within(child).getByText("Custom")).toBeInTheDocument();
  });

  it("does not write again when the chosen image is already the page's image", async () => {
    state.rows = [{ route: "/paint-calculator", image_url: pick.src }];
    const user = userEvent.setup();
    await renderPage();
    await user.click(await screen.findByRole("button", { name: "Change Painting Calculator" }));
    const current = within(card("Painting Calculator")).getByTitle(pick.label);
    expect(current).toHaveAttribute("aria-pressed", "true");
    await user.click(current);
    expect(await screen.findByRole("status")).toHaveTextContent(
      "/paint-calculator already uses that image.",
    );
    expect(state.writes).toEqual([]);
  });

  it("keeps the latest message on screen when an earlier one's timer runs out", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      await renderPage();
      await search(user, "/tile-calculator");
      await user.click(screen.getByRole("button", { name: "Change Tile Calculator" }));
      await user.click(within(card("Tile Calculator")).getByTitle(pick.label));
      await screen.findByRole("status");

      vi.advanceTimersByTime(2000);
      await user.click(screen.getByRole("button", { name: "Change Tile Calculator" }));
      await user.click(within(card("Tile Calculator")).getByTitle(other.label));
      await waitFor(() =>
        expect(state.rows).toEqual([{ route: "/tile-calculator", image_url: other.src }]),
      );
      // The first message's timer (set 2 s ago) would have fired at 2.5 s.
      vi.advanceTimersByTime(1500);
      expect(screen.getByRole("status")).toHaveTextContent("Saved: /tile-calculator");
    } finally {
      vi.useRealTimers();
    }
  });
});
