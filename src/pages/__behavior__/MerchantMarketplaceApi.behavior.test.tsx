import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

// Site-wide batch S5: the Merchant API page (/developers/merchant-webhooks) as
// a visitor opens it. The page uses the real sample inventory, Haversine
// distances and currency formatting. Only the manual-location list (a
// database read inside the shared LocationPicker), the browser's GPS and the
// reverse-geocode request are stubbed.

vi.mock("@/lib/pro-connect", () => ({
  fetchLocations: vi.fn(() => Promise.resolve([])),
}));

import MerchantMarketplaceApi from "@/pages/MerchantMarketplaceApi";
import {
  findNearbyMerchantInventory,
  usableCoordinates,
} from "@/lib/integrations/merchant-webhooks";

const LAGOS = { latitude: 6.5244, longitude: 3.3792, label: "Lagos" };

/** A location the visitor set earlier this session (how the shared hook stores it). */
function savedLocation(loc: Record<string, unknown>) {
  sessionStorage.setItem(
    "frelux_user_location",
    JSON.stringify({ source: "manual", ...loc }),
  );
}

beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
  vi.stubGlobal(
    "fetch",
    vi.fn(() => Promise.reject(new Error("offline in tests"))),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function open() {
  return render(
    <MemoryRouter>
      <MerchantMarketplaceApi />
    </MemoryRouter>,
  );
}

function cards() {
  return screen
    .getAllByRole("heading", { level: 4 })
    .map((h) => h.closest("div.rounded-xl") as HTMLElement);
}

describe("Merchant API page (behaviour)", () => {
  it("says plainly that the retailers, stock and endpoint are sample data, not live", () => {
    open();
    const note = screen.getByRole("note");
    expect(note).toHaveTextContent(/sample data/i);
    expect(note).toHaveTextContent(
      /No retailer shown here is connected to FRELUX yet/,
    );
    expect(note).toHaveTextContent(/webhook endpoint is not live/);
    expect(
      screen.getByText("Inventory matcher (sample data)"),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Live Checkout/)).not.toBeInTheDocument();
    expect(
      screen.queryByText(/across all 20 international markets/),
    ).not.toBeInTheDocument();
    expect(
      screen.getByText(/Planned endpoint \(not live yet\):/),
    ).toHaveTextContent("merchant-inventory");
  });

  it("cement from a visitor in Lagos: Buildzone 23.6 km first, Home Depot 10,484.5 km second, prices keep their cents", () => {
    savedLocation(LAGOS);
    open();
    expect(screen.getByRole("button", { name: "cement" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    const [first, second] = cards();
    expect(within(first).getByText(/Dangote 3X/)).toBeInTheDocument();
    expect(first).toHaveTextContent("23.6 km from Lagos");
    expect(first).toHaveTextContent("₦8,800.00 / bag");
    expect(first).toHaveTextContent("3,500 bags (sample)");
    expect(within(second).getByText(/Quikrete 5000/)).toBeInTheDocument();
    expect(second).toHaveTextContent("10,484.5 km from Lagos");
    // Old page: "$8 / bag" — the 45 cents were rounded away.
    expect(second).toHaveTextContent("$8.45 / bag");
  });

  it("switching to rebar shows only the Hornbach bar at €16.50, and its link names the retailer and opens safely", () => {
    savedLocation(LAGOS);
    open();
    fireEvent.click(screen.getByRole("button", { name: "rebar" }));
    expect(screen.getByRole("button", { name: "rebar" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByRole("button", { name: "cement" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    const all = cards();
    expect(all).toHaveLength(1);
    expect(all[0]).toHaveTextContent("€16.50 / length");
    expect(all[0]).toHaveTextContent("4,767.5 km from Lagos");
    const link = within(all[0]).getByRole("link", {
      name: /Visit retailer website \(HORNBACH Baumarkt AG\)/,
    });
    expect(link).toHaveAttribute("href", "https://www.hornbach.de");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", expect.stringContaining("noopener"));
  });

  it("the webhook simulator says nothing was sent and claims no verification", () => {
    open();
    expect(screen.queryByRole("log")).not.toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", {
        name: /Dispatch Simulated Inventory Webhook/,
      }),
    );
    const log = screen.getByRole("log", { name: "Simulated webhook log" });
    expect(log).toHaveTextContent(/nothing was sent and no inventory changed/);
    expect(log).toHaveTextContent("example payload with 4 sample items");
    expect(log).not.toHaveTextContent(/verified/i);
    expect(log).not.toHaveTextContent(/Updated 14 items/);
  });
});

describe("Merchant API page: distances come from the visitor's location", () => {
  it("with no location set, shows no distances and asks for one (no silent Lagos default)", () => {
    open();
    // Old page: every card said "… km from Lagos" for every visitor.
    expect(document.body).not.toHaveTextContent(/km from Lagos/);
    expect(document.body).not.toHaveTextContent(/ km from /);
    expect(screen.getByRole("status")).toHaveTextContent(
      "Set your location to see how far each sample store is from you.",
    );
    expect(
      screen.getByRole("button", { name: /Use My Location/ }),
    ).toBeInTheDocument();
    // Sample stores are still listed, just without a distance.
    expect(cards()).toHaveLength(2);
  });

  it("a visitor in Berlin gets distances measured from Berlin", () => {
    savedLocation({ latitude: 52.52, longitude: 13.405, label: "Berlin" });
    open();
    fireEvent.click(screen.getByRole("button", { name: "rebar" }));
    const [card] = cards();
    expect(card).toHaveTextContent("520.2 km from Berlin");
    expect(card).not.toHaveTextContent(/km from Lagos/);
    expect(screen.getByRole("status")).toHaveTextContent(
      "Sorted by distance from your location.",
    );
  });

  it("Use My Location measures from the GPS fix and re-sorts: a Houston visitor sees Home Depot first", async () => {
    const getCurrentPosition = vi.fn((ok: PositionCallback) =>
      ok({
        coords: { latitude: 29.76, longitude: -95.37, accuracy: 30 },
      } as GeolocationPosition),
    );
    vi.stubGlobal("navigator", {
      ...navigator,
      geolocation: { getCurrentPosition },
    });
    open();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /Use My Location/ }));
    });
    const [first, second] = cards();
    expect(within(first).getByText(/Quikrete 5000/)).toBeInTheDocument();
    expect(first).toHaveTextContent("0 km from your location");
    expect(second).toHaveTextContent("10,507.2 km from your location");
    expect(getCurrentPosition).toHaveBeenCalled();
  });

  it("a manual pick without map coordinates (stored as 0, 0) shows no distances instead of measuring from the ocean", () => {
    savedLocation({
      latitude: 0,
      longitude: 0,
      label: "Ikeja, Lagos, Nigeria",
    });
    open();
    expect(document.body).not.toHaveTextContent(/ km from /);
    expect(screen.getByRole("status")).toHaveTextContent(
      /has no map coordinates, so distances are not shown/,
    );
  });

  it("clearing the location removes the distances", () => {
    savedLocation(LAGOS);
    open();
    expect(cards()[0]).toHaveTextContent("23.6 km from Lagos");
    fireEvent.click(screen.getByRole("button", { name: "×" }));
    expect(document.body).not.toHaveTextContent(/ km from /);
    expect(sessionStorage.getItem("frelux_user_location")).toBeNull();
  });
});

describe("usableCoordinates", () => {
  it("accepts real points and rejects missing, out-of-range or 0, 0 placeholders", () => {
    expect(usableCoordinates({ latitude: 6.5, longitude: 3.4 })).toEqual({
      lat: 6.5,
      lng: 3.4,
    });
    expect(usableCoordinates({ latitude: 0, longitude: 3.4 })).toEqual({
      lat: 0,
      lng: 3.4,
    });
    expect(usableCoordinates(null)).toBeNull();
    expect(usableCoordinates({ latitude: 0, longitude: 0 })).toBeNull();
    expect(usableCoordinates({ latitude: NaN, longitude: 1 })).toBeNull();
    expect(usableCoordinates({ latitude: 95, longitude: 1 })).toBeNull();
  });
});

describe("findNearbyMerchantInventory", () => {
  it("measures from 0°, 0° (the old check treated 0 as 'no location')", () => {
    const items = findNearbyMerchantInventory({
      category: "cement",
      userLat: 0,
      userLng: 0,
    });
    expect(items.map((i) => i.storeLocation.distanceKm)).toEqual([
      822.1, 10525.7,
    ]);
  });

  it("a store exactly at the visitor's location is nearest, not last", () => {
    const items = findNearbyMerchantInventory({
      category: "cement",
      userLat: 29.7604,
      userLng: -95.3698,
    });
    expect(items[0].merchantName).toBe("Home Depot Pro Supplies");
    expect(items[0].storeLocation.distanceKm).toBe(0);
  });
});
