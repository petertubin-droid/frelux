/**
 * Admin plan ingestion, end to end in the browser layer:
 * upload a drawing -> the ai-plan-extraction function answers -> the admin
 * fixes what the drawing did not give -> publish -> the drawing is stored, the
 * row is published, and the plan appears in a calculator's plan picker.
 *
 * The network edges are faked: the Edge Function returns a recorded model
 * response, and the database is an in-memory table applying the migration's
 * read policy. Everything between them is the real code.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

import { createFakeDb, type FakeDb } from "@/lib/plans/__tests__/fake-plan-presets-db";
import { MODEL_RESPONSE } from "@/lib/plans/__tests__/plan-preset-fixtures";

const state = vi.hoisted(() => ({
  db: null as null | { client: unknown },
  invoke: null as null | ((name: string, options: { body: Record<string, unknown> }) => Promise<unknown>),
}));
vi.mock("@/lib/supabase-lazy", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/supabase-lazy")>()),
  isSupabaseConfigured: true,
  getSupabase: async () => state.db!.client,
}));
vi.mock("@/lib/supabase", () => ({
  supabase: {
    functions: {
      invoke: (name: string, options: { body: Record<string, unknown> }) => state.invoke!(name, options),
    },
  },
}));
vi.mock("@/lib/errorMonitor", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/errorMonitor")>()),
  captureAiError: () => {},
}));

import AdminPlanPresetEditor from "./AdminPlanPresetEditor";
import AdminPlanPresets from "./AdminPlanPresets";
import { BuildingTemplateSelector } from "@/components/measurement/BuildingTemplateSelector";
import { BuildingSizeProvider } from "@/lib/measurement/building-size-context";
import { registerPublishedPresets } from "@/lib/plans/published-presets";

let db: FakeDb;
let calls: Array<{ name: string; body: Record<string, unknown> }>;

beforeEach(() => {
  db = createFakeDb();
  state.db = db;
  calls = [];
  state.invoke = async (name, options) => {
    calls.push({ name, body: options.body });
    return { data: MODEL_RESPONSE, error: null };
  };
  registerPublishedPresets([]);
});

function renderAdmin(path = "/admin/presets/new") {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/admin/presets" element={<AdminPlanPresets />} />
        <Route path="/admin/presets/new" element={<AdminPlanPresetEditor />} />
        <Route path="/admin/presets/:id" element={<AdminPlanPresetEditor />} />
      </Routes>
    </MemoryRouter>,
  );
}

async function uploadAndExtract() {
  const drawing = new File([new Uint8Array([137, 80, 78, 71, 1, 2, 3])], "two-bed.png", { type: "image/png" });
  fireEvent.change(screen.getByLabelText("Floor plan drawing"), { target: { files: [drawing] } });
  fireEvent.change(screen.getByLabelText("Plan name"), { target: { value: "Ante-room bungalow" } });
  fireEvent.change(screen.getByLabelText("Building type"), { target: { value: "2br-bungalow" } });
  fireEvent.change(screen.getByLabelText("Variant letter"), { target: { value: "c" } });
  fireEvent.click(screen.getByRole("button", { name: /Extract rooms with AI/i }));
  await screen.findByText(/Read 4 rooms and 3 opening types/);
}

describe("admin plan ingestion", () => {
  it("uploads, extracts, verifies, publishes, and the plan reaches the calculators", async () => {
    renderAdmin();
    await uploadAndExtract();

    // The drawing went to the existing extraction function as a data URL.
    expect(calls).toHaveLength(1);
    expect(calls[0].name).toBe("ai-plan-extraction");
    expect(calls[0].body.documentKind).toBe("floor_plan");
    expect(String(calls[0].body.documentDataUrl)).toMatch(/^data:image\/png;base64,/);

    // The rooms are in the editable table with the drawing's sizes in metres.
    expect((screen.getByLabelText("Room 2 length") as HTMLInputElement).value).toBe("4.8");
    expect((screen.getByLabelText("Default ceiling height (m)") as HTMLInputElement).value).toBe("2.9");

    // The toilet had no width on the drawing: publishing is blocked until typed.
    const checks = screen.getByRole("list", { name: "Checks before publishing" });
    expect(within(checks).getByText(/TOILET: length and width are required/)).toBeTruthy();
    const publish = screen.getByRole("button", { name: /^Publish$/ });
    expect((publish as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByLabelText("Room 4 width") as HTMLInputElement).value).toBe("");

    fireEvent.change(screen.getByLabelText("Room 4 width"), { target: { value: "1.5" } });
    await waitFor(() => expect((publish as HTMLButtonElement).disabled).toBe(false));

    // Totals and live price come from the verified schedule.
    expect(screen.getByTestId("preset-floor-area").textContent).toBe("40.14 m²");
    expect(screen.getByTestId("preset-price").textContent).toMatch(/₦\s?[\d,]+/);

    fireEvent.click(publish);
    await screen.findByText(/is published and live on the site/);

    // Stored: the drawing in the bucket, the row published with derived totals.
    expect(db.uploads).toHaveLength(1);
    expect(db.uploads[0].bucket).toBe("plan-presets");
    expect(db.rows).toHaveLength(1);
    const row = db.rows[0];
    expect(row).toMatchObject({ status: "published", type_key: "2br-bungalow", variant_label: "C", ceiling_height_m: 2.9 });
    expect(Number(row.floor_area_m2)).toBeCloseTo(40.14, 2);
    expect(String(row.source_image_url)).toMatch(/^https:\/\/storage\.example\/plan-presets\/drawings\//);
    expect(row.extraction).toBeTruthy();
    expect((await screen.findByRole("table", { name: "Plan presets" })).textContent).toMatch(/Ante-room bungalow/);

    // A visitor (non-admin) loads the published row and finds it in a calculator.
    db.admin = false;
    render(
      <BuildingSizeProvider>
        <BuildingTemplateSelector marketCode="NG" onSelectPreset={() => {}} />
      </BuildingSizeProvider>,
    );
    fireEvent.change(screen.getByLabelText(/Website Building Template/i), { target: { value: "wa-2br-bungalow" } });
    expect(await screen.findByRole("button", { name: /Economy C · 40 m²/ })).toBeTruthy();
  });

  it("saves a draft that stays off the site", async () => {
    renderAdmin();
    await uploadAndExtract();
    fireEvent.click(screen.getByRole("button", { name: /Save draft/i }));
    await waitFor(() => expect(db.rows).toHaveLength(1));
    expect(db.rows[0].status).toBe("draft");

    db.admin = false;
    render(
      <BuildingSizeProvider>
        <BuildingTemplateSelector marketCode="NG" onSelectPreset={() => {}} />
      </BuildingSizeProvider>,
    );
    fireEvent.change(screen.getByLabelText(/Website Building Template/i), { target: { value: "wa-2br-bungalow" } });
    await screen.findAllByRole("button", { name: /Economy A/ });
    expect(screen.queryByRole("button", { name: /Economy C/ })).toBeNull();
  });

  it("falls back to manual entry when the extraction fails, without inventing rooms", async () => {
    state.invoke = async () => ({ data: null, error: new Error("upstream 502") });
    renderAdmin();
    const drawing = new File([new Uint8Array([1, 2, 3])], "p.pdf", { type: "application/pdf" });
    fireEvent.change(screen.getByLabelText("Floor plan drawing"), { target: { files: [drawing] } });
    fireEvent.click(screen.getByRole("button", { name: /Extract rooms with AI/i }));
    expect((await screen.findByRole("alert")).textContent).toMatch(/temporarily unavailable/);
    expect(screen.queryByLabelText("Room 1 name")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Add room by hand/i }));
    expect(screen.getByLabelText("Room 1 name")).toBeTruthy();
  });

  it("refuses an unsupported file before any upload or model call", () => {
    renderAdmin();
    const gif = new File([new Uint8Array([1])], "p.gif", { type: "image/gif" });
    fireEvent.change(screen.getByLabelText("Floor plan drawing"), { target: { files: [gif] } });
    expect(screen.getByRole("alert").textContent).toMatch(/PNG, JPEG, WebP, SVG or PDF/);
    expect(calls).toHaveLength(0);
    expect(db.uploads).toHaveLength(0);
  });

  it("reopens a saved preset for editing", async () => {
    renderAdmin();
    await uploadAndExtract();
    fireEvent.change(screen.getByLabelText("Room 4 width"), { target: { value: "1.5" } });
    fireEvent.click(screen.getByRole("button", { name: /Save draft/i }));
    await waitFor(() => expect(db.rows).toHaveLength(1));
    const id = String(db.rows[0].id);
    renderAdmin(`/admin/presets/${id}`);
    await waitFor(() => expect(screen.getAllByDisplayValue("Ante-room bungalow").length).toBeGreaterThan(1));
  });

  it("blocks a bedroom side typed as 36 m until the admin fixes or confirms it", async () => {
    renderAdmin();
    await uploadAndExtract();
    fireEvent.change(screen.getByLabelText("Room 4 width"), { target: { value: "1.5" } });
    fireEvent.change(screen.getByLabelText("Room 1 name"), { target: { value: "Bedroom 1" } });
    fireEvent.change(screen.getByLabelText("Room 1 type"), { target: { value: "bedroom" } });
    const publish = screen.getByRole("button", { name: /^Publish$/ }) as HTMLButtonElement;
    await waitFor(() => expect(publish.disabled).toBe(false));
    expect(screen.queryByText(/Long sides to confirm/)).toBeNull();

    fireEvent.change(screen.getByLabelText("Room 1 length"), { target: { value: "36" } });
    const checks = screen.getByRole("list", { name: "Checks before publishing" });
    expect(within(checks).getByText(/Bedroom 1: 36 m is far too long.*Did you mean 3.6 m/)).toBeTruthy();
    await waitFor(() => expect(publish.disabled).toBe(true));

    // Confirming the size lets it publish and is saved with the room.
    const tick = screen.getByRole("checkbox", { name: /Room 1 \(Bedroom 1\): 36 m is correct/ }) as HTMLInputElement;
    expect(tick.checked).toBe(false);
    fireEvent.click(tick);
    await waitFor(() => expect(publish.disabled).toBe(false));
    expect(within(checks).getByText(/Bedroom 1: 36 m confirmed as correct/)).toBeTruthy();

    // Editing the size clears the confirmation.
    fireEvent.change(screen.getByLabelText("Room 1 length"), { target: { value: "37" } });
    await waitFor(() => expect(publish.disabled).toBe(true));
    const retick = screen.getByRole("checkbox", { name: /37 m is correct/ }) as HTMLInputElement;
    expect(retick.checked).toBe(false);
    fireEvent.click(retick);
    await waitFor(() => expect(publish.disabled).toBe(false));

    fireEvent.click(publish);
    await screen.findByText(/is published and live on the site/);
    const rooms = db.rows[0].rooms as Array<{ name: string; longSpanConfirmedM?: number | null }>;
    expect(rooms.find((room) => room.name === "Bedroom 1")?.longSpanConfirmedM).toBe(37);
  });

  it("fixing the typo removes the confirm box and publishes with no long-side check", async () => {
    renderAdmin();
    await uploadAndExtract();
    fireEvent.change(screen.getByLabelText("Room 4 width"), { target: { value: "1.5" } });
    fireEvent.change(screen.getByLabelText("Room 1 name"), { target: { value: "Bedroom 1" } });
    fireEvent.change(screen.getByLabelText("Room 1 type"), { target: { value: "bedroom" } });
    fireEvent.change(screen.getByLabelText("Room 1 length"), { target: { value: "36" } });
    expect(await screen.findByText(/Long sides to confirm/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Room 1 length"), { target: { value: "3.6" } });
    await waitFor(() => expect(screen.queryByText(/Long sides to confirm/)).toBeNull());
    const publish = screen.getByRole("button", { name: /^Publish$/ }) as HTMLButtonElement;
    await waitFor(() => expect(publish.disabled).toBe(false));
    expect(screen.queryByText(/far too long/)).toBeNull();
  });
});
