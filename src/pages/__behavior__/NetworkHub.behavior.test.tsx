/**
 * Network Hub (/admin/network-hub): an admin editing the live ad network
 * accounts. Runs against an in-memory database that can fail reads, throw,
 * and refuse writes the way row-level security does (no error, no rows).
 */
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type Row = Record<string, unknown>;

const db = vi.hoisted(() => ({
  providers: [] as Row[],
  placements: [] as Row[],
  readError: null as null | { message: string },
  readThrows: false,
  upsertRefused: false,
  placementRefused: new Set<string>(),
  settingsError: null as null | { message: string },
  upserts: [] as Row[][],
  placementWrites: [] as { id: string; payload: Row }[],
  settingsWrites: [] as { payload: Row; filter: string }[],
  invoke: vi.fn(),
  hold: null as null | Promise<void>,
}));

vi.mock("@/lib/auth", () => ({
  useAuth: () => ({ user: { id: "admin-1" }, loading: false }),
}));
vi.mock("@/lib/ad-config", () => ({ clearAdConfigCache: vi.fn() }));

vi.mock("@/lib/supabase", () => {
  const read = (table: string) => {
    const run = async () => {
      if (db.readThrows) throw new TypeError("Failed to fetch");
      if (db.readError && table === "ad_providers")
        return { data: null, error: db.readError };
      return {
        data: table === "ad_providers" ? db.providers : db.placements,
        error: null,
      };
    };
    const chain: Record<string, unknown> = {
      order: () => chain,
      in: async (_c: string, slugs: string[]) => ({
        data: db.providers.filter((p) => slugs.includes(p.slug as string)),
        error: null,
      }),
      then: (ok: (v: unknown) => unknown, ko?: (e: unknown) => unknown) =>
        run().then(ok, ko),
    };
    return chain;
  };
  return {
    supabase: {
      functions: { invoke: (...a: unknown[]) => db.invoke(...a) },
      from: (table: string) => ({
        select: () => read(table),
        upsert: (rows: Row[]) => ({
          select: async () => {
            if (db.hold) await db.hold;
            db.upserts.push(rows);
            if (db.upsertRefused) return { data: [], error: null };
            for (const r of rows) {
              const i = db.providers.findIndex((p) => p.slug === r.slug);
              if (i >= 0) db.providers[i] = { ...db.providers[i], ...r };
              else db.providers.push({ id: `new-${r.slug}`, ...r });
            }
            return { data: rows.map((r) => ({ slug: r.slug })), error: null };
          },
        }),
        update: (payload: Row) => ({
          eq: (_c: string, id: string) => ({
            select: async () => {
              db.placementWrites.push({ id, payload });
              if (db.placementRefused.has(id)) return { data: [], error: null };
              const p = db.placements.find((x) => x.id === id);
              if (p) Object.assign(p, payload);
              return { data: p ? [{ id }] : [], error: null };
            },
          }),
          not: (c: string, op: string, v: unknown) => ({
            select: async () => {
              db.settingsWrites.push({ payload, filter: `${c} ${op} ${v}` });
              return db.settingsError
                ? { data: null, error: db.settingsError }
                : { data: [{ id: "8f1c…" }], error: null };
            },
          }),
          neq: () => ({
            // The old filter: a uuid column compared with "" always fails.
            select: async () => ({
              data: null,
              error: { message: 'invalid input syntax for type uuid: ""' },
            }),
            then: (ok: (v: unknown) => unknown) =>
              Promise.resolve({
                error: { message: 'invalid input syntax for type uuid: ""' },
              }).then(ok),
          }),
        }),
      }),
    },
  };
});

const provider = (slug: string, extra: Row = {}): Row => ({
  id: `prov-${slug}`,
  name: slug,
  slug,
  provider_type: "display",
  is_active: true,
  priority: 1,
  credentials: {},
  settings: {},
  is_system: true,
  created_at: "",
  updated_at: "",
  ...extra,
});
const placement = (key: string, extra: Row = {}): Row => ({
  id: `pl-${key}`,
  placement_key: key,
  placement_name: key,
  is_active: true,
  ad_unit_ids: {},
  ...extra,
});

function seed() {
  db.providers = [
    provider("google_adsense", {
      credentials: { publisher_id: "ca-pub-3404100134534192" },
      settings: { auto_ads: true },
    }),
    provider("monetag", { is_active: false, credentials: { zone_id: "1234567" } }),
    provider("adsterra", { is_active: true, credentials: {} }),
    provider("house_cross_promo", { is_active: false }),
  ];
  // learn_in_article and learn_article_bottom deliberately have no row.
  db.placements = [
    placement("home_top"),
    placement("home_native"),
    placement("home_sidebar"),
    placement("global_footer"),
  ];
}

beforeEach(() => {
  seed();
  db.readError = null;
  db.readThrows = false;
  db.upsertRefused = false;
  db.placementRefused = new Set();
  db.settingsError = null;
  db.upserts = [];
  db.placementWrites = [];
  db.settingsWrites = [];
  db.hold = null;
  db.invoke.mockReset();
});
afterEach(() => vi.unstubAllGlobals());

async function open() {
  const Hub = (await import("@/pages/admin/NetworkHub")).default;
  render(
    <MemoryRouter>
      <Hub />
    </MemoryRouter>,
  );
  return screen.findByPlaceholderText("ca-pub-XXXXXXXXXXXXXXXX");
}
const saveButton = () =>
  screen.getByRole("button", { name: /Save & Sync|Syncing|Saved/i });
const problemsBox = () => screen.getByRole("alert", { name: /Fix before saving/i });
const tab = (name: RegExp) =>
  fireEvent.click(screen.getAllByRole("button", { name })[0]);
const type = (el: HTMLElement, v: string) => fireEvent.change(el, { target: { value: v } });

describe("Network Hub: loading", () => {
  it("a failed read shows the reason with Try again and no form that could blank live keys", async () => {
    db.readError = { message: "permission denied for table ad_providers" };
    const Hub = (await import("@/pages/admin/NetworkHub")).default;
    render(<MemoryRouter><Hub /></MemoryRouter>);
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toMatch(/Could not load the ad network settings: permission denied/);
    expect(screen.queryByPlaceholderText("ca-pub-XXXXXXXXXXXXXXXX")).toBeNull();
    expect(screen.queryByRole("button", { name: /Save & Sync/i })).toBeNull();

    db.readError = null;
    fireEvent.click(screen.getByRole("button", { name: /Try again/i }));
    const pub = (await screen.findByPlaceholderText("ca-pub-XXXXXXXXXXXXXXXX")) as HTMLInputElement;
    expect(pub.value).toBe("ca-pub-3404100134534192");
  });

  it("a thrown read does not leave the loading card up", async () => {
    db.readThrows = true;
    const Hub = (await import("@/pages/admin/NetworkHub")).default;
    render(<MemoryRouter><Hub /></MemoryRouter>);
    expect((await screen.findByRole("alert")).textContent).toMatch(/Failed to fetch/);
    expect(screen.queryByText(/Loading ad network settings/)).toBeNull();
  });
});

describe("Network Hub: values the live site would ignore", () => {
  it("a placeholder publisher ID is refused before anything is written", async () => {
    const pub = await open();
    type(pub, "ca-pub-XXXX");
    expect(problemsBox().textContent).toMatch(/"ca-pub-XXXX" is not a publisher ID/);
    expect((saveButton() as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(saveButton());
    expect(db.upserts).toHaveLength(0);
  });

  it("a publisher ID typed without ca- is saved in the form AdSense needs", async () => {
    const pub = await open();
    type(pub, " pub-1234567890123456 ");
    fireEvent.click(saveButton());
    await screen.findByText(/Saved: all network settings synced/);
    const adsense = db.upserts[0].find((r) => r.slug === "google_adsense")!;
    expect((adsense.credentials as Row).publisher_id).toBe("ca-pub-1234567890123456");
  });

  it("a bad additional publisher ID is named instead of silently dropped", async () => {
    await open();
    type(screen.getByPlaceholderText("ca-pub-…, ca-pub-…"), "ca-pub-1111111111111111, typo");
    expect(problemsBox().textContent).toMatch(/additional publisher ID "typo"/);
  });

  it("Monetag zones must be numbers and the SDK URL must be one the site will load", async () => {
    await open();
    tab(/^Monetag$/);
    type(screen.getByPlaceholderText("e.g. 1234567"), "zone-abc");
    type(screen.getByPlaceholderText("https://<cdn-domain>/sdk.js"), "http://cdn.example.com/sdk.js");
    const box = problemsBox().textContent ?? "";
    expect(box).toMatch(/Display tag Zone ID "zone-abc" must be a number/);
    expect(box).toMatch(/SDK Script URL must be the https:\/\/ address/);

    type(screen.getByPlaceholderText("e.g. 1234567"), "7654321");
    type(screen.getByPlaceholderText("https://<cdn-domain>/sdk.js"), "https://cdn.example.com/sdk.js");
    expect(screen.queryByRole("alert", { name: /Fix before saving/i })).toBeNull();
  });

  it("an Adsterra Direct Link that is not https is refused", async () => {
    await open();
    tab(/^Adsterra$/);
    type(screen.getByPlaceholderText("https://example.com/..."), "javascript:alert(1)");
    expect(problemsBox().textContent).toMatch(/Direct Link URL must be a full https:\/\/ address/);
  });

  it("a partner promo needs a headline and a real web link; a good one saves", async () => {
    await open();
    tab(/House Promos/);
    fireEvent.click(screen.getByRole("button", { name: /Add partner/i }));
    type(screen.getByPlaceholderText("Headline, e.g. Buy building materials online"), "Cement deals");
    expect(problemsBox().textContent).toMatch(/partner 1 needs a link/);
    const link = screen.getByRole("textbox", { name: "Partner 1 link" });
    type(link, "javascript:alert(1)");
    expect(problemsBox().textContent).toMatch(/"javascript:alert\(1\)" is not a web address/);
    type(link, "https://cement.example.com/deals");
    expect(screen.queryByRole("alert", { name: /Fix before saving/i })).toBeNull();
    fireEvent.click(saveButton());
    await screen.findByText(/Saved: all network settings synced/);
    const house = db.upserts[0].find((r) => r.slug === "house_cross_promo")!;
    const promos = (house.settings as Row).external_promos as Row[];
    expect(promos).toHaveLength(1);
    expect(promos[0]).toMatchObject({ label: "Cement deals", url: "https://cement.example.com/deals" });
  });

  it("unit IDs typed for a slot with no placement row are named, not lost", async () => {
    await open();
    // Fourth AdSense unit box = In-article (learn_in_article), which has no row.
    const units = screen.getAllByPlaceholderText("10-digit unit id");
    type(units[3], "1234567890");
    expect(problemsBox().textContent).toMatch(/In-article \(learn_in_article\): there is no placement row/);
    type(units[3], "");
    type(units[0], "12ab");
    expect(problemsBox().textContent).toMatch(/Header \(top of page\) unit "12ab" must be digits only/);
  });
});

describe("Network Hub: saving", () => {
  it("writes the header unit, keeps other units, and updates the site settings copy", async () => {
    db.placements[0].ad_unit_ids = { "prov-adsterra": "a".repeat(32) };
    await open();
    type(screen.getAllByPlaceholderText("10-digit unit id")[0], "9876543210");
    fireEvent.click(saveButton());
    await screen.findByText(/Saved: all network settings synced/);
    const top = db.placementWrites.find((w) => w.id === "pl-home_top")!;
    expect(top.payload.ad_unit_ids).toEqual({
      "prov-adsterra": "a".repeat(32),
      "prov-google_adsense": "9876543210",
    });
    // The old `.neq("id", "")` failed on the uuid column every time.
    expect(db.settingsWrites).toHaveLength(1);
    expect(db.settingsWrites[0].filter).toBe("id is null");
    expect(db.settingsWrites[0].payload.adsense_publisher_id).toBe("ca-pub-3404100134534192");
    expect(screen.queryByText(/legacy site settings copy/)).toBeNull();
  });

  it("a write refused by row-level security says Not saved", async () => {
    db.upsertRefused = true;
    const pub = await open();
    type(pub, "ca-pub-1234567890123456");
    fireEvent.click(saveButton());
    expect((await screen.findByRole("alert")).textContent).toMatch(/Not saved: the database did not accept google_adsense/);
    expect(screen.queryByText(/Saved: all network settings/)).toBeNull();
    expect(db.placementWrites).toHaveLength(0);
  });

  it("a refused slot write is named and the save is not reported as complete", async () => {
    db.placementRefused.add("pl-home_top");
    await open();
    type(screen.getAllByPlaceholderText("10-digit unit id")[0], "9876543210");
    fireEvent.click(saveButton());
    expect((await screen.findByRole("alert")).textContent).toMatch(
      /Network settings saved, but these slots were not: Header \(top of page\) \(refused by the database\)/,
    );
    expect(screen.queryByText(/Saved: all network settings/)).toBeNull();
  });

  it("a failed site settings copy is said, not hidden in the console", async () => {
    db.settingsError = { message: "permission denied for table site_settings" };
    const pub = await open();
    type(pub, "ca-pub-1234567890123456");
    fireEvent.click(saveButton());
    await screen.findByText(/Saved: all network settings synced/);
    expect(screen.getByText(/legacy site settings copy of the publisher ID was not updated \(permission denied/)).toBeTruthy();
  });

  it("a double click saves once", async () => {
    let release!: () => void;
    db.hold = new Promise<void>((r) => (release = r));
    const pub = await open();
    type(pub, "ca-pub-1234567890123456");
    const btn = saveButton();
    fireEvent.click(btn);
    fireEvent.click(btn);
    release();
    await screen.findByText(/Saved: all network settings synced/);
    expect(db.upserts).toHaveLength(1);
  });
});

describe("Network Hub: AI assistant and live checks", () => {
  it("the AI assistant refuses a non-web address without calling the server", async () => {
    db.invoke.mockResolvedValue({
      data: { label: "Steel Hub", url: "https://steelhub.example.com", blurb: "Rebar" },
      error: null,
    });
    await open();
    tab(/House Promos/);
    const box = screen.getByRole("textbox", { name: "Website to turn into an ad" });
    type(box, "javascript:alert(1)");
    fireEvent.click(screen.getByRole("button", { name: /Generate/i }));
    expect(await screen.findByText(/is not a web address/)).toBeTruthy();
    expect(db.invoke).not.toHaveBeenCalled();

    type(box, "steelhub.example.com");
    fireEvent.click(screen.getByRole("button", { name: /Generate/i }));
    await waitFor(() => expect(db.invoke).toHaveBeenCalledTimes(1));
    expect(db.invoke.mock.calls[0][1]).toEqual({ body: { url: "https://steelhub.example.com" } });
    expect(((await screen.findByDisplayValue("Steel Hub")) as HTMLInputElement).value).toBe("Steel Hub");
  });

  it("an Adsterra unit with no serve domain is probed on the default domain, not https:///", async () => {
    const key = "0123456789abcdef0123";
    db.providers[0].credentials = {}; // no AdSense, so Adsterra fills the slot
    db.placements[0].ad_unit_ids = { "prov-adsterra": key };
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 200 });
    vi.stubGlobal("fetch", fetchMock);
    await open();
    tab(/Placement Slots/);
    fireEvent.click(screen.getByRole("button", { name: /Run live checks/i }));
    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        `https://www.highperformanceformat.com/${key}/invoke.js`,
        expect.anything(),
      ),
    );
    const row = screen.getAllByText("home_top").map((n) => n.closest("tr")).find(Boolean)!;
    await waitFor(() => expect(within(row).getByText(/Unit reachable and serving/)).toBeTruthy());
  });
});
