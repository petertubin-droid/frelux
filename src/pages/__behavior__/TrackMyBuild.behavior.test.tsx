import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const h = vi.hoisted(() => ({
  market: {
    marketCode: "NG",
    market: { countryName: "Nigeria", currencyCode: "NGN" },
  },
  auth: null as null | { user: { id: string } | null },
  account: [] as unknown[],
  accountFails: false,
  saved: [] as unknown[],
}));

vi.mock("@/lib/international/market-context", () => ({
  useMarket: () => h.market,
  useSeoOfferCurrency: () => h.market.market.currencyCode,
}));
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));
vi.mock("@/lib/auth", () => ({ useOptionalAuth: () => h.auth }));
vi.mock("@/lib/build-tracker/tracker-store", async (importActual) => {
  const actual =
    await importActual<typeof import("@/lib/build-tracker/tracker-store")>();
  return {
    ...actual,
    loadAccountTrackers: vi.fn(async () => {
      if (h.accountFails) throw new Error("Could not reach your account.");
      return h.account;
    }),
    saveAccountTracker: vi.fn(async (_user: string, tracker: unknown) => {
      h.saved.push(tracker);
    }),
    deleteAccountTracker: vi.fn(async () => undefined),
    moveLocalTrackersToAccount: vi.fn(async () => {
      const local = actual.loadLocalTrackers();
      h.account = [...local, ...h.account];
      actual.saveLocalTrackers([]);
      return { moved: local, failed: [] };
    }),
  };
});

import TrackMyBuild from "@/pages/TrackMyBuild";
import {
  saveBaseline,
  type EstimateBaseline,
} from "@/lib/quote-audit/estimate-baseline";
import {
  LOCAL_KEY,
  QUOTE_BUDGET_KEY,
  loadLocalTrackers,
  saveQuoteBudget,
} from "@/lib/build-tracker/tracker-store";

const baseline: EstimateBaseline = {
  version: 1,
  source: "build-to-roof",
  projectName: "Lekki bungalow",
  marketCode: "NG",
  currencyCode: "NGN",
  createdAt: "2026-12-01T10:00:00.000Z",
  floorAreaM2: 120,
  floors: 1,
  stages: [
    {
      stage: "foundation",
      label: "Foundation",
      materials: 700_000,
      labour: 300_000,
      total: 1_000_000,
    },
    {
      stage: "walls",
      label: "Walls",
      materials: 1_500_000,
      labour: 500_000,
      total: 2_000_000,
    },
  ],
  materials: [],
  labourTotal: 800_000,
  materialsTotal: 2_200_000,
  contingency: 200_000,
  grandTotal: 3_200_000,
};

const open = (path = "/track-my-build") =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <TrackMyBuild />
    </MemoryRouter>,
  );

const figure = (label: string) =>
  screen.getByText(label, { selector: "dt" }).nextElementSibling?.textContent ??
  "";
const field = (label: string | RegExp) => screen.getByLabelText(label);
const type = (label: string | RegExp, value: string) =>
  fireEvent.change(field(label), { target: { value } });

async function startFromEstimate() {
  saveBaseline(baseline);
  open("/track-my-build?from=estimate");
  await screen.findByRole("heading", { name: "Start tracking a build" });
  fireEvent.click(screen.getByRole("button", { name: "Start tracking" }));
  await screen.findByRole("heading", { name: "Lekki bungalow" });
}

async function pay(
  description: string,
  amount: string,
  stage = "",
  file?: File,
) {
  type("What it was for", description);
  type("Amount paid", amount);
  type("Date paid", "2026-12-20");
  if (stage)
    fireEvent.change(screen.getByLabelText("Stage", { selector: "select" }), {
      target: { value: stage },
    });
  if (file)
    fireEvent.change(field("Receipt (photo or PDF)"), {
      target: { files: [file] },
    });
  fireEvent.click(screen.getByRole("button", { name: /Add payment/ }));
  await screen.findByText(description, { selector: "span" });
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  h.auth = null;
  h.account = [];
  h.accountFails = false;
  h.saved = [];
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-31T09:00:00Z") });
});

describe("Track My Build: starting", () => {
  it("asks a first-time visitor to set a budget, and explains it is kept on this device", async () => {
    open();
    expect(
      await screen.findByRole("heading", { name: "Start tracking a build" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Saved on this device only/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute(
      "href",
      "/login?redirect=/track-my-build",
    );
    // No estimate or quote yet: those choices are offered but cannot be picked.
    expect(
      screen.getByRole("radio", { name: /My Frelux estimate/ }),
    ).toBeDisabled();
    expect(
      screen.getByRole("radio", { name: /contractor's quote/ }),
    ).toBeDisabled();
  });

  it("refuses a typed budget with nothing in it", async () => {
    open();
    await screen.findByRole("heading", { name: "Start tracking a build" });
    fireEvent.click(screen.getByRole("button", { name: "Start tracking" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Enter the budget for at least one stage.",
    );
  });

  it("starts from a typed budget and keeps it on this device across visits", async () => {
    const view = open();
    await screen.findByRole("heading", { name: "Start tracking a build" });
    type("Name of the build", "Abuja duplex");
    type("Foundation", "1,500,000");
    type("Roofing", "2m");
    type("Contingency held back", "300k");
    expect(screen.getByText(/Budget: ₦3,800,000/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Start tracking" }));
    await screen.findByRole("heading", { name: "Abuja duplex" });
    expect(figure("Budget")).toBe("₦3,800,000");
    expect(screen.getByText(/Budget typed in/)).toBeInTheDocument();
    view.unmount();
    expect(loadLocalTrackers()).toHaveLength(1);
    open();
    expect(
      await screen.findByRole("heading", { name: "Abuja duplex" }),
    ).toBeInTheDocument();
  });

  it("starts from the Frelux estimate it was sent from, with the estimate's stages and contingency", async () => {
    await startFromEstimate();
    expect(figure("Budget")).toBe("₦3,200,000");
    expect(screen.getByLabelText("Foundation budget")).toHaveValue("1,000,000");
    expect(screen.getByLabelText("Walls (blockwork) budget")).toHaveValue(
      "2,000,000",
    );
    expect(screen.getByLabelText("Contingency budget")).toHaveValue("200,000");
    expect(screen.getByText(/Frelux estimate, 2026-12-01/)).toBeInTheDocument();
  });

  it("starts from a checked quote, then forgets the hand-off so a refresh doesn't offer it again", async () => {
    saveQuoteBudget({
      label: "Emeka's quote",
      currencyCode: "NGN",
      marketCode: "NG",
      budgets: { foundation: 1_200_000, roofing: 900_000 },
      unassigned: 100_000,
      projectName: "Ajah house",
    });
    open("/track-my-build?from=quote");
    await screen.findByRole("heading", { name: "Start tracking a build" });
    expect(
      screen.getByRole("radio", { name: /contractor's quote/ }),
    ).toBeChecked();
    expect(screen.getByText(/Emeka's quote: ₦2,200,000/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Start tracking" }));
    await screen.findByRole("heading", { name: "Ajah house" });
    expect(figure("Budget")).toBe("₦2,200,000");
    expect(screen.getByLabelText("Roofing budget")).toHaveValue("900,000");
    expect(
      localStorage.getItem(QUOTE_BUDGET_KEY) ??
        sessionStorage.getItem(QUOTE_BUDGET_KEY),
    ).toBeNull();
  });
});

describe("Track My Build: recording the build", () => {
  it("explains what is missing from a payment instead of saving it", async () => {
    await startFromEstimate();
    fireEvent.click(screen.getByRole("button", { name: /Add payment/ }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Say what the payment was for.",
    );
    type("What it was for", "Blocks");
    fireEvent.click(screen.getByRole("button", { name: /Add payment/ }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Enter the amount paid.",
    );
  });

  it("warns when a contractor has been paid ahead of the work, and clears once the work catches up", async () => {
    await startFromEstimate();
    await pay("Mason, walls first instalment", "1,200,000", "walls");
    expect(figure("Spent so far")).toBe("₦1,200,000");
    // Walls at 20% done: the work done is worth 400,000 of its 2,000,000 budget.
    fireEvent.change(screen.getByLabelText("Walls (blockwork) work done"), {
      target: { value: "20" },
    });
    expect(
      await screen.findByText("Walls (blockwork): paid ahead of the work"),
    ).toBeInTheDocument();
    const walls = screen.getByRole("row", { name: /^Walls/ });
    expect(within(walls).getByText("Paid ahead of work")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Walls (blockwork) work done"), {
      target: { value: "60" },
    });
    await waitFor(() =>
      expect(
        screen.queryByText("Walls (blockwork): paid ahead of the work"),
      ).not.toBeInTheDocument(),
    );
    expect(
      within(screen.getByRole("row", { name: /^Walls/ })).getByText("On track"),
    ).toBeInTheDocument();
  });

  it("works out the money still to find and how long the money lasts once funds are recorded", async () => {
    await startFromEstimate();
    expect(
      screen.getByText(/Record the money you have set aside/),
    ).toBeInTheDocument();
    type("Amount set aside", "2,000,000");
    type("From", "Transfer from my brother in London");
    fireEvent.click(
      screen.getByRole("button", { name: "Add money set aside" }),
    );
    expect(
      await screen.findByText("Transfer from my brother in London"),
    ).toBeInTheDocument();
    expect(figure("Money set aside")).toBe("₦2,000,000");
    expect(figure("Still to find")).toBe("₦1,200,000");
    expect(
      screen.getByText("The money set aside will not finish the build"),
    ).toBeInTheDocument();
    await pay("Foundation concrete", "900,000", "foundation");
    expect(figure("Money left")).toBe("₦1,100,000");
    expect(figure("Money lasts")).toMatch(/month/);
  });

  it("keeps a receipt with the payment, and counts payments without one", async () => {
    await startFromEstimate();
    await pay(
      "Cement, 50 bags",
      "450,000",
      "foundation",
      new File(["%PDF-1.4"], "receipt.pdf", { type: "application/pdf" }),
    );
    const row = screen
      .getByText("Cement, 50 bags", { selector: "span" })
      .closest("li")!;
    expect(
      within(row).getByRole("button", { name: "Receipt" }),
    ).toBeInTheDocument();
    expect(loadLocalTrackers()[0].expenses[0].receipt?.dataUrl).toMatch(
      /^data:application\/pdf/,
    );
    await pay("Labourers, cash", "150,000", "foundation");
    const cash = screen
      .getByText("Labourers, cash", { selector: "span" })
      .closest("li")!;
    expect(within(cash).getByText("No receipt")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Download spending/ }),
    ).toBeInTheDocument();
  });

  it("refuses a receipt in a format it cannot keep", async () => {
    await startFromEstimate();
    type("What it was for", "Sand");
    type("Amount paid", "80000");
    fireEvent.change(field("Receipt (photo or PDF)"), {
      target: {
        files: [new File(["x"], "r.docx", { type: "application/msword" })],
      },
    });
    fireEvent.click(screen.getByRole("button", { name: /Add payment/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/.+/);
    expect(loadLocalTrackers()[0].expenses).toHaveLength(0);
  });

  it("puts spending with no stage against the contingency", async () => {
    await startFromEstimate();
    await pay("Site security, December", "50,000");
    expect(
      screen.getByText(/₦150,000 left, for spending with no stage/),
    ).toBeInTheDocument();
  });

  it("deletes a payment, and deletes the build only after confirming", async () => {
    await startFromEstimate();
    await pay("Wrong entry", "10,000", "walls");
    fireEvent.click(
      screen.getByRole("button", { name: "Delete payment: Wrong entry" }),
    );
    await waitFor(() =>
      expect(
        screen.queryByText("Wrong entry", { selector: "span" }),
      ).not.toBeInTheDocument(),
    );
    fireEvent.click(screen.getByRole("button", { name: "Delete this build" }));
    fireEvent.click(screen.getByRole("button", { name: "Keep it" }));
    expect(
      screen.getByRole("heading", { name: "Lekki bungalow" }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Delete this build" }));
    fireEvent.click(screen.getByRole("button", { name: "Delete for good" }));
    expect(
      await screen.findByRole("heading", { name: "Start tracking a build" }),
    ).toBeInTheDocument();
    expect(localStorage.getItem(LOCAL_KEY) ?? "[]").not.toContain(
      "Lekki bungalow",
    );
  });

  it("adds a stage the budget left out", async () => {
    await startFromEstimate();
    fireEvent.change(screen.getByLabelText("Add a stage"), {
      target: { value: "roofing" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Add stage" }));
    type("Roofing budget", "1,000,000");
    expect(figure("Budget")).toBe("₦4,200,000");
  });

  it("tracks more than one build and switches between them", async () => {
    await startFromEstimate();
    fireEvent.click(
      screen.getByRole("button", { name: "Track another build" }),
    );
    type("Name of the build", "Mum's bungalow, Enugu");
    fireEvent.click(screen.getByRole("radio", { name: /type the budget/ }));
    type("Walls (blockwork)", "500000");
    fireEvent.click(screen.getByRole("button", { name: "Start tracking" }));
    await screen.findByRole("heading", { name: "Mum's bungalow, Enugu" });
    fireEvent.change(screen.getByLabelText("Build"), {
      target: {
        value: loadLocalTrackers().find((t) => t.name === "Lekki bungalow")!.id,
      },
    });
    expect(
      await screen.findByRole("heading", { name: "Lekki bungalow" }),
    ).toBeInTheDocument();
  });
});

describe("Track My Build: signed in", () => {
  it("saves to the account and offers to move builds kept on this device", async () => {
    await startFromEstimate();
    cleanupAndSignIn();
    open();
    expect(
      await screen.findByText(/Saved to your account/),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        /1 build is saved on this device but not in your account/,
      ),
    ).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", { name: "Move into my account" }),
    );
    expect(
      await screen.findByText("Moved 1 build into your account."),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole("heading", { name: "Lekki bungalow" }),
    ).toBeInTheDocument();
    type("Walls (blockwork) work done", "10");
    await waitFor(() => expect(h.saved.length).toBeGreaterThan(0));
  });

  it("shows the builds on this device, and says so, when the account can't be reached", async () => {
    await startFromEstimate();
    cleanupAndSignIn();
    h.accountFails = true;
    open();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /Could not reach your account\. Showing the builds saved on this device\./,
    );
    expect(
      screen.getByRole("heading", { name: "Lekki bungalow" }),
    ).toBeInTheDocument();
  });
});

function cleanupAndSignIn() {
  document.body.innerHTML = "";
  h.auth = { user: { id: "user-1" } };
}
