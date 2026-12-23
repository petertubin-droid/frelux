import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";

/**
 * Site-wide batch S30: a client looking after the jobs they posted.
 *
 * The page, pagination, the labels and the "no longer open" refusal text are
 * real. Sign-in, the listing read (`fetchMyListings`), the cancel write
 * (`cancelListing`) and SEO stand in, so each test reads exactly what the page
 * asked for and what it shows back.
 */

const fetchMyListings = vi.fn();
const cancelListing = vi.fn();
const auth = vi.hoisted(() => ({
  current: {
    user: { id: "client-1" } as { id: string } | null,
    loading: false,
  },
}));

vi.mock("@/lib/marketplace", async () => {
  const actual =
    await vi.importActual<Record<string, unknown>>("@/lib/marketplace");
  return {
    ...actual,
    fetchMyListings: (...a: unknown[]) => fetchMyListings(...a),
    cancelListing: (...a: unknown[]) => cancelListing(...a),
  };
});
vi.mock("@/lib/auth", () => ({
  useAuth: () => ({
    user: auth.current.user,
    loading: auth.current.loading,
    profile: null,
  }),
}));
vi.mock("@/lib/seo", () => ({ useSeo: () => undefined }));

type Row = Record<string, unknown>;
const job = (over: Row): Row => ({
  id: "j1",
  user_id: "client-1",
  title: "Paint 3-bedroom flat",
  project_type: "painting",
  status: "open",
  urgency: "standard",
  location_city: "Lekki",
  location_state: "Lagos",
  bid_count: 4,
  view_count: 37,
  created_at: "2026-12-01T10:00:00Z",
  ...over,
});
const page = (listings: Row[], total = listings.length) => ({
  listings,
  total,
});

function Where() {
  const l = useLocation();
  return <p data-testid="where">{`${l.pathname}${l.search}`}</p>;
}

async function renderPage() {
  const { default: MyListings } =
    await import("@/pages/marketplace/MyListings");
  render(
    <MemoryRouter initialEntries={["/marketplace/my-listings/"]}>
      <Routes>
        <Route path="/marketplace/my-listings/" element={<MyListings />} />
        <Route path="*" element={<Where />} />
      </Routes>
    </MemoryRouter>,
  );
}

const card = (title: string) =>
  screen
    .getByRole("link", { name: title })
    .closest("div.rounded-xl") as HTMLElement | null;

beforeEach(() => {
  auth.current = { user: { id: "client-1" }, loading: false };
  fetchMyListings.mockReset();
  cancelListing.mockReset();
});

describe("My Listings (S30)", () => {
  it("lists the client's jobs with trade, status, place, bids and views", async () => {
    fetchMyListings.mockResolvedValue(
      page([
        job({ urgency: "urgent" }),
        job({
          id: "j2",
          title: "Tile shop floor",
          project_type: "tiling",
          status: "awarded",
          location_state: null,
          location_city: "Accra",
          bid_count: 2,
          view_count: 9,
        }),
      ]),
    );
    await renderPage();
    expect(await screen.findByText("2 listings in total")).toBeInTheDocument();
    expect(fetchMyListings).toHaveBeenCalledWith("client-1", {
      limit: 10,
      offset: 0,
    });
    const first = card("Paint 3-bedroom flat")!;
    expect(within(first).getByText("Painting")).toBeInTheDocument();
    expect(within(first).getByText("Open")).toBeInTheDocument();
    expect(within(first).getByText("Urgent")).toBeInTheDocument();
    expect(within(first).getByText("Lekki, Lagos")).toBeInTheDocument();
    expect(within(first).getByText(/Bids:/).parentElement).toHaveTextContent(
      "Bids: 4",
    );
    expect(within(first).getByText(/Views:/).parentElement).toHaveTextContent(
      "Views: 37",
    );
    expect(
      screen.getByRole("link", { name: "Paint 3-bedroom flat" }),
    ).toHaveAttribute("href", "/marketplace/j1/");

    const second = card("Tile shop floor")!;
    expect(within(second).getByText("Awarded")).toBeInTheDocument();
    // A city with no region used to hide the whole location line.
    expect(within(second).getByText("Accra")).toBeInTheDocument();
    // Only an open job can be cancelled.
    expect(
      within(second).queryByRole("button", { name: /cancel job/i }),
    ).not.toBeInTheDocument();
  });

  it("asks before cancelling; Keep job leaves it open", async () => {
    fetchMyListings.mockResolvedValue(page([job({})]));
    await renderPage();
    fireEvent.click(
      await screen.findByRole("button", {
        name: "Cancel job: Paint 3-bedroom flat",
      }),
    );
    expect(
      screen.getByText(/professionals will no longer be able to bid/i),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Keep job" }));
    expect(cancelListing).not.toHaveBeenCalled();
    expect(
      screen.getByRole("button", { name: "Cancel job: Paint 3-bedroom flat" }),
    ).toBeInTheDocument();
  });

  it("cancels once on a double tap, says so, and shows the job as cancelled", async () => {
    fetchMyListings
      .mockResolvedValueOnce(page([job({})]))
      .mockResolvedValue(page([job({ status: "cancelled" })]));
    let finish: (v: unknown) => void = () => {};
    cancelListing.mockImplementation(() => new Promise((r) => (finish = r)));
    await renderPage();
    fireEvent.click(
      await screen.findByRole("button", { name: /cancel job: paint/i }),
    );
    const yes = screen.getByRole("button", { name: "Yes, cancel job" });
    fireEvent.click(yes);
    fireEvent.click(yes);
    expect(cancelListing).toHaveBeenCalledTimes(1);
    expect(cancelListing).toHaveBeenCalledWith("j1", "Cancelled by owner");
    finish({});
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Job cancelled.",
    );
    expect(await screen.findByText("Cancelled")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /cancel job/i }),
    ).not.toBeInTheDocument();
  });

  it("a job awarded meanwhile is not cancelled, and the page shows what it is now", async () => {
    const { LISTING_NOT_CANCELLABLE } = await vi.importActual<{
      LISTING_NOT_CANCELLABLE: string;
    }>("@/lib/marketplace");
    fetchMyListings
      .mockResolvedValueOnce(page([job({})]))
      .mockResolvedValue(page([job({ status: "awarded" })]));
    cancelListing.mockRejectedValue(new Error(LISTING_NOT_CANCELLABLE));
    await renderPage();
    fireEvent.click(
      await screen.findByRole("button", { name: /cancel job: paint/i }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Yes, cancel job" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "This job is no longer open, so it cannot be cancelled.",
    );
    expect(await screen.findByText("Awarded")).toBeInTheDocument();
  });

  it("a failed cancel says so and the job stays open to try again", async () => {
    fetchMyListings.mockResolvedValue(page([job({})]));
    cancelListing.mockRejectedValue(new Error("network down"));
    await renderPage();
    fireEvent.click(
      await screen.findByRole("button", { name: /cancel job: paint/i }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Yes, cancel job" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "We could not cancel this job. Please try again.",
    );
    expect(screen.getByText("Open")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /cancel job: paint/i }),
    ).toBeEnabled();
  });

  it("a failed read is not shown as 'no jobs yet', and Try again loads them", async () => {
    fetchMyListings
      .mockRejectedValueOnce(new Error("timeout"))
      .mockResolvedValue(page([job({})]));
    await renderPage();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "We could not load your listings just now.",
    );
    expect(
      screen.queryByText(/haven't posted any jobs/i),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/0 listings/i)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(
      await screen.findByRole("link", { name: "Paint 3-bedroom flat" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("with no jobs, offers to post the first one", async () => {
    fetchMyListings.mockResolvedValue(page([]));
    await renderPage();
    expect(
      await screen.findByText("You haven't posted any jobs yet."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /post your first job/i }),
    ).toHaveAttribute("href", "/marketplace/post/");
    expect(screen.getByText("0 listings in total")).toBeInTheDocument();
  });

  it("signed out, asks to sign in and come back, instead of spinning forever", async () => {
    auth.current = { user: null, loading: false };
    await renderPage();
    expect(
      screen.getByText("Sign in to see the jobs you have posted."),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute(
      "href",
      "/login?redirect=%2Fmarketplace%2Fmy-listings%2F",
    );
    expect(fetchMyListings).not.toHaveBeenCalled();
  });

  it("while sign-in is still being checked, it neither reads nor asks to sign in", async () => {
    auth.current = { user: null, loading: true };
    await renderPage();
    expect(screen.queryByText(/sign in to see/i)).not.toBeInTheDocument();
    expect(fetchMyListings).not.toHaveBeenCalled();
  });

  it("pages through jobs, and cancelling the last job on a page steps back", async () => {
    const ten = Array.from({ length: 10 }, (_, i) =>
      job({ id: `a${i}`, title: `Job ${i + 1}` }),
    );
    fetchMyListings.mockImplementation(
      async (_u: string, { offset }: { offset: number }) =>
        offset === 0
          ? page(ten, 11)
          : page([job({ id: "b1", title: "Job 11" })], 11),
    );
    cancelListing.mockResolvedValue({});
    await renderPage();
    expect(await screen.findByText("11 listings in total")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Next page" }));
    expect(
      await screen.findByRole("link", { name: "Job 11" }),
    ).toBeInTheDocument();
    expect(fetchMyListings).toHaveBeenLastCalledWith("client-1", {
      limit: 10,
      offset: 10,
    });

    // After the cancel, page 2 comes back empty with 10 jobs left in total.
    fetchMyListings.mockImplementation(
      async (_u: string, { offset }: { offset: number }) =>
        offset === 0 ? page(ten, 10) : page([], 10),
    );
    fireEvent.click(
      screen.getByRole("button", { name: /cancel job: job 11/i }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Yes, cancel job" }));
    expect(
      await screen.findByRole("link", { name: "Job 1" }),
    ).toBeInTheDocument();
    expect(fetchMyListings).toHaveBeenLastCalledWith("client-1", {
      limit: 10,
      offset: 0,
    });
    expect(screen.getByText("10 listings in total")).toBeInTheDocument();
  });

  it("an unknown trade or status is shown as stored rather than blank", async () => {
    fetchMyListings.mockResolvedValue(
      page([job({ project_type: "roofing", status: "on_hold" })]),
    );
    await renderPage();
    const c = card(
      await screen
        .findByRole("link", { name: /paint/i })
        .then((l) => l.textContent ?? ""),
    )!;
    expect(within(c).getByText("roofing")).toBeInTheDocument();
    expect(within(c).getByText("on_hold")).toBeInTheDocument();
  });
});
