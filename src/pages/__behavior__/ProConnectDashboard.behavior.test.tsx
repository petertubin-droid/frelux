import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  render,
  screen,
  fireEvent,
  waitFor,
  within,
  act,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import ProConnectDashboard from "../pro-connect/ProConnectDashboard";

/**
 * Site-wide batch C5: a professional opens /pro-connect/dashboard to manage
 * their profile, verification, portfolio, reviews and marketplace work. The
 * page runs as it is; only the data reads/writes, photo storage, sign-in,
 * language and a few heavy child panels stand in.
 */

const pc = vi.hoisted(() => ({
  getMyProProfile: vi.fn(),
  getProProfileServices: vi.fn(),
  getProProfileLocations: vi.fn(),
  getProPortfolio: vi.fn(),
  getProReviews: vi.fn(),
  addPortfolioItem: vi.fn(),
  deletePortfolioItem: vi.fn(),
  getMyConversations: vi.fn(),
  getUnreadCount: vi.fn(),
  getMyVerificationRequests: vi.fn(),
  createVerificationRequest: vi.fn(),
  respondToReview: vi.fn(),
  checkProLevelEligibility: vi.fn(),
}));
const mk = vi.hoisted(() => ({ fetchMyBids: vi.fn(), fetchMyOrders: vi.fn() }));
const auth = vi.hoisted(() => ({
  value: { user: { id: "u1" } as { id: string } | null, loading: false },
}));
const lang = vi.hoisted(() => ({
  dictionary: {} as Record<string, string>,
  language: "en",
}));
const storage = vi.hoisted(() => ({ upload: vi.fn() }));

vi.mock("@/lib/pro-connect", () => pc);
vi.mock("@/lib/marketplace", () => mk);
vi.mock("@/lib/auth", () => ({ useAuth: () => auth.value }));
vi.mock("@/lib/i18n", () => ({
  useLanguage: () => ({
    t: (v: string) => lang.dictionary[v] ?? v,
    language: lang.language,
  }),
}));
vi.mock("@/lib/supabase", () => ({
  supabase: {
    storage: {
      from: () => ({
        upload: (...a: unknown[]) => storage.upload(...a),
        getPublicUrl: (path: string) => ({
          data: { publicUrl: `https://cdn.test/${path}` },
        }),
      }),
    },
  },
}));
vi.mock("@/components/pro-connect/ProCredentialManager", () => ({
  ProCredentialManager: () => null,
}));
vi.mock("@/components/pro-connect/WorkerSafetyNotice", () => ({
  default: () => null,
}));
vi.mock("@/components/ui/PageHeader", () => ({
  default: ({ title }: { title?: string }) => <h1>{title}</h1>,
}));

const profile = {
  id: "p1",
  user_id: "u1",
  slug: "ada-paints",
  display_name: "Ada Okafor",
  business_name: "Ada Paints",
  verification_status: "unverified",
  availability: "available",
  is_listed: true,
  rating_avg: 4.5,
  rating_count: 1,
  years_experience: 1,
  country: "NG",
  category_id: "c1",
};

function deferred<T>() {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
}

function renderPage() {
  return render(
    <MemoryRouter>
      <ProConnectDashboard />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  auth.value = { user: { id: "u1" }, loading: false };
  lang.dictionary = {};
  lang.language = "en";
  pc.getMyProProfile.mockResolvedValue({ ...profile });
  pc.getProProfileServices.mockResolvedValue([]);
  pc.getProProfileLocations.mockResolvedValue([]);
  pc.getProPortfolio.mockResolvedValue([]);
  pc.getProReviews.mockResolvedValue([]);
  pc.getMyConversations.mockResolvedValue([]);
  pc.getUnreadCount.mockResolvedValue(0);
  pc.getMyVerificationRequests.mockResolvedValue([]);
  pc.checkProLevelEligibility.mockResolvedValue(false);
  pc.addPortfolioItem.mockResolvedValue(true);
  pc.deletePortfolioItem.mockResolvedValue(true);
  pc.respondToReview.mockResolvedValue(true);
  pc.createVerificationRequest.mockResolvedValue({
    id: "vr1",
    status: "pending",
  });
  mk.fetchMyBids.mockResolvedValue([]);
  mk.fetchMyOrders.mockResolvedValue([]);
  storage.upload.mockResolvedValue({ error: null });
});

describe("Pro Connect dashboard (behaviour)", () => {
  it("waits for sign-in to settle before saying you are signed out", () => {
    auth.value = { user: null, loading: true };
    const { rerender } = renderPage();
    expect(screen.queryByText("Sign in to access your dashboard")).toBeNull();
    expect(screen.getByRole("status")).toBeInTheDocument();
    auth.value = { user: null, loading: false };
    rerender(
      <MemoryRouter>
        <ProConnectDashboard />
      </MemoryRouter>,
    );
    expect(
      screen.getByText("Sign in to access your dashboard"),
    ).toBeInTheDocument();
  });

  it("treats a failed profile read as an outage with Try again, not as a missing profile", async () => {
    pc.getMyProProfile.mockRejectedValueOnce(new Error("offline"));
    renderPage();
    expect(
      await screen.findByText("We could not load your dashboard."),
    ).toBeInTheDocument();
    expect(screen.queryByText("No professional profile found")).toBeNull();
    expect(pc.getMyProProfile).toHaveBeenCalledWith("u1", {
      throwOnError: true,
    });
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Ada Okafor")).toBeInTheDocument();
  });

  it("only offers to create a profile when there really is none", async () => {
    pc.getMyProProfile.mockResolvedValue(null);
    renderPage();
    expect(
      await screen.findByText("No professional profile found"),
    ).toBeInTheDocument();
    expect(pc.getProPortfolio).not.toHaveBeenCalled();
  });

  it("shows which sections failed instead of pretending they are empty, and retries", async () => {
    pc.getProReviews.mockRejectedValueOnce(new Error("x"));
    mk.fetchMyBids.mockRejectedValueOnce(new Error("x"));
    renderPage();
    const banner = await screen.findByText(/Some sections could not load/);
    expect(banner).toHaveTextContent("Reviews, Marketplace");
    expect(screen.queryByText(/No reviews yet/)).toBeNull();
    expect(screen.queryByText("You haven't placed any bids yet.")).toBeNull();
    expect(
      screen.getAllByText("This section could not load. Try again above."),
    ).toHaveLength(2);
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText(/No reviews yet/)).toBeInTheDocument();
    expect(screen.queryByText(/Some sections could not load/)).toBeNull();
  });

  it("says conversations could not load instead of showing an empty inbox", async () => {
    pc.getMyConversations.mockRejectedValueOnce(new Error("x"));
    renderPage();
    const banner = await screen.findByText(/Some sections could not load/);
    expect(banner).toHaveTextContent("Conversations");
    expect(screen.queryByText(/No conversations yet/)).toBeNull();
    expect(screen.getByText("Could not load")).toBeInTheDocument();
    expect(pc.getMyConversations).toHaveBeenCalledWith({ throwOnError: true });
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText(/No conversations yet/)).toBeInTheDocument();
    expect(screen.queryByText(/Some sections could not load/)).toBeNull();
  });

  it("does not show 0 unread when the unread count fails, but keeps the conversation list", async () => {
    pc.getMyConversations.mockResolvedValue([
      {
        id: "c1",
        customer_id: "cust",
        professional_id: "p1",
        last_message: "Hello",
        other_party: { id: "cust", display_name: "Bola", is_pro: false },
      },
    ]);
    pc.getUnreadCount.mockRejectedValueOnce(new Error("x"));
    renderPage();
    const banner = await screen.findByText(/Some sections could not load/);
    expect(banner).toHaveTextContent("Unread messages");
    expect(pc.getUnreadCount).toHaveBeenCalledWith({ throwOnError: true });
    expect(screen.getByText("Could not load")).toBeInTheDocument();
    expect(screen.queryByText("conversation")).toBeNull();
    expect(
      screen.queryByText(/No conversations yet/),
    ).toBeNull();
    expect(screen.getAllByText(/Bola|Hello/).length).toBeGreaterThan(0);
  });

  it("uses singular and plural correctly in the stats", async () => {
    renderPage();
    expect(await screen.findByText("1 review")).toBeInTheDocument();
    expect(screen.getByText("1 year")).toBeInTheDocument();
    expect(screen.getByText("0 portfolio items")).toBeInTheDocument();
    expect(screen.getByText("conversations")).toBeInTheDocument();
  });

  it("keeps every photo when several upload at once and stays busy until all finish", async () => {
    const first = deferred<{ error: null }>();
    const second = deferred<{ error: null }>();
    storage.upload
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(second.promise);
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "Add Item" }));
    const input = document.querySelector(
      'input[type="file"]:not([data-testid="profile-photo-input"])',
    ) as HTMLInputElement;
    fireEvent.change(input, {
      target: {
        files: [
          new File(["a"], "a.jpg", { type: "image/jpeg" }),
          new File(["b"], "b.jpg", { type: "image/jpeg" }),
        ],
      },
    });
    expect(screen.getByText("Uploading…")).toBeInTheDocument();
    await act(async () => first.resolve({ error: null }));
    expect(screen.getByText("Uploading…")).toBeInTheDocument();
    await act(async () => second.resolve({ error: null }));
    expect(await screen.findByAltText("Photo 2")).toBeInTheDocument();
    expect(screen.getByAltText("Photo 1")).toBeInTheDocument();
    expect(screen.getByText("Upload images")).toBeInTheDocument();
  });

  it("reports a failed upload and keeps typed work when saving the project fails", async () => {
    storage.upload
      .mockResolvedValueOnce({ error: { message: "too big" } })
      .mockResolvedValueOnce({ error: null });
    pc.addPortfolioItem.mockResolvedValueOnce(false);
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "Add Item" }));
    const input = document.querySelector(
      'input[type="file"]:not([data-testid="profile-photo-input"])',
    ) as HTMLInputElement;
    fireEvent.change(input, {
      target: { files: [new File(["a"], "wall.jpg", { type: "image/jpeg" })] },
    });
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "wall.jpg could not be uploaded. Try again.",
    );
    fireEvent.change(input, {
      target: { files: [new File(["b"], "wall2.jpg", { type: "image/jpeg" })] },
    });
    await screen.findByAltText("Photo 1");
    fireEvent.change(screen.getByLabelText("Project title *"), {
      target: { value: "Lekki duplex" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Add to portfolio" }));
    expect(
      await screen.findByText("We could not add this project. Try again."),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Project title *")).toHaveValue(
      "Lekki duplex",
    );
    expect(screen.getByAltText("Photo 1")).toBeInTheDocument();
  });

  it("deleting a project asks first, names it and keeps it when the delete fails", async () => {
    pc.getProPortfolio.mockResolvedValueOnce([
      { id: "i1", title: "Lekki duplex", image_urls: [] },
    ]);
    const confirm = vi.fn().mockReturnValueOnce(false).mockReturnValue(true);
    window.confirm = confirm;
    pc.deletePortfolioItem.mockResolvedValueOnce(false);
    renderPage();
    const del = await screen.findByRole("button", {
      name: "Delete Lekki duplex",
    });
    fireEvent.click(del);
    expect(confirm).toHaveBeenCalledWith(
      "Delete “Lekki duplex” from your portfolio?",
    );
    expect(pc.deletePortfolioItem).not.toHaveBeenCalled();
    fireEvent.click(del);
    expect(
      await screen.findByText("We could not delete “Lekki duplex”. Try again."),
    ).toBeInTheDocument();
    expect(screen.getByText("Lekki duplex")).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", { name: "Delete Lekki duplex" }),
    );
    await waitFor(() => expect(screen.queryByText("Lekki duplex")).toBeNull());
  });

  it("answers a review in the page, keeping the reply when saving fails", async () => {
    pc.getProReviews.mockResolvedValue([
      {
        id: "r1",
        rating: 4,
        review_text: "Neat job",
        created_at: "2026-03-01",
      },
    ]);
    const prompt = vi.fn();
    window.prompt = prompt;
    pc.respondToReview.mockResolvedValueOnce(false);
    renderPage();
    expect(
      await screen.findByRole("img", { name: "4 out of 5 stars" }),
    ).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", { name: "Respond to this review" }),
    );
    const box = screen.getByLabelText("Your response");
    fireEvent.click(screen.getByRole("button", { name: "Post response" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Write a response first.",
    );
    fireEvent.change(box, { target: { value: "  Thank you, Tunde! " } });
    fireEvent.click(screen.getByRole("button", { name: "Post response" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "We could not save your response. Try again.",
    );
    expect(box).toHaveValue("  Thank you, Tunde! ");
    fireEvent.click(screen.getByRole("button", { name: "Post response" }));
    await waitFor(() => expect(pc.respondToReview).toHaveBeenCalledTimes(2));
    expect(await screen.findByText("Thank you, Tunde!")).toBeInTheDocument();
    expect(pc.respondToReview).toHaveBeenLastCalledWith(
      "r1",
      "Thank you, Tunde!",
    );
    expect(prompt).not.toHaveBeenCalled();
  });

  it("checks the verification form, sends clean values once and stops a second request", async () => {
    const pending = deferred<{ id: string; status: string }>();
    pc.createVerificationRequest.mockReturnValueOnce(pending.promise);
    renderPage();
    fireEvent.click(
      await screen.findByRole("button", { name: "Request Verification" }),
    );
    expect(screen.getByLabelText("Professional Name *")).toHaveValue(
      "Ada Okafor",
    );
    fireEvent.click(screen.getByRole("button", { name: /Level 2: Identity/ }));
    fireEvent.change(screen.getByLabelText("Years of Experience"), {
      target: { value: "4.5" },
    });
    const submit = screen.getByRole("button", {
      name: "Submit Verification Request",
    });
    fireEvent.click(submit);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Years of experience must be a whole number from 0 to 80.",
    );
    fireEvent.change(screen.getByLabelText("Years of Experience"), {
      target: { value: "12" },
    });
    fireEvent.change(screen.getByLabelText("ID Document Number *"), {
      target: { value: "1234" },
    });
    fireEvent.click(submit);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "A Nigerian NIN is 11 digits.",
    );
    fireEvent.change(screen.getByLabelText("ID Document Number *"), {
      target: { value: "123 4567 8901" },
    });
    // The saved request comes back on the refresh after submitting.
    pc.getMyVerificationRequests.mockResolvedValue([
      { id: "vr1", status: "pending", created_at: "2026-03-06" },
    ]);
    fireEvent.click(submit);
    fireEvent.click(submit);
    await act(async () => pending.resolve({ id: "vr1", status: "pending" }));
    expect(pc.createVerificationRequest).toHaveBeenCalledTimes(1);
    expect(pc.createVerificationRequest).toHaveBeenCalledWith(
      "p1",
      expect.objectContaining({
        request_type: "identity",
        years_experience: 12,
        identity_document_type: "nin",
        identity_document_number: "12345678901",
      }),
    );
    expect(
      await screen.findByText(/Verification request submitted!/),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(pc.getMyVerificationRequests).toHaveBeenCalledTimes(2),
    );
    expect(
      screen.queryByRole("button", { name: "Request Verification" }),
    ).toBeNull();
  });

  it("does not offer a new request while one is waiting for review", async () => {
    pc.getMyVerificationRequests.mockResolvedValue([
      { id: "vr0", status: "pending", created_at: "2026-03-01" },
    ]);
    renderPage();
    expect(
      await screen.findByText(
        "Your verification request is waiting for an admin to review it.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Request Verification" }),
    ).toBeNull();
  });

  it("lists only open orders, and hides the section when every order is closed", async () => {
    mk.fetchMyOrders.mockResolvedValue([
      {
        id: "o1",
        status: "completed",
        order_number: "ORD-1",
        agreed_price: 1,
        currency: "NGN",
        listing: { title: "Old job" },
      },
      {
        id: "o2",
        status: "pending_start",
        order_number: "ORD-2",
        agreed_price: 1,
        currency: "NGN",
        listing: { title: "New job" },
      },
    ]);
    const { unmount } = renderPage();
    const section = (await screen.findByText("Active Orders")).closest(
      "section",
    )!;
    expect(within(section).getByText("New job")).toBeInTheDocument();
    expect(within(section).getByText("Pending start")).toBeInTheDocument();
    expect(within(section).queryByText("Old job")).toBeNull();
    unmount();
    mk.fetchMyOrders.mockResolvedValue([
      {
        id: "o1",
        status: "completed",
        order_number: "ORD-1",
        agreed_price: 1,
        currency: "NGN",
        listing: { title: "Old job" },
      },
    ]);
    renderPage();
    await screen.findByText("Ada Okafor");
    expect(screen.queryByText("Active Orders")).toBeNull();
  });

  it("never shows a previous account's slow answer to the next account", async () => {
    const slow = deferred<typeof profile>();
    pc.getMyProProfile.mockImplementation((uid: string) =>
      uid === "u1"
        ? slow.promise
        : Promise.resolve({
            ...profile,
            id: "p2",
            user_id: "u2",
            display_name: "Bola Ade",
          }),
    );
    const { rerender } = renderPage();
    auth.value = { user: { id: "u2" }, loading: false };
    rerender(
      <MemoryRouter>
        <ProConnectDashboard />
      </MemoryRouter>,
    );
    expect(await screen.findByText("Bola Ade")).toBeInTheDocument();
    await act(async () => slow.resolve({ ...profile }));
    expect(screen.queryByText("Ada Okafor")).toBeNull();
    expect(screen.getByText("Bola Ade")).toBeInTheDocument();
  });

  it("shows the page in the visitor's language", async () => {
    lang.language = "fr";
    lang.dictionary = {
      "{count} review": "{count} avis",
      Available: "Disponible",
      Unverified: "Non vérifié",
      "Status:": "Statut :",
    };
    pc.getMyProProfile.mockResolvedValue({ ...profile, rating_avg: 4.5 });
    renderPage();
    expect(await screen.findByText("1 avis")).toBeInTheDocument();
    expect(screen.getByText("4,5")).toBeInTheDocument();
    expect(screen.getByText("Disponible")).toBeInTheDocument();
    expect(screen.getAllByText("Non vérifié").length).toBeGreaterThan(0);
  });
});
