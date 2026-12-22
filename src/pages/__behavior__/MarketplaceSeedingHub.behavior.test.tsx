import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

/**
 * Site-wide batch S21: the marketplace seeding hub (`/pro-connect/liquidity`),
 * reached from Pro Connect's "Request a match".
 *
 * The page and the real seeding protocol (territories, submit functions) run.
 * Only the Supabase client stands in, so every assertion is on the row that
 * would reach marketplace_concierge_requests / marketplace_artisan_nominations.
 */

type Insert = { table: string; payload: Record<string, unknown> };

const m = vi.hoisted(() => ({
  inserts: [] as Insert[],
  nextResult: [] as Array<Promise<{ data: null; error: unknown }>>,
  seo: [] as Record<string, unknown>[],
}));

vi.mock("@/lib/supabase", () => ({
  supabase: {
    auth: { getUser: async () => ({ data: { user: null } }) },
    from: (table: string) => ({
      insert: (payload: Record<string, unknown>) => {
        m.inserts.push({ table, payload });
        return m.nextResult.shift() ?? Promise.resolve({ data: null, error: null });
      },
    }),
  },
}));
vi.mock("@/lib/seo", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/seo")>()),
  useSeo: (o: Record<string, unknown>) => {
    m.seo.push(o);
  },
}));

import MarketplaceSeedingHub from "@/pages/marketplace/MarketplaceSeedingHub";

function open() {
  return render(
    <MemoryRouter initialEntries={["/pro-connect/liquidity"]}>
      <MarketplaceSeedingHub />
    </MemoryRouter>,
  );
}

const conciergeName = () => screen.getByLabelText("Your name");
const conciergeEmail = () => screen.getByLabelText("Contact email");
const sendRequest = () => screen.getByRole("button", { name: /Send concierge request|Saving/ });

function deferred() {
  let resolve!: (v: { data: null; error: unknown }) => void;
  const promise = new Promise<{ data: null; error: unknown }>((r) => (resolve = r));
  return { promise, resolve };
}

beforeEach(() => {
  m.inserts.length = 0;
  m.nextResult.length = 0;
  m.seo.length = 0;
});

describe("marketplace seeding hub", () => {
  it("tells the truth about what happens to a request and promises no response time", () => {
    open();
    const text = document.body.textContent ?? "";
    expect(text).toContain("saved to FRELUX for manual review");
    // These were the old claims: browser-only storage (false since the
    // server tables landed) and response times presented as guarantees.
    expect(text).not.toMatch(/stored only in this browser/i);
    expect(text).not.toMatch(/guaranteed 4-hour|within 24 ?h|24h Escrow|Dispatch Guild/i);
    expect(text).toMatch(/1h planning target, not guaranteed/);

    const seo = m.seo[m.seo.length - 1];
    expect(seo.noIndex).toBe(true);
    expect(seo.canonicalPath).toBe("/pro-connect/liquidity");
    expect(String(seo.description)).not.toMatch(/accredited|20\+ countries/i);
  });

  it("labels planning figures as targets and partners as unverified", () => {
    open();
    expect(screen.queryByText("Verified Artisans")).toBeNull();
    expect(screen.getAllByText("Artisan target").length).toBeGreaterThan(0);
    expect(screen.queryByText(/Masters/)).toBeNull();
    expect(
      screen.getByText(/Nigerian Institute of Building \(NIOB\) \(planning example, not an affiliation\)/),
    ).toBeInTheDocument();
  });

  it("the tier filter narrows the territories and shows which filter is on", () => {
    open();
    const tier3 = screen.getByRole("button", { name: "Tier 3: Emerging" });
    expect(tier3).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(tier3);
    expect(tier3).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "All Territories" })).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByRole("button", { name: /Emerging & Rural Municipalities/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Nairobi Urban Core/ })).toBeNull();
  });

  it("a concierge request is saved for the territory picked, with its country and no invented budget", async () => {
    open();
    const nairobi = screen.getByRole("button", { name: /Nairobi Urban Core/ });
    fireEvent.click(nairobi);
    expect(nairobi).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByLabelText("Project budget")).toHaveValue("");

    fireEvent.change(conciergeName(), { target: { value: "  Wanjiru Kamau " } });
    fireEvent.change(conciergeEmail(), { target: { value: " wanjiru@example.com " } });
    fireEvent.click(sendRequest());

    const status = await screen.findByRole("status");
    expect(status).toHaveTextContent("Request saved for Nairobi Urban Core");
    expect(status).toHaveTextContent("no match or response time is guaranteed");
    expect(m.inserts).toHaveLength(1);
    expect(m.inserts[0].table).toBe("marketplace_concierge_requests");
    expect(m.inserts[0].payload).toMatchObject({
      client_name: "Wanjiru Kamau",
      client_email: "wanjiru@example.com",
      territory_name: "Nairobi Urban Core",
      country_code: "KE",
      trade_needed: "Structural Concrete & Rebar",
      project_budget_estimate: "",
      status: "received",
      created_by: null,
    });

    fireEvent.click(within(status).getByRole("button", { name: "Send another request" }));
    expect(conciergeName()).toHaveValue("");
    expect(conciergeEmail()).toHaveValue("");
  });

  it("a name of only spaces is refused before anything is saved", () => {
    open();
    fireEvent.change(conciergeName(), { target: { value: "   " } });
    fireEvent.change(conciergeEmail(), { target: { value: "a@b.co" } });
    fireEvent.click(sendRequest());
    expect(screen.getByRole("alert")).toHaveTextContent("Enter your name and email.");
    expect(m.inserts).toHaveLength(0);
  });

  it("a failed save keeps the form and what was typed, and Send again works", async () => {
    m.nextResult.push(Promise.resolve({ data: null, error: new Error("offline") }));
    open();
    fireEvent.change(conciergeName(), { target: { value: "Ada" } });
    fireEvent.change(conciergeEmail(), { target: { value: "ada@example.com" } });
    fireEvent.click(sendRequest());

    expect(await screen.findByRole("alert")).toHaveTextContent("We could not save that request");
    // The old page swapped the form for the error, with no way to retry.
    expect(conciergeName()).toHaveValue("Ada");
    expect(screen.queryByRole("status")).toBeNull();

    fireEvent.click(sendRequest());
    expect(await screen.findByRole("status")).toHaveTextContent("Request saved");
    expect(m.inserts).toHaveLength(2);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("pressing send twice while saving stores one request", async () => {
    const slow = deferred();
    m.nextResult.push(slow.promise);
    open();
    fireEvent.change(conciergeName(), { target: { value: "Ada" } });
    fireEvent.change(conciergeEmail(), { target: { value: "ada@example.com" } });
    fireEvent.click(sendRequest());
    await waitFor(() => expect(sendRequest()).toBeDisabled());
    expect(sendRequest()).toHaveTextContent("Saving...");
    fireEvent.submit(sendRequest().closest("form")!);
    slow.resolve({ data: null, error: null });
    await screen.findByRole("status");
    expect(m.inserts).toHaveLength(1);
  });

  it("a nomination needs a real phone number and defaults its town to the territory", async () => {
    open();
    fireEvent.click(screen.getByRole("button", { name: /Accra/ }));
    fireEvent.change(screen.getByLabelText("Contractor full name"), { target: { value: "Kwame Mensah" } });
    fireEvent.change(screen.getByLabelText("Contractor phone number"), { target: { value: "024" } });
    fireEvent.change(screen.getByLabelText("Your email"), { target: { value: "client@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: "Submit nomination" }));
    expect(screen.getByRole("alert")).toHaveTextContent("at least 7 digits");
    expect(m.inserts).toHaveLength(0);

    fireEvent.change(screen.getByLabelText("Contractor phone number"), { target: { value: "+233 24 123 4567" } });
    fireEvent.click(screen.getByRole("button", { name: "Submit nomination" }));
    const status = await screen.findByRole("status");
    expect(status).toHaveTextContent("Nomination saved for Kwame Mensah");
    expect(status).toHaveTextContent("no onboarding time is guaranteed");
    expect(m.inserts[0].table).toBe("marketplace_artisan_nominations");
    expect(m.inserts[0].payload).toMatchObject({
      artisan_name: "Kwame Mensah",
      artisan_phone: "+233 24 123 4567",
      client_email: "client@example.com",
      location_city: expect.stringMatching(/Accra/),
      verification_status: "pending_kyc",
    });

    fireEvent.click(within(status).getByRole("button", { name: "Nominate another contractor" }));
    expect(screen.getByLabelText("Contractor full name")).toHaveValue("");
    expect(screen.getByLabelText("Town or city")).toHaveValue("");
  });
});
