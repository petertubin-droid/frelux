/**
 * Behaviour: project Site tab (contractor project dashboard → Site).
 *
 * The page, the real site-location chain (`@/lib/geospatial/site-location`:
 * validation, CRS, spherical area) and the real imagery licence registry
 * (`@/lib/geospatial/imagery`) and SiteMap run. Only the Supabase client
 * stands in, as in-memory `project_site_locations` / `project_imagery`
 * tables that apply `eq`, `upsert` on project_id, `insert` and `delete`,
 * so assertions are on what a contractor sees and what is stored.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

type Row = Record<string, unknown>;
const db = vi.hoisted(() => ({
  tables: {} as Record<string, Row[]>,
  failRead: new Set<string>(),
  failWrite: new Set<string>(),
  writes: [] as Array<{ table: string; op: string; row?: Row; id?: unknown }>,
  seq: 0,
}));

vi.mock("@/lib/supabase", () => {
  const from = (table: string) => {
    const filters: Array<[string, unknown]> = [];
    let op: "select" | "delete" = "select";
    let pendingInsert: Row | null = null;
    const rows = () =>
      (db.tables[table] ?? []).filter((r) =>
        filters.every(([k, v]) => r[k] === v),
      );
    const run = async () => {
      if (op === "delete") {
        if (db.failWrite.has(table))
          return { data: null, error: { message: "delete refused" } };
        const gone = rows();
        db.tables[table] = (db.tables[table] ?? []).filter(
          (r) => !gone.includes(r),
        );
        db.writes.push({ table, op: "delete", id: filters[0]?.[1] });
        return { data: null, error: null };
      }
      if (db.failRead.has(table))
        return { data: null, error: { message: "service unavailable" } };
      return { data: rows(), error: null };
    };
    const q = {
      select: () => q,
      eq: (k: string, v: unknown) => {
        filters.push([k, v]);
        return q;
      },
      order: () => q,
      delete: () => {
        op = "delete";
        return q;
      },
      maybeSingle: async () => {
        const { data, error } = await run();
        return { data: (data as Row[] | null)?.[0] ?? null, error };
      },
      upsert: async (row: Row) => {
        if (db.failWrite.has(table))
          return { error: { message: "write refused" } };
        const list = (db.tables[table] ??= []);
        const i = list.findIndex((r) => r.project_id === row.project_id);
        if (i >= 0) list[i] = { ...row };
        else list.push({ ...row });
        db.writes.push({ table, op: "upsert", row });
        return { error: null };
      },
      insert: (row: Row) => {
        pendingInsert = row;
        return q;
      },
      single: async () => {
        if (!pendingInsert) return { data: null, error: { message: "no row" } };
        if (db.failWrite.has(table))
          return { data: null, error: { message: "write refused" } };
        const stored = {
          ...pendingInsert,
          id: `img-${++db.seq}`,
          user_id: "u1",
          created_at: new Date().toISOString(),
        };
        (db.tables[table] ??= []).unshift(stored);
        db.writes.push({ table, op: "insert", row: stored });
        return { data: stored, error: null };
      },
      then: (ok: (v: unknown) => unknown, bad?: (e: unknown) => unknown) =>
        run().then(ok, bad),
    };
    return q;
  };
  return { supabase: { from } };
});

import { SiteTab } from "@/pages/contractor/SiteTab";

const ACCRA = {
  project_id: "p1",
  lat: 5.6037,
  lon: -0.187,
  source_crs: "EPSG:4326",
  polygon: null,
  site_area_m2: null,
  accuracy_note: "Spherical formula, ~0.5% ellipsoid accuracy.",
};

const drone = (over: Row = {}): Row => ({
  id: "d1",
  project_id: "p1",
  user_id: "u1",
  provider_id: "custom",
  name: "Flyover March",
  license_name: "Contractor-owned survey licence",
  license_url: null,
  attribution: "© Site survey team",
  captured_on: "2026-03-02",
  coverage_note: "Whole plot",
  tile_url_template: "https://tiles.example.org/fly/{z}/{x}/{y}.png",
  license_expires_on: null,
  notes: null,
  created_at: "2026-03-03T00:00:00Z",
  ...over,
});

const esri = (over: Row = {}): Row => ({
  ...drone(),
  id: "s1",
  provider_id: "esri-world-imagery",
  name: "Esri subscription",
  license_name: "Esri master agreement",
  tile_url_template: null,
  ...over,
});

const siteWrites = () =>
  db.writes.filter((w) => w.table === "project_site_locations");

beforeEach(() => {
  db.tables = {
    project_site_locations: [{ ...ACCRA }],
    project_imagery: [],
  };
  db.failRead.clear();
  db.failWrite.clear();
  db.writes = [];
  db.seq = 0;
});

afterEach(() => {
  vi.restoreAllMocks();
});

const latitude = () => screen.getByLabelText(/^Latitude /);
const longitude = () => screen.getByLabelText(/^Longitude /);
const saveButton = () =>
  screen.getByRole("button", { name: /save site location/i });

async function loaded() {
  await waitFor(() => expect(latitude()).toHaveValue("5.6037"));
}

describe("Site tab — behaviour", () => {
  it("saves a typed pin and boundary, then maps the stored site with its real spherical area", async () => {
    const user = userEvent.setup();
    db.tables.project_site_locations = [];
    render(<SiteTab projectId="p1" />);
    expect(
      await screen.findByText(/No site location saved for this project yet/),
    ).toBeInTheDocument();

    await user.type(latitude(), "5.6037");
    await user.type(longitude(), "-0.1870");
    await user.type(
      screen.getByLabelText(/^Optional site boundary/),
      "5.6037, -0.1870\n5.6046, -0.1870\n5.6046, -0.1861",
    );
    await user.click(saveButton());

    expect(await screen.findByText("Saved.")).toBeInTheDocument();
    const [w] = siteWrites();
    expect(w.op).toBe("upsert");
    expect(w.row).toMatchObject({ project_id: "p1", lat: 5.6037, lon: -0.187 });
    // ~100 m × ~100 m triangle → ~5,000 m² (computed by the real chain).
    const area = w.row!.site_area_m2 as number;
    expect(area).toBeGreaterThan(4_500);
    expect(area).toBeLessThan(5_500);
    expect(screen.getByText(/Pin: 5\.60370, -0\.18700/)).toBeInTheDocument();
    expect(screen.getByText(/Boundary area:/)).toBeInTheDocument();
  });

  it("refuses a blank latitude instead of saving the site at 0° (the Gulf of Guinea)", async () => {
    const user = userEvent.setup();
    render(<SiteTab projectId="p1" />);
    await loaded();
    await user.clear(latitude());
    await user.click(saveButton());
    expect(
      await screen.findByText(/must be decimal degrees/i),
    ).toBeInTheDocument();
    expect(siteWrites()).toEqual([]);

    // A blank half of a boundary line is refused the same way.
    await user.type(latitude(), "5.6037");
    await user.type(
      screen.getByLabelText(/^Optional site boundary/),
      "5.6037, -0.1870\n, -0.1870\n5.6046, -0.1861",
    );
    await user.click(saveButton());
    expect(await screen.findByText(/is not numeric/)).toBeInTheDocument();
    expect(siteWrites()).toEqual([]);
  });

  it("a failed read is not 'no site': it says so, pauses saving, and Try again loads the stored pin", async () => {
    const user = userEvent.setup();
    db.failRead.add("project_site_locations");
    render(<SiteTab projectId="p1" />);
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(/could not be loaded/);
    expect(alert).toHaveTextContent(/Saving is paused/);
    expect(
      screen.queryByText(/No site location saved/),
    ).not.toBeInTheDocument();
    expect(saveButton()).toBeDisabled();
    expect(siteWrites()).toEqual([]);

    db.failRead.delete("project_site_locations");
    await user.click(within(alert).getByRole("button", { name: "Try again" }));
    await loaded();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(saveButton()).toBeEnabled();
  });

  it("switching to another project starts a clean form and saves to that project only", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<SiteTab projectId="p1" />);
    await loaded();
    rerender(<SiteTab projectId="p2" />);
    expect(
      await screen.findByText(/No site location saved for this project yet/),
    ).toBeInTheDocument();
    expect(latitude()).toHaveValue("");
    expect(longitude()).toHaveValue("");
    expect(screen.queryByText(/Pin: 5\.60370/)).not.toBeInTheDocument();

    await user.type(latitude(), "-1.2921");
    await user.type(longitude(), "36.8219");
    await user.click(saveButton());
    await screen.findByText("Saved.");
    expect(siteWrites().map((w) => w.row?.project_id)).toEqual(["p2"]);
    expect(
      db.tables.project_site_locations.find((r) => r.project_id === "p1"),
    ).toMatchObject({ lat: 5.6037 });
  });

  it("registered drone imagery becomes a basemap choice and renders its own tiles with its disclosure", async () => {
    const user = userEvent.setup();
    render(<SiteTab projectId="p1" />);
    await loaded();
    await user.click(screen.getByText("Register drone / hosted imagery"));
    await user.type(screen.getByLabelText(/^Imagery set name/), "Flyover March");
    await user.type(
      screen.getByLabelText(/^License it is used under/),
      "Contractor-owned survey licence",
    );
    await user.type(screen.getByLabelText(/^Capture date/), "2026-03-02");
    await user.type(
      screen.getByLabelText(/^Hosted XYZ tile URL/),
      "https://tiles.example.org/fly/{{z}/{{x}/{{y}.png",
    );
    await user.click(
      screen.getByRole("button", { name: "Register imagery record" }),
    );
    expect(
      await screen.findByText("Drone imagery registered with its license record."),
    ).toBeInTheDocument();
    expect(db.writes.filter((w) => w.op === "insert")).toHaveLength(1);

    const basemaps = screen.getByRole("group", { name: "Basemap" });
    const choice = within(basemaps).getByRole("button", { name: "Flyover March" });
    await user.click(choice);
    expect(choice).toHaveAttribute("aria-pressed", "true");
    await waitFor(() => {
      const srcs = Array.from(document.querySelectorAll("img")).map((i) =>
        i.getAttribute("src"),
      );
      expect(srcs.some((s) => s?.startsWith("https://tiles.example.org/fly/"))).toBe(true);
      expect(srcs.some((s) => s?.includes("tile.openstreetmap.org"))).toBe(false);
    });
    expect(
      screen.getByText(/Registered set: Flyover March \(captured 2026-03-02\)/),
    ).toBeInTheDocument();
  });

  it("an imagery outage is announced with Try again instead of 'No imagery registered'", async () => {
    const user = userEvent.setup();
    db.tables.project_imagery = [drone()];
    db.failRead.add("project_imagery");
    render(<SiteTab projectId="p1" />);
    await loaded();
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(/Imagery records could not be loaded/);
    expect(screen.queryByText(/No imagery registered/)).not.toBeInTheDocument();

    db.failRead.delete("project_imagery");
    await user.click(within(alert).getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Flyover March", { selector: "p *, p" })).toBeDefined();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("a renewed satellite licence unlocks the satellite basemap even when an expired one is listed first", async () => {
    const user = userEvent.setup();
    db.tables.project_imagery = [
      esri({ id: "s-old", name: "Esri 2024", license_expires_on: "2025-01-31" }),
      esri({ id: "s-new", name: "Esri 2027", license_expires_on: "2099-12-31" }),
    ];
    render(<SiteTab projectId="p1" />);
    await loaded();
    expect(await screen.findByText("Satellite licensed")).toBeInTheDocument();
    await user.click(
      within(screen.getByRole("group", { name: "Basemap" })).getByRole("button", {
        name: "Esri World Imagery (satellite)",
      }),
    );
    expect(screen.queryByText(/stays\s+on the street map/)).not.toBeInTheDocument();
    await waitFor(() => {
      const srcs = Array.from(document.querySelectorAll("img")).map((i) =>
        i.getAttribute("src"),
      );
      expect(srcs.some((s) => s?.includes("server.arcgisonline.com"))).toBe(true);
    });
    // The expired record still says why it cannot render.
    expect(screen.getByText(/expired on 2025-01-31/)).toBeInTheDocument();
  });

  it("removing an imagery record asks first; cancel keeps it, a refusal says so, confirm deletes it", async () => {
    const user = userEvent.setup();
    db.tables.project_imagery = [drone()];
    const confirm = vi.fn(() => false);
    vi.stubGlobal("confirm", confirm);
    render(<SiteTab projectId="p1" />);
    await loaded();
    const remove = await screen.findByRole("button", {
      name: "Remove imagery record Flyover March",
    });

    await user.click(remove);
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(db.writes.filter((w) => w.op === "delete")).toEqual([]);
    expect(db.tables.project_imagery).toHaveLength(1);

    confirm.mockReturnValue(true);
    db.failWrite.add("project_imagery");
    await user.click(remove);
    expect(await screen.findByRole("alert")).toHaveTextContent("delete refused");
    expect(db.tables.project_imagery).toHaveLength(1);

    db.failWrite.delete("project_imagery");
    await user.click(remove);
    await waitFor(() => expect(db.tables.project_imagery).toHaveLength(0));
    expect(
      await screen.findByText(/No imagery registered for this project yet/),
    ).toBeInTheDocument();
    expect(
      within(screen.getByRole("group", { name: "Basemap" })).queryByRole("button", {
        name: "Flyover March",
      }),
    ).not.toBeInTheDocument();
  });
});
