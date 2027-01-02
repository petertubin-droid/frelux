import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

const seo = vi.fn();
vi.mock("@/lib/seo", () => ({
  useSeo: (meta: unknown) => seo(meta),
  SITE_URL: "https://freluxtools.netlify.app",
}));

const auth = {
  user: null as null | { id: string; email_confirmed_at?: string | null },
  profile: null as null | { phone?: string | null },
};
vi.mock("@/lib/auth", () => ({ useAuth: () => auth }));

const api = {
  listCountries: vi.fn(),
  listBoards: vi.fn(),
  listLocations: vi.fn(),
  getBoardOverview: vi.fn(),
  listThreads: vi.fn(),
  getThreadBySlug: vi.fn(),
  listReplies: vi.fn(),
  trendingThreads: vi.fn(),
  registerThreadView: vi.fn(),
  createReply: vi.fn(),
  createThread: vi.fn(),
  voteOnTarget: vi.fn(),
  reportTarget: vi.fn(),
  uploadDiscussionImage: vi.fn(),
  attachThreadImages: vi.fn(),
  resolveDiscussionRedirect: vi.fn(),
  discussionAttachmentUrl: () => "https://cdn/photo.webp",
};
vi.mock("@/lib/discussions", () => api);

const countries = [
  {
    code: "NG",
    name: "Nigeria",
    slug: "nigeria",
    status: "live",
    default_currency: "NGN",
    sort_order: 1,
  },
  {
    code: "GH",
    name: "Ghana",
    slug: "ghana",
    status: "coming_soon",
    default_currency: "GHS",
    sort_order: 2,
  },
];

const boards = [
  {
    board_id: "b1",
    slug: "material-prices",
    name: "Material Prices & Market Updates",
    description:
      "What cement, rods, sand and blocks cost this week, state by state.",
    tool_slug: "/material-price-index",
    tool_label: "Check the price index for your state",
    thread_count: 4,
    reply_count: 9,
    last_activity_at: "2027-01-02T09:00:00Z",
    latest_thread_title: "Cement price in Lagos this week",
    latest_thread_slug: "cement-price-in-lagos-this-week",
  },
];

const thread = {
  id: "t1",
  country_code: "NG",
  board_id: "b1",
  author_id: "u1",
  title: "How much is a trip of sharp sand in Owerri right now?",
  slug: "how-much-is-a-trip-of-sharp-sand-in-owerri-right-now",
  body: "I need four trips for a slab. What are people paying this week?",
  location_slug: "imo",
  reply_count: 0,
  vote_score: 0,
  view_count: 3,
  is_pinned: false,
  is_locked: false,
  is_deleted: false,
  indexable: false,
  last_activity_at: "2027-01-02T09:00:00Z",
  created_at: "2027-01-02T08:00:00Z",
  updated_at: "2027-01-02T09:00:00Z",
  author: {
    id: "u1",
    full_name: "Chinedu O.",
    avatar_url: null,
    badge: "verified_engineer",
    pro_slug: "chinedu-okoro",
    supplier_slug: null,
  },
  board: {
    slug: "material-prices",
    name: "Material Prices & Market Updates",
    tool_slug: "/material-price-index",
    tool_label: "Check the price index for your state",
  },
  location_name: "Imo",
  cover_path: null,
};

const { default: DiscussionsHub } =
  await import("@/pages/discussions/DiscussionsHub");
const { default: DiscussionBoard } =
  await import("@/pages/discussions/DiscussionBoard");
const { default: DiscussionThread } =
  await import("@/pages/discussions/DiscussionThread");

function renderAt(element: React.ReactElement, path: string, pattern: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path={pattern} element={element} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  auth.user = null;
  api.listCountries.mockResolvedValue(countries);
  api.listBoards.mockResolvedValue([
    {
      id: "b1",
      country_code: "NG",
      slug: "material-prices",
      name: "Material Prices & Market Updates",
      description: "Prices this week.",
      tool_slug: null,
      tool_label: null,
      sort_order: 1,
      is_active: true,
    },
  ]);
  api.listLocations.mockResolvedValue([
    {
      id: "l1",
      country_code: "NG",
      slug: "imo",
      name: "Imo",
      kind: "state",
      sort_order: 1,
    },
  ]);
  api.getBoardOverview.mockResolvedValue(boards);
  api.listThreads.mockResolvedValue({ threads: [], total: 0 });
  api.listReplies.mockResolvedValue([]);
  api.trendingThreads.mockResolvedValue([]);
  api.getThreadBySlug.mockResolvedValue(null);
  api.registerThreadView.mockResolvedValue(undefined);
  api.resolveDiscussionRedirect.mockResolvedValue(null);
});

describe("the hub", () => {
  it("shows Nigeria live and Ghana as coming soon", async () => {
    renderAt(<DiscussionsHub />, "/discussions", "/discussions");
    expect(await screen.findByTestId("country-NG")).toBeTruthy();
    const ghana = screen.getByTestId("country-GH");
    expect(ghana.textContent).toMatch(/soon/i);
    // A coming-soon country is not a link, so nobody lands on an empty board.
    expect(ghana.closest("a")).toBeNull();
  });

  it("lists the six focused boards with their counts", async () => {
    renderAt(<DiscussionsHub />, "/discussions", "/discussions");
    const board = await screen.findByTestId("board-material-prices");
    expect(board.textContent).toContain("Material Prices & Market Updates");
    expect(screen.getByTestId("board-thread-count").textContent).toBe("4");
  });

  it("says a board has no threads rather than showing a fake one", async () => {
    api.getBoardOverview.mockResolvedValue([
      {
        ...boards[0],
        thread_count: 0,
        reply_count: 0,
        latest_thread_title: null,
        latest_thread_slug: null,
      },
    ]);
    renderAt(<DiscussionsHub />, "/discussions", "/discussions");
    const board = await screen.findByTestId("board-material-prices");
    expect(board.textContent).toMatch(/No threads yet/);
  });

  it("tells an international visitor a country is not open yet", async () => {
    renderAt(
      <DiscussionsHub />,
      "/discussions/ghana",
      "/discussions/:countrySlug",
    );
    expect(await screen.findByTestId("country-coming-soon")).toBeTruthy();
  });
});

describe("a board", () => {
  it("asks for the board's threads and shows the empty state", async () => {
    renderAt(
      <DiscussionBoard />,
      "/discussions/nigeria/material-prices",
      "/discussions/:countrySlug/:boardSlug",
    );
    expect(await screen.findByTestId("empty-board")).toBeTruthy();
    expect(api.listThreads).toHaveBeenCalledWith(
      expect.objectContaining({
        countryCode: "NG",
        boardSlug: "material-prices",
        sort: "latest",
      }),
    );
  });

  it("keeps an empty board out of the index and says why", async () => {
    api.getBoardOverview.mockResolvedValue([
      {
        ...boards[0],
        thread_count: 0,
        reply_count: 0,
        latest_thread_title: null,
        latest_thread_slug: null,
      },
    ]);
    renderAt(
      <DiscussionBoard />,
      "/discussions/nigeria/material-prices",
      "/discussions/:countrySlug/:boardSlug",
    );
    await screen.findByTestId("empty-board");
    const meta = seo.mock.calls[seo.mock.calls.length - 1]?.[0] as
      { noIndex?: boolean } | undefined;
    expect(meta?.noIndex).toBe(true);
  });

  it("renders a thread with its location and reply count", async () => {
    api.listThreads.mockResolvedValue({ threads: [thread], total: 1 });
    api.getBoardOverview.mockResolvedValue([{ ...boards[0], thread_count: 1 }]);
    renderAt(
      <DiscussionBoard />,
      "/discussions/nigeria/material-prices",
      "/discussions/:countrySlug/:boardSlug",
    );
    const row = await screen.findByTestId("thread-row");
    expect(row.textContent).toContain(
      "How much is a trip of sharp sand in Owerri right now?",
    );
    expect(row.textContent).toContain("Imo");
    expect(screen.getByTestId("thread-reply-count").textContent).toBe("0");
    expect(screen.getByTestId("author-badge").textContent).toMatch(
      /Verified engineer/,
    );
    // A board with content is indexable again.
    const meta = seo.mock.calls[seo.mock.calls.length - 1]?.[0] as
      { noIndex?: boolean } | undefined;
    expect(meta?.noIndex).toBe(false);
  });

  it("offers the calculator for the board, not a claim about the thread", async () => {
    renderAt(
      <DiscussionBoard />,
      "/discussions/nigeria/material-prices",
      "/discussions/:countrySlug/:boardSlug",
    );
    await screen.findByTestId("empty-board");
    expect(screen.getByTestId("tool-prompt").textContent).toContain(
      "Check the price index for your state",
    );
  });
});

describe("a thread", () => {
  it("keeps an unanswered thread out of the index", async () => {
    api.getThreadBySlug.mockResolvedValue(thread);
    renderAt(
      <DiscussionThread />,
      "/discussions/nigeria/material-prices/sand",
      "/discussions/:countrySlug/:boardSlug/:threadSlug",
    );
    await screen.findByTestId("no-replies");
    const meta = seo.mock.calls[seo.mock.calls.length - 1]?.[0] as {
      noIndex?: boolean;
      structuredDataArray?: Array<Record<string, unknown>>;
    };
    expect(meta?.noIndex).toBe(true);
    expect(meta?.structuredDataArray?.[0]?.["@type"]).toBe("DiscussionForumPosting");
  });

  it("indexes the thread once it has a reply", async () => {
    api.getThreadBySlug.mockResolvedValue({
      ...thread,
      reply_count: 2,
      indexable: true,
    });
    api.listReplies.mockResolvedValue([
      {
        id: "r1",
        thread_id: "t1",
        author_id: "u2",
        parent_reply_id: null,
        body: "Paid 95,000 a trip at the depot.",
        vote_score: 1,
        is_deleted: false,
        created_at: "2027-01-02T09:30:00Z",
        updated_at: "2027-01-02T09:30:00Z",
        author: {
          id: "u2",
          full_name: "Ada",
          avatar_url: null,
          badge: "verified_supplier",
          pro_slug: null,
          supplier_slug: "ada-materials",
        },
      },
    ]);
    renderAt(
      <DiscussionThread />,
      "/discussions/nigeria/material-prices/sand",
      "/discussions/:countrySlug/:boardSlug/:threadSlug",
    );
    await waitFor(() => expect(screen.getAllByTestId("reply")).toHaveLength(1));
    const meta = seo.mock.calls[seo.mock.calls.length - 1]?.[0] as {
      noIndex?: boolean;
      title?: string;
      structuredDataArray?: Array<Record<string, any>>;
    };
    expect(meta?.noIndex).toBe(false);
    expect(screen.getByText(/Paid 95,000 a trip/)).toBeTruthy();
    // The answer is in the search markup too, with who said it and when.
    const [posting, crumbs] = meta.structuredDataArray ?? [];
    expect(posting.comment).toEqual([
      {
        "@type": "Comment",
        text: "Paid 95,000 a trip at the depot.",
        datePublished: "2027-01-02T09:30:00Z",
        author: { "@type": "Person", name: "Ada" },
      },
    ]);
    expect(posting.contentLocation).toEqual({ "@type": "Place", name: "Imo, Nigeria" });
    expect(crumbs["@type"]).toBe("BreadcrumbList");
    expect(crumbs.itemListElement.map((i: { name: string }) => i.name)).toEqual([
      "Home",
      "Discussions",
      "Nigeria",
      "Material Prices & Market Updates",
      thread.title,
    ]);
    expect(meta.title?.startsWith(thread.title)).toBe(true);
  });

  it("counts one view per visit, not one per render", async () => {
    api.getThreadBySlug.mockResolvedValue(thread);
    renderAt(
      <DiscussionThread />,
      "/discussions/nigeria/material-prices/sand",
      "/discussions/:countrySlug/:boardSlug/:threadSlug",
    );
    await screen.findByTestId("no-replies");
    await waitFor(() =>
      expect(api.registerThreadView).toHaveBeenCalledTimes(1),
    );
  });

  it("asks a signed-out reader to sign in instead of showing a dead box", async () => {
    api.getThreadBySlug.mockResolvedValue(thread);
    renderAt(
      <DiscussionThread />,
      "/discussions/nigeria/material-prices/sand",
      "/discussions/:countrySlug/:boardSlug/:threadSlug",
    );
    await screen.findByTestId("no-replies");
    expect(screen.queryByLabelText("Your reply")).toBeNull();
    expect(
      screen.getByText(/to reply. Reading stays open to everyone/),
    ).toBeTruthy();
  });

  it("posts a reply and reloads the thread", async () => {
    auth.user = { id: "u1", email_confirmed_at: "2027-01-01T00:00:00Z" };
    api.getThreadBySlug.mockResolvedValue(thread);
    api.createReply.mockResolvedValue({ id: "r9", error: null });
    renderAt(
      <DiscussionThread />,
      "/discussions/nigeria/material-prices/sand",
      "/discussions/:countrySlug/:boardSlug/:threadSlug",
    );
    await screen.findByTestId("no-replies");
    fireEvent.change(screen.getByLabelText("Your reply"), {
      target: { value: "Paid 95,000 at the depot last week." },
    });
    fireEvent.click(screen.getByRole("button", { name: /Post reply/ }));
    await waitFor(() =>
      expect(api.createReply).toHaveBeenCalledWith(
        "t1",
        "Paid 95,000 at the depot last week.",
        "u1",
      ),
    );
    expect(await screen.findByText("Your reply is posted.")).toBeTruthy();
  });

  it("refuses a one-character reply before it reaches the database", async () => {
    auth.user = { id: "u1" };
    api.getThreadBySlug.mockResolvedValue(thread);
    renderAt(
      <DiscussionThread />,
      "/discussions/nigeria/material-prices/sand",
      "/discussions/:countrySlug/:boardSlug/:threadSlug",
    );
    await screen.findByTestId("no-replies");
    fireEvent.change(screen.getByLabelText("Your reply"), {
      target: { value: " " },
    });
    fireEvent.click(screen.getByRole("button", { name: /Post reply/ }));
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(api.createReply).not.toHaveBeenCalled();
  });

  it("closes replies on a locked thread", async () => {
    auth.user = { id: "u1" };
    api.getThreadBySlug.mockResolvedValue({
      ...thread,
      is_locked: true,
      reply_count: 3,
    });
    renderAt(
      <DiscussionThread />,
      "/discussions/nigeria/material-prices/sand",
      "/discussions/:countrySlug/:boardSlug/:threadSlug",
    );
    await waitFor(() =>
      expect(screen.getByText(/A moderator locked this thread/)).toBeTruthy(),
    );
    expect(screen.queryByLabelText("Your reply")).toBeNull();
  });

  it("says a missing thread is missing", async () => {
    api.getThreadBySlug.mockResolvedValue(null);
    renderAt(
      <DiscussionThread />,
      "/discussions/nigeria/material-prices/gone",
      "/discussions/:countrySlug/:boardSlug/:threadSlug",
    );
    expect(await screen.findByText("That thread is not here")).toBeTruthy();
  });

  it("sends an old thread address to its new one", async () => {
    api.getThreadBySlug.mockImplementation(async (_c: string, _b: string, slug: string) =>
      slug === "how-much-is-a-trip-of-sharp-sand-in-nigeria"
        ? { ...thread, slug, board: { ...thread.board, slug: "building-material-prices" } }
        : null,
    );
    api.resolveDiscussionRedirect.mockResolvedValue(
      "/discussions/nigeria/building-material-prices/how-much-is-a-trip-of-sharp-sand-in-nigeria",
    );
    render(
      <MemoryRouter initialEntries={["/discussions/nigeria/material-prices/what-is-a-trip-of-sharp-sand-going-for-in-your-state-this-week"]}>
        <Routes>
          <Route path="/discussions/:countrySlug/:boardSlug/:threadSlug" element={<DiscussionThread />} />
        </Routes>
      </MemoryRouter>,
    );
    await screen.findByText(thread.title);
    expect(api.resolveDiscussionRedirect).toHaveBeenCalledWith(
      "/discussions/nigeria/material-prices/what-is-a-trip-of-sharp-sand-going-for-in-your-state-this-week",
    );
    expect(screen.queryByText("That thread is not here")).toBeNull();
    const meta = seo.mock.calls[seo.mock.calls.length - 1]?.[0] as { canonicalPath?: string };
    expect(meta.canonicalPath).toBe(
      "/discussions/nigeria/building-material-prices/how-much-is-a-trip-of-sharp-sand-in-nigeria",
    );
  });

  it("still says missing when no move is recorded", async () => {
    api.resolveDiscussionRedirect.mockResolvedValue(null);
    renderAt(
      <DiscussionThread />,
      "/discussions/nigeria/building-material-prices/never-existed",
      "/discussions/:countrySlug/:boardSlug/:threadSlug",
    );
    expect(await screen.findByText("That thread is not here")).toBeTruthy();
  });
});

describe("renamed boards", () => {
  it("sends an old board address to the new board, keeping the filters", async () => {
    api.getBoardOverview.mockResolvedValue([{ ...boards[0], slug: "building-material-prices" }]);
    api.resolveDiscussionRedirect.mockResolvedValue("/discussions/nigeria/building-material-prices");
    render(
      <MemoryRouter initialEntries={["/discussions/nigeria/material-prices?state=imo"]}>
        <Routes>
          <Route path="/discussions/:countrySlug/:boardSlug" element={<DiscussionBoard />} />
        </Routes>
      </MemoryRouter>,
    );
    await waitFor(() =>
      expect(api.resolveDiscussionRedirect).toHaveBeenCalledWith("/discussions/nigeria/material-prices"),
    );
    await waitFor(() => {
      const meta = seo.mock.calls[seo.mock.calls.length - 1]?.[0] as { canonicalPath?: string };
      expect(meta.canonicalPath).toBe("/discussions/nigeria/building-material-prices");
    });
  });

  it("titles a board by its search name and lists only answered threads in its markup", async () => {
    api.getBoardOverview.mockResolvedValue([{ ...boards[0], thread_count: 2 }]);
    api.listThreads.mockResolvedValue({
      threads: [
        { ...thread, id: "a", slug: "answered", reply_count: 3 },
        { ...thread, id: "b", slug: "unanswered", reply_count: 0 },
      ],
      total: 2,
    });
    renderAt(
      <DiscussionBoard />,
      "/discussions/nigeria/material-prices",
      "/discussions/:countrySlug/:boardSlug",
    );
    await waitFor(() => {
      const meta = seo.mock.calls[seo.mock.calls.length - 1]?.[0] as {
        title?: string;
        structuredDataArray?: Array<Record<string, any>>;
      };
      expect(meta.title).toBe("Material Prices & Market Updates | FRELUX Forum");
      const list = meta.structuredDataArray?.[0]?.mainEntity?.itemListElement ?? [];
      expect(list.map((i: { url: string }) => i.url)).toEqual([
        "https://freluxtools.netlify.app/discussions/nigeria/material-prices/answered",
      ]);
    });
  });
});
