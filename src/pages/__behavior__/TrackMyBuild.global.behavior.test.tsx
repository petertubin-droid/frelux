import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach } from "vitest";
import { setActiveCurrencyLocale } from "@/lib/international/currency-format";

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
import { loadLocalTrackers } from "@/lib/build-tracker/tracker-store";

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

afterEach(() => setActiveCurrencyLocale(null));

const lastBuild = () => loadLocalTrackers()[0];

describe("Track My Build: owners around the world type amounts their own way", () => {
  it("reads a German owner's 1.250.000 as one and a quarter million, not 1.25", async () => {
    setActiveCurrencyLocale("de-DE");
    await startFromEstimate();
    await pay("Maurer, erste Rate", "1.250.000", "walls");
    expect(lastBuild().expenses[0].amount).toBe(1_250_000);
    expect(figure("Spent so far")).toBe("₦1.250.000");
    // First test in the file: allow for loading the page under a busy run.
  }, 60_000);

  it("reads a decimal comma: 12.500,50 is twelve and a half thousand", async () => {
    setActiveCurrencyLocale("de-DE");
    await startFromEstimate();
    await pay("Zement", "12.500,50", "foundation");
    expect(lastBuild().expenses[0].amount).toBe(12_500.5);
  });

  it("takes a South African payment typed as R 5 000 instead of refusing it", async () => {
    h.market = {
      marketCode: "ZA",
      market: { countryName: "South Africa", currencyCode: "ZAR" },
    };
    await startFromEstimate();
    await pay("Brick delivery", "R 5 000", "walls");
    expect(lastBuild().expenses[0].amount).toBe(5000);
    expect(screen.queryByText("Enter the amount paid.")).not.toBeInTheDocument();
  });

  it("records money set aside in Indian lakh grouping", async () => {
    await startFromEstimate();
    type("Amount set aside", "₹1,25,000");
    fireEvent.click(screen.getByRole("button", { name: /Add money/ }));
    await waitFor(() => expect(lastBuild().funding[0]?.amount).toBe(125_000));
  });

  it("still refuses an amount it cannot read", async () => {
    await startFromEstimate();
    type("What it was for", "Sand");
    type("Amount paid", "five thousand");
    fireEvent.click(screen.getByRole("button", { name: /Add payment/ }));
    expect(await screen.findByText("Enter the amount paid.")).toBeInTheDocument();
    expect(lastBuild().expenses).toHaveLength(0);
  });
});

describe("Track My Build: editing a stage budget", () => {
  it("keeps a decimal point while it is being typed, and saves the number", async () => {
    await startFromEstimate();
    const box = field("Foundation budget") as HTMLInputElement;
    expect(box.value).toBe("1,000,000");
    fireEvent.focus(box);
    fireEvent.change(box, { target: { value: "1250000." } });
    expect(box.value).toBe("1250000.");
    fireEvent.change(box, { target: { value: "1250000.5" } });
    expect(box.value).toBe("1250000.5");
    await waitFor(() =>
      expect(
        lastBuild().stages.find((s) => s.stage === "foundation")?.budget,
      ).toBe(1_250_000.5),
    );
  });

  it("can be emptied and typed again without a 0 getting in the way", async () => {
    await startFromEstimate();
    const box = field("Foundation budget") as HTMLInputElement;
    fireEvent.focus(box);
    fireEvent.change(box, { target: { value: "" } });
    expect(box.value).toBe("");
    fireEvent.change(box, { target: { value: "900,000" } });
    expect(box.value).toBe("900,000");
    fireEvent.blur(box);
    expect(box.value).toBe("900,000");
    await waitFor(() =>
      expect(
        lastBuild().stages.find((s) => s.stage === "foundation")?.budget,
      ).toBe(900_000),
    );
  });

  it("reads a contingency typed in German format", async () => {
    setActiveCurrencyLocale("de-DE");
    await startFromEstimate();
    const box = field("Contingency budget") as HTMLInputElement;
    fireEvent.focus(box);
    expect(box.value).toBe("200.000");
    fireEvent.change(box, { target: { value: "350.000" } });
    await waitFor(() => expect(lastBuild().contingency).toBe(350_000));
    fireEvent.blur(box);
    expect(box.value).toBe("350.000");
  });

  it("flags a budget it cannot read, and leaves the saved budget alone", async () => {
    await startFromEstimate();
    const box = field("Walls (blockwork) budget") as HTMLInputElement;
    fireEvent.focus(box);
    fireEvent.change(box, { target: { value: "2 million-ish" } });
    expect(box).toHaveAttribute("aria-invalid", "true");
    expect(lastBuild().stages.find((s) => s.stage === "walls")?.budget).toBe(
      2_000_000,
    );
  });
});

const photo = (name: string) =>
  new File([new Uint8Array([1, 2, 3])], name, { type: "image/png" });

describe("Track My Build: correcting a payment", () => {
  it("fixes a mistyped amount and stage in place, keeping its receipt", async () => {
    await startFromEstimate();
    await pay("Cement, 50 bags", "45,000", "walls", photo("cement.png"));
    const before = lastBuild().expenses[0];
    fireEvent.click(
      screen.getByRole("button", { name: "Edit payment: Cement, 50 bags" }),
    );
    expect(
      screen.getByRole("heading", { name: "Correct a payment" }),
    ).toBeInTheDocument();
    expect(field("What it was for")).toHaveValue("Cement, 50 bags");
    expect(field("Amount paid")).toHaveValue("45000");
    type("Amount paid", "450,000");
    fireEvent.change(screen.getByLabelText("Stage", { selector: "select" }), {
      target: { value: "foundation" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await screen.findByRole("heading", { name: "Record a payment" });
    await waitFor(() => expect(lastBuild().expenses[0].amount).toBe(450_000));
    const after = lastBuild().expenses;
    expect(after).toHaveLength(1);
    expect(after[0].id).toBe(before.id);
    expect(after[0].stage).toBe("foundation");
    expect(after[0].receipt?.name).toBe("cement.png");
    expect(figure("Spent so far")).toBe("₦450,000");
    expect(screen.getByText("Payments (1)")).toBeInTheDocument();
  });

  it("adds a receipt to a payment recorded without one", async () => {
    await startFromEstimate();
    await pay("Sand, one trip", "80,000", "foundation");
    expect(lastBuild().expenses[0].receipt).toBeNull();
    fireEvent.click(
      screen.getByRole("button", { name: "Edit payment: Sand, one trip" }),
    );
    expect(screen.getByText(/It has no receipt yet/)).toBeInTheDocument();
    fireEvent.change(field("Receipt (photo or PDF)"), {
      target: { files: [photo("sand.png")] },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() =>
      expect(lastBuild().expenses[0].receipt?.name).toBe("sand.png"),
    );
    expect(lastBuild().expenses).toHaveLength(1);
  });

  it("explains what is missing instead of saving a broken correction", async () => {
    await startFromEstimate();
    await pay("Iron rods", "300,000", "foundation");
    fireEvent.click(screen.getByRole("button", { name: "Edit payment: Iron rods" }));
    type("Amount paid", "");
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByText("Enter the amount paid.")).toBeInTheDocument();
    expect(lastBuild().expenses[0].amount).toBe(300_000);
  });

  it("leaves the payment as it was when the correction is cancelled", async () => {
    await startFromEstimate();
    await pay("Labour, week 1", "120,000", "walls");
    fireEvent.click(screen.getByRole("button", { name: "Edit payment: Labour, week 1" }));
    type("Amount paid", "999,999");
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(
      screen.getByRole("heading", { name: "Record a payment" }),
    ).toBeInTheDocument();
    expect(field("Amount paid")).toHaveValue("");
    expect(lastBuild().expenses[0].amount).toBe(120_000);
  });

  it("goes back to recording a new payment when the one being corrected is deleted", async () => {
    await startFromEstimate();
    await pay("Plumber deposit", "50,000", "walls");
    fireEvent.click(screen.getByRole("button", { name: "Edit payment: Plumber deposit" }));
    fireEvent.click(
      screen.getByRole("button", { name: "Delete payment: Plumber deposit" }),
    );
    await screen.findByRole("heading", { name: "Record a payment" });
    await waitFor(() => expect(lastBuild().expenses).toHaveLength(0));
  });
});

describe("Track My Build: dates in the visitor's own format", () => {
  it.each([
    [null, "20 Dec 2026"],
    ["en-US", "Dec 20, 2026"],
    ["de-DE", "20. Dez. 2026"],
  ])("shows a payment date for %s as %s", async (locale, shown) => {
    setActiveCurrencyLocale(locale);
    await startFromEstimate();
    await pay("Gravel", "10,000", "foundation");
    const date = screen.getByText(shown, { selector: "time" });
    expect(date).toHaveAttribute("dateTime", "2026-12-20");
  });
});
