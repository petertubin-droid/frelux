/**
 * Contractor project → Operations tab (batch C9).
 *
 * The tab sums up tax, credentials, procurement and schedule for one project.
 * Each case drives the tab as a contractor would (open it, press Try again,
 * follow its links) and reads back what it says. Only the database reads, the
 * signed-in user and the work-calendar lookup stand in; the credential labels,
 * procurement state machine and tab logic are real.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { OperationsTab } from "@/pages/contractor/OperationsTab";
import type {
  DbContractorProject,
  DbProjectQuotation,
  DbProjectTimeline,
} from "@/types/database";

type Answer = { data: unknown; error: unknown } | "throw";
const db = vi.hoisted(() => ({
  answers: {} as Record<string, Answer[]>,
  calls: {} as Record<string, number>,
}));

/** Each read of a table takes the next queued answer (the last one repeats). */
function answerFor(table: string): Promise<{ data: unknown; error: unknown }> {
  db.calls[table] = (db.calls[table] ?? 0) + 1;
  const queue = db.answers[table] ?? [{ data: [], error: null }];
  const answer = queue.length > 1 ? queue.shift()! : queue[0];
  if (answer === "throw") return Promise.reject(new Error("Failed to fetch"));
  return Promise.resolve(answer);
}

vi.mock("@/lib/supabase", () => {
  const builder = (table: string) => {
    const chain: Record<string, unknown> = {};
    chain.select = () => chain;
    chain.eq = () => chain;
    chain.order = () => chain;
    chain.then = (ok: (v: unknown) => unknown, bad?: (e: unknown) => unknown) =>
      answerFor(table).then(ok, bad);
    return chain;
  };
  return {
    supabase: { from: (table: string) => builder(table) },
    isSupabaseConfigured: true,
  };
});

const auth = vi.hoisted(() => ({
  user: { id: "u1" } as { id: string } | null,
}));
vi.mock("@/lib/auth", () => ({ useAuth: () => ({ user: auth.user }) }));

const calendar = vi.hoisted(() => ({ resolve: vi.fn() }));
vi.mock("@/lib/calendars/work-calendar", () => ({
  resolveWorkCalendar: (...args: unknown[]) => calendar.resolve(...args),
}));

const navigate = vi.fn();

const project = (countryCode: string | null = "NG") =>
  ({
    id: "p1",
    user_id: "u1",
    name: "Lekki duplex",
    currency: "NGN",
    location: countryCode ? { country_code: countryCode } : null,
  }) as unknown as DbContractorProject;

const quotation = (overrides: Partial<DbProjectQuotation>) =>
  ({
    id: "q1",
    project_id: "p1",
    version: 1,
    tax_source: null,
    tax_percentage: null,
    tax_amount: 0,
    tax_rule_code: null,
    tax_citation_title: null,
    tax_citation_publisher: null,
    tax_validation_state: null,
    ...overrides,
  }) as unknown as DbProjectQuotation;

const phases = [
  { id: "t1", end_day: 5, is_completed: true },
  { id: "t2", end_day: 12, is_completed: true },
  { id: "t3", end_day: 20, is_completed: false },
] as unknown as DbProjectTimeline[];

function open(props: Partial<Parameters<typeof OperationsTab>[0]> = {}) {
  return render(
    <MemoryRouter>
      <OperationsTab
        project={project()}
        quotations={[]}
        timeline={[]}
        onNavigateTab={navigate}
        {...props}
      />
    </MemoryRouter>,
  );
}

const section = (name: string) => screen.findByRole("region", { name });
const DAY = 24 * 60 * 60 * 1000;
const iso = (offsetDays: number) =>
  new Date(Date.now() + offsetDays * DAY).toISOString();

const MISSING = {
  status: "missing",
  calendar: null,
  note: "No verified work calendar exists for this location and year.",
};

beforeEach(() => {
  db.answers = {};
  db.calls = {};
  auth.user = { id: "u1" };
  navigate.mockReset();
  calendar.resolve.mockReset();
  calendar.resolve.mockResolvedValue(MISSING);
});

describe("Operations tab: schedule", () => {
  it("a stale calendar is shown as out of date, never in green as verified coverage", async () => {
    calendar.resolve.mockResolvedValue({
      status: "stale",
      calendar: { country_code: "NG", effective_year: 2026 },
      note: "The NG 2026 calendar has not been refreshed recently. Working-day counts may be out of date.",
    });
    open();
    const schedule = await section("Schedule");
    expect(
      within(schedule).getByText(
        "The site country's work calendar is out of date",
      ),
    ).toBeTruthy();
    expect(
      within(schedule).getByText(/not been refreshed recently/),
    ).toBeTruthy();
    expect(
      within(schedule).queryByText(
        "Verified work calendar covers the site country",
      ),
    ).toBeNull();
  });

  it("phase progress shows even when no verified calendar covers the country (2 of 3, about 20 working days)", async () => {
    open({ timeline: phases });
    const schedule = await section("Schedule");
    expect(
      within(schedule).getByText(
        "No verified work calendar for the site country",
      ),
    ).toBeTruthy();
    expect(
      within(schedule).getByText(
        /2 of 3 phases complete\. The template plan runs to about 20 working days/,
      ),
    ).toBeTruthy();
    fireEvent.click(
      within(schedule).getByRole("button", { name: /Open timeline/ }),
    );
    expect(navigate).toHaveBeenCalledWith("timeline");
  });

  it("with no site country, Review project details opens the project overview, not the timeline", async () => {
    open({ project: project(null) });
    const schedule = await section("Schedule");
    expect(
      within(schedule).getByText(/site country is not recorded/),
    ).toBeTruthy();
    expect(calendar.resolve).not.toHaveBeenCalled();
    fireEvent.click(
      within(schedule).getByRole("button", { name: /Review project details/ }),
    );
    expect(navigate).toHaveBeenCalledWith("overview");
  });

  it("a calendar lookup that fails says so, the other sections still load, and Try again checks it again", async () => {
    calendar.resolve
      .mockRejectedValueOnce(new Error("Failed to fetch"))
      .mockResolvedValue({
        status: "available",
        calendar: { country_code: "NG" },
        note: "",
      });
    db.answers.procurement_records = [
      {
        data: [
          {
            id: "r1",
            title: "Cement",
            supplier: "Dangote",
            status: "delivered",
            updated_at: "2026-12-20",
          },
        ],
        error: null,
      },
    ];
    open();
    const schedule = await section("Schedule");
    expect(
      within(schedule).getByText("Calendar status unavailable"),
    ).toBeTruthy();
    expect(
      within(await section("Procurement and shipments")).getByText(/Cement/),
    ).toBeTruthy();
    fireEvent.click(
      within(schedule).getByRole("button", { name: "Try again" }),
    );
    expect(
      await within(await section("Schedule")).findByText(
        "Verified work calendar covers the site country",
      ),
    ).toBeTruthy();
    expect(calendar.resolve).toHaveBeenCalledTimes(2);
  });

  it("a calendar service that answers 'unavailable' is not reported as 'no calendar exists'", async () => {
    calendar.resolve.mockResolvedValue({
      status: "unavailable",
      calendar: null,
      note: "The work calendar could not be checked right now.",
    });
    open();
    const schedule = await section("Schedule");
    expect(
      within(schedule).getByText("Calendar status unavailable"),
    ).toBeTruthy();
    expect(
      within(schedule).queryByText(
        "No verified work calendar for the site country",
      ),
    ).toBeNull();
  });
});

describe("Operations tab: credentials and procurement", () => {
  it("an expired credential is counted as expired, not as registry verified", async () => {
    db.answers.pro_credentials = [
      {
        data: [
          {
            id: "c1",
            professional_body: "COREN",
            credential_type: "licence",
            verification_status: "verified_by_source",
            expires_at: iso(-3),
          },
          {
            id: "c2",
            professional_body: "NIOB",
            credential_type: "membership",
            verification_status: "verified_by_reviewer",
            expires_at: iso(200),
          },
          {
            id: "c3",
            professional_body: "NIQS",
            credential_type: "licence",
            verification_status: "verified_by_source",
            expires_at: iso(10),
          },
        ],
        error: null,
      },
    ];
    open();
    const creds = await section("Workforce credentials");
    expect(
      within(creds).getByText("1 registry verified, 1 document reviewed"),
    ).toBeTruthy();
    expect(
      within(creds).getByText(
        "1 credential has expired and is not counted as verified",
      ),
    ).toBeTruthy();
    expect(within(creds).getByText(/1 expires within 30 days/)).toBeTruthy();
  });

  it("when both reads are refused, both sections say permission denied (one does not hide the other)", async () => {
    db.answers.pro_credentials = [{ data: null, error: { code: "42501" } }];
    db.answers.procurement_records = [{ data: null, error: { code: "42501" } }];
    open();
    expect(
      within(await section("Workforce credentials")).getByText(
        "Permission denied for saved credentials",
      ),
    ).toBeTruthy();
    expect(
      within(await section("Procurement and shipments")).getByText(
        "Permission denied for procurement records",
      ),
    ).toBeTruthy();
  });

  it("a failed procurement read offers Try again, which loads the records and their counts", async () => {
    db.answers.procurement_records = [
      "throw",
      {
        data: [
          {
            id: "r1",
            title: "Rebar Y12",
            supplier: "Kam Steel",
            status: "in_transit",
            updated_at: "2026-12-22",
          },
          {
            id: "r2",
            title: "Blocks",
            supplier: null,
            status: "customs_hold",
            updated_at: "2026-12-21",
          },
          {
            id: "r3",
            title: "Sand",
            supplier: null,
            status: "delivered",
            updated_at: "2026-12-20",
          },
          {
            id: "r4",
            title: "Tiles",
            supplier: null,
            status: "cancelled",
            updated_at: "2026-12-19",
          },
        ],
        error: null,
      },
    ];
    open();
    const proc = await section("Procurement and shipments");
    expect(within(proc).getByText("Procurement data unavailable")).toBeTruthy();
    fireEvent.click(within(proc).getByRole("button", { name: "Try again" }));
    const loaded = await section("Procurement and shipments");
    expect(
      await within(loaded).findByText("1 record needs attention"),
    ).toBeTruthy();
    expect(
      within(loaded).getByText("1 cancelled record is not counted above."),
    ).toBeTruthy();
    expect(within(loaded).getByText(/Rebar Y12 — Kam Steel/)).toBeTruthy();
    expect(db.calls.procurement_records).toBe(2);
  });

  it("signed out, the credentials card asks to sign in instead of saying the data failed", async () => {
    auth.user = null;
    open();
    const creds = await section("Workforce credentials");
    expect(
      within(creds).getByText("Sign in to see your credentials"),
    ).toBeTruthy();
    expect(db.calls.pro_credentials).toBeUndefined();
  });
});

describe("Operations tab: tax", () => {
  it("an older quotation with tax applied but no recorded source does not claim no tax was applied", async () => {
    open({
      quotations: [
        quotation({
          version: 1,
          tax_source: null,
          tax_percentage: 7.5,
          tax_amount: 75000,
        } as Partial<DbProjectQuotation>),
      ],
    });
    const tax = await section("Tax status");
    expect(
      within(tax).getByText("Tax applied (7.5%), source not recorded"),
    ).toBeTruthy();
    expect(
      within(tax).queryByText("Tax not determined on the latest quotation"),
    ).toBeNull();
  });

  it("reads the latest version: v2 with a verified rule wins over v1 with none", async () => {
    open({
      quotations: [
        quotation({
          id: "q1",
          version: 1,
          tax_source: "not_determined",
        } as Partial<DbProjectQuotation>),
        quotation({
          id: "q2",
          version: 2,
          tax_source: "verified_rule",
          tax_rule_code: "NG-VAT",
          tax_percentage: 7.5,
          tax_amount: 75000,
          tax_validation_state: "validated",
        } as Partial<DbProjectQuotation>),
      ],
    });
    const tax = await section("Tax status");
    expect(
      within(tax).getByText(/Applied verified rule NG-VAT \(7\.5%\)/),
    ).toBeTruthy();
    fireEvent.click(
      within(tax).getByRole("button", { name: /Open quotation/ }),
    );
    expect(navigate).toHaveBeenCalledWith("quotation");
  });
});
