import { describe, expect, it } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

// Site-wide batch S5: the Merchant API page (/developers/merchant-webhooks) as
// a visitor opens it. Nothing is mocked: the page uses the real sample
// inventory, Haversine distances and currency formatting.

import MerchantMarketplaceApi from "@/pages/MerchantMarketplaceApi";
import { findNearbyMerchantInventory } from "@/lib/integrations/merchant-webhooks";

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

  it("cement from Lagos: Buildzone 23.6 km first, Home Depot 10,484.5 km second, prices keep their cents", () => {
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
