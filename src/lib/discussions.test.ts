import { beforeEach, describe, expect, it, vi } from "vitest";

const rpc = vi.fn();
const from = vi.fn();
const uploadStoredFile = vi.fn();

vi.mock("@/lib/supabase", () => ({
  supabase: {
    rpc: (...a: unknown[]) => rpc(...a),
    from: (...a: unknown[]) => from(...a),
  },
  isSupabaseConfigured: true,
}));

vi.mock("@/lib/storage/files", () => ({
  uploadStoredFile: (...a: unknown[]) => uploadStoredFile(...a),
}));

vi.mock("@/lib/discussions-images", () => ({
  compressDiscussionImage: async () => ({
    blob: new Blob(["webp"], { type: "image/webp" }),
    width: 1600,
    height: 1200,
    error: null,
  }),
}));

/** A chainable stand-in for a PostgREST builder. */
function builder(result: { data?: unknown; error?: unknown }) {
  const chain: Record<string, unknown> = {};
  const self = () => chain;
  for (const method of [
    "select",
    "eq",
    "order",
    "limit",
    "insert",
    "upsert",
    "delete",
    "update",
  ]) {
    chain[method] = vi.fn(self);
  }
  chain.single = vi.fn(async () => result);
  chain.then = (
    resolve: (v: unknown) => unknown,
    reject?: (e: unknown) => unknown,
  ) => Promise.resolve(result).then(resolve, reject);
  return chain;
}

const api = await import("@/lib/discussions");

beforeEach(() => {
  rpc.mockReset();
  from.mockReset();
  uploadStoredFile.mockReset();
});

describe("reading a board", () => {
  it("asks the database for the list and maps the author and badge", async () => {
    rpc.mockResolvedValue({
      data: [
        {
          id: "t1",
          country_code: "NG",
          board_slug: "material-prices",
          board_name: "Material Prices & Market Updates",
          title: "How much is a trip of sharp sand in Owerri right now?",
          slug: "how-much-is-a-trip-of-sharp-sand-in-owerri-right-now",
          body: "Four trips for a slab.",
          location_slug: "imo",
          location_name: "Imo",
          reply_count: 3,
          vote_score: 2,
          view_count: 41,
          is_pinned: false,
          is_locked: false,
          indexable: true,
          created_at: "2027-01-01T10:00:00Z",
          last_activity_at: "2027-01-02T10:00:00Z",
          author_id: "u1",
          author_name: "Chinedu O.",
          author_avatar: null,
          author_badge: "verified_engineer",
          author_pro_slug: "chinedu-okoro",
          cover_path: null,
          total_count: 12,
        },
      ],
      error: null,
    });

    const { threads, total } = await api.listThreads({
      countryCode: "NG",
      boardSlug: "material-prices",
      sort: "latest",
      page: 2,
      pageSize: 20,
    });

    expect(rpc).toHaveBeenCalledWith("discussion_thread_list", {
      p_country: "NG",
      p_board: "material-prices",
      p_location: null,
      p_search: null,
      p_sort: "latest",
      p_limit: 20,
      p_offset: 20,
    });
    expect(total).toBe(12);
    expect(threads[0].author?.badge).toBe("verified_engineer");
    expect(threads[0].author?.pro_slug).toBe("chinedu-okoro");
    expect(threads[0].board?.slug).toBe("material-prices");
    expect(threads[0].location_name).toBe("Imo");
    expect(threads[0].indexable).toBe(true);
  });

  it("returns an empty board rather than inventing content", async () => {
    rpc.mockResolvedValue({ data: [], error: null });
    const { threads, total } = await api.listThreads({ countryCode: "NG" });
    expect(threads).toEqual([]);
    expect(total).toBe(0);
  });

  it("returns nothing when the query fails instead of throwing at the page", async () => {
    rpc.mockResolvedValue({ data: null, error: { message: "boom" } });
    expect((await api.listThreads({ countryCode: "NG" })).threads).toEqual([]);
    expect(
      await api.getThreadBySlug("nigeria", "material-prices", "x"),
    ).toBeNull();
  });

  it("reads one thread by its URL, with the board's calculator", async () => {
    rpc.mockResolvedValue({
      data: [
        {
          id: "t1",
          country_code: "NG",
          board_slug: "material-prices",
          board_name: "Material Prices & Market Updates",
          board_tool_slug: "/material-price-index",
          board_tool_label: "Check the price index for your state",
          title: "Cement price in Lagos this week",
          slug: "cement-price-in-lagos-this-week",
          body: "Dangote is 9,800 at the depot.",
          location_slug: "lagos",
          location_name: "Lagos",
          reply_count: 2,
          vote_score: 0,
          view_count: 5,
          is_pinned: false,
          is_locked: false,
          is_deleted: false,
          indexable: true,
          created_at: "2027-01-01T10:00:00Z",
          last_activity_at: "2027-01-02T10:00:00Z",
          author_id: "u1",
          author_name: "Ada",
          author_avatar: "https://cdn/a.png",
          author_badge: null,
        },
      ],
      error: null,
    });

    const thread = await api.getThreadBySlug(
      "nigeria",
      "material-prices",
      "cement-price-in-lagos-this-week",
    );
    expect(rpc).toHaveBeenCalledWith("discussion_thread_by_slug", {
      p_country: "nigeria",
      p_board: "material-prices",
      p_slug: "cement-price-in-lagos-this-week",
    });
    expect(thread?.board?.tool_slug).toBe("/material-price-index");
    expect(thread?.author?.full_name).toBe("Ada");
    expect(thread?.indexable).toBe(true);
  });
});

describe("writing", () => {
  it("refuses a weak title before it reaches the database", async () => {
    const result = await api.createThread(
      { countryCode: "NG", boardId: "b1", title: "sand", body: "x".repeat(30) },
      "u1",
    );
    expect(result.error).toMatch(/at least 8 characters/);
    expect(from).not.toHaveBeenCalled();
  });

  it("creates a thread with a readable slug", async () => {
    const chain = builder({
      data: {
        id: "t9",
        slug: "cement-price-in-owerri",
        title: "Cement price in Owerri",
        board_id: "b1",
      },
      error: null,
    });
    from.mockReturnValue(chain);

    const result = await api.createThread(
      {
        countryCode: "NG",
        boardId: "b1",
        title: "Cement price in Owerri",
        body: "Paid 9,900 a bag at the depot on Monday morning.",
        locationSlug: "imo",
      },
      "u1",
    );

    expect(from).toHaveBeenCalledWith("discussion_threads");
    expect(chain.insert).toHaveBeenCalledWith(
      expect.objectContaining({
        country_code: "NG",
        author_id: "u1",
        slug: "cement-price-in-owerri",
        location_slug: "imo",
      }),
    );
    expect(result.thread?.slug).toBe("cement-price-in-owerri");
    expect(result.error).toBeNull();
  });

  it("adds a suffix when another thread already owns the address", async () => {
    const conflict = builder({
      data: null,
      error: { code: "23505", message: "duplicate" },
    });
    const ok = builder({
      data: {
        id: "t10",
        slug: "cement-price-in-owerri-2",
        title: "Cement price in Owerri",
        board_id: "b1",
      },
      error: null,
    });
    from.mockReturnValueOnce(conflict).mockReturnValueOnce(ok);

    const result = await api.createThread(
      {
        countryCode: "NG",
        boardId: "b1",
        title: "Cement price in Owerri",
        body: "Paid 9,900 a bag at the depot on Monday morning.",
      },
      "u1",
    );
    expect(result.thread?.slug).toBe("cement-price-in-owerri-2");
  });

  it("rejects an empty reply and posts a real one", async () => {
    expect((await api.createReply("t1", " ", "u1")).error).toMatch(
      /Write something/,
    );
    const chain = builder({ data: { id: "r1" }, error: null });
    from.mockReturnValue(chain);
    const ok = await api.createReply(
      "t1",
      "Paid 95,000 a trip in Owerri.",
      "u1",
    );
    expect(ok.id).toBe("r1");
    expect(chain.insert).toHaveBeenCalledWith(
      expect.objectContaining({
        thread_id: "t1",
        author_id: "u1",
        parent_reply_id: null,
      }),
    );
  });

  it("removes a vote when the same arrow is pressed again", async () => {
    const chain = builder({ data: null, error: null });
    from.mockReturnValue(chain);
    const error = await api.voteOnTarget({
      targetType: "thread",
      targetId: "t1",
      userId: "u1",
      value: 1,
      previous: 1,
    });
    expect(error).toBeNull();
    expect(chain.delete).toHaveBeenCalled();
    expect(chain.upsert).not.toHaveBeenCalled();
  });

  it("records a vote on a different arrow", async () => {
    const chain = builder({ data: null, error: null });
    from.mockReturnValue(chain);
    await api.voteOnTarget({
      targetType: "reply",
      targetId: "r1",
      userId: "u1",
      value: -1,
    });
    expect(chain.upsert).toHaveBeenCalledWith(
      { user_id: "u1", target_type: "reply", target_id: "r1", value: -1 },
      { onConflict: "user_id,target_type,target_id" },
    );
  });

  it("counts a view through the RPC, not an update", async () => {
    rpc.mockResolvedValue({ data: null, error: null });
    await api.registerThreadView("t1");
    expect(rpc).toHaveBeenCalledWith("discussion_register_view", {
      p_thread: "t1",
    });
    expect(from).not.toHaveBeenCalled();
  });

  it("tells a second report apart from a failure", async () => {
    from.mockReturnValue(
      builder({ data: null, error: { code: "23505", message: "duplicate" } }),
    );
    expect(
      await api.reportTarget({
        targetType: "thread",
        targetId: "t1",
        reporterId: "u1",
        reason: "spam post",
      }),
    ).toBe("You have already reported this.");
  });
});

describe("photos", () => {
  it("uploads to the uploader's own folder and returns the measured size", async () => {
    uploadStoredFile.mockResolvedValue({
      path: "u1/t1/photo.webp",
      publicUrl: null,
      error: null,
    });
    const result = await api.uploadDiscussionImage({
      file: new File(["jpeg"], "site.jpg", { type: "image/jpeg" }),
      userId: "u1",
      threadId: "t1",
    });
    expect(uploadStoredFile).toHaveBeenCalledWith(
      expect.objectContaining({
        bucket: "discussion-attachments",
        contentType: "image/webp",
      }),
    );
    const call = uploadStoredFile.mock.calls[0][0] as { path: string };
    expect(call.path.startsWith("u1/t1/")).toBe(true);
    expect(result.path).toBe("u1/t1/photo.webp");
    expect(result.width).toBe(1600);
    expect(result.byteSize).toBeGreaterThan(0);
  });

  it("reports an upload failure instead of pretending the photo is there", async () => {
    uploadStoredFile.mockResolvedValue({
      path: "",
      publicUrl: null,
      error: "Sign in to upload files.",
    });
    const result = await api.uploadDiscussionImage({
      file: new File(["jpeg"], "site.jpg", { type: "image/jpeg" }),
      userId: "u1",
      threadId: "t1",
    });
    expect(result.path).toBe("");
    expect(result.error).toBe("Sign in to upload files.");
  });
});

describe("the dashboard widget", () => {
  it("maps trending threads and keeps the location", async () => {
    rpc.mockResolvedValue({
      data: [
        {
          id: "t1",
          title: "Cement price in Lagos this week",
          slug: "cement-price-in-lagos-this-week",
          board_slug: "material-prices",
          board_name: "Material Prices & Market Updates",
          reply_count: 4,
          location_name: "Lagos",
          last_activity_at: "2027-01-02T09:00:00Z",
        },
      ],
      error: null,
    });
    const rows = await api.trendingThreads("NG", 5);
    expect(rpc).toHaveBeenCalledWith("discussion_trending", {
      p_country: "NG",
      p_limit: 5,
    });
    expect(rows[0].location_name).toBe("Lagos");
    expect(rows[0].reply_count).toBe(4);
  });
});
