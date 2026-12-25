/**
 * IoT & Telematics (contractor workspace) — visitor flows. The page and the
 * real signal-mapping / safety-alert engines run; only the device client
 * (Supabase reads and writes), sign-in, SEO and the visitor's market stand in.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import IotTelemetry from "../contractor/IotTelemetry";

vi.mock("@/lib/seo", () => ({
  useFaqJsonLd: vi.fn(),
  useSeo: vi.fn(),
  useBreadcrumbJsonLd: () => undefined,
}));
vi.mock("@/lib/auth", () => {
  const user = { id: "u1" };
  return { useAuth: () => ({ user }) };
});
const marketState = { code: "NG" };
vi.mock("@/lib/international/market-context", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/lib/international/market-context")>();
  return {
    ...actual,
    useMarket: () => ({ ...actual.useMarket(), marketCode: marketState.code }),
  };
});

const device = (
  id: string,
  name: string,
  over: Record<string, unknown> = {},
) => ({
  id,
  owner: "u1",
  name,
  device_type: "vibration_monitor",
  provider: null,
  market_code: "NG",
  status: "active",
  api_key_hash: "a".repeat(64),
  consent_granted_at: "2026-10-10T00:00:00Z",
  consent_scope: "ground vibration",
  retention_days: 90,
  last_seen_at: null,
  created_date: "2026-10-10T00:00:00Z",
  updated_date: "2026-10-10T00:00:00Z",
  ...over,
});
const reading = (id: number, deviceId: string, value: number) => ({
  id,
  device_id: deviceId,
  recorded_at: "2026-10-15T10:00:00Z",
  received_at: "2026-10-15T10:01:00Z",
  metric: "vibration_mm_s",
  value,
  unit: "mm_s",
  quality_flag: "valid",
  notes: null,
});
const approvedLimit = {
  id: "t1",
  metric: "vibration_mm_s",
  device_type: "vibration_monitor",
  market_code: "NG",
  threshold_value: 5,
  threshold_unit: "mm_s",
  direction: "above",
  basis: "Reviewed DIN 4150-3 limit",
  source_url: null,
  review_status: "approved",
  reviewer_name: "Eng. Reviewer",
  reviewer_credentials: "PE",
  review_notes: null,
  reviewed_at: "2026-10-14T00:00:00Z",
  created_at: "2026-10-13T00:00:00Z",
  updated_at: "2026-10-14T00:00:00Z",
};

const client = vi.hoisted(() => ({
  listDevices: vi.fn(),
  listDeviceTelemetry: vi.fn(),
  registerDevice: vi.fn(),
  recordConsent: vi.fn(),
  setDeviceStatus: vi.fn(),
  deleteDevice: vi.fn(),
  listIotSafetyThresholds: vi.fn(),
}));
vi.mock("@/lib/iot/device-client", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/lib/iot/device-client")>();
  return { ...actual, ...client };
});

function renderPage() {
  render(
    <MemoryRouter>
      <IotTelemetry />
    </MemoryRouter>,
  );
}
const field = (name: RegExp) => screen.getByLabelText(name) as HTMLInputElement;

beforeEach(() => {
  vi.clearAllMocks();
  marketState.code = "NG";
  client.listDevices.mockResolvedValue([
    device("d1", "North wall monitor"),
    device("d2", "Pile rig monitor"),
  ]);
  client.listDeviceTelemetry.mockImplementation(async (id: string) =>
    id === "d1" ? [reading(1, "d1", 3.1)] : [reading(2, "d2", 8.2)],
  );
  client.listIotSafetyThresholds.mockResolvedValue([approvedLimit]);
  client.registerDevice.mockResolvedValue({
    device: device("d9", "Slab sensor", {
      consent_granted_at: null,
      consent_scope: null,
    }),
    api_key: "flx_live_onlyonce",
  });
  client.recordConsent.mockResolvedValue(undefined);
  client.setDeviceStatus.mockResolvedValue(undefined);
  client.deleteDevice.mockResolvedValue(undefined);
});

function fillForm() {
  fireEvent.change(field(/Device name/), { target: { value: "Slab sensor" } });
  fireEvent.change(field(/Consent scope/), {
    target: { value: "slab temperature" },
  });
}

describe("IoT & Telematics", () => {
  it("opens the market on the visitor's market and keeps the one the owner picks", async () => {
    marketState.code = "GB";
    renderPage();
    await screen.findByText("North wall monitor");
    const market = screen.getByLabelText(/^Market/) as HTMLSelectElement;
    expect(market.value).toBe("GB");
    fillForm();
    fireEvent.click(screen.getByRole("button", { name: "Register device" }));
    await waitFor(() => expect(client.registerDevice).toHaveBeenCalledTimes(1));
    expect(client.registerDevice.mock.calls[0][0]).toMatchObject({
      market_code: "GB",
    });
    fireEvent.change(market, { target: { value: "KE" } });
    expect(market.value).toBe("KE");
  });

  it("still shows the one-time key when consent fails, and lets the owner record it later", async () => {
    client.recordConsent.mockRejectedValueOnce(new Error("network down"));
    client.listDevices
      .mockResolvedValueOnce([device("d1", "North wall monitor")])
      .mockResolvedValue([
        device("d9", "Slab sensor", {
          consent_granted_at: null,
          consent_scope: null,
        }),
      ]);
    renderPage();
    await screen.findByText("North wall monitor");
    fillForm();
    fireEvent.click(screen.getByRole("button", { name: "Register device" }));
    expect(await screen.findByText("flx_live_onlyonce")).toBeTruthy();
    expect(
      screen.getByText(
        /Slab sensor was registered, but consent was not recorded/,
      ),
    ).toBeTruthy();
    fireEvent.click(
      await screen.findByRole("button", {
        name: "Record consent for Slab sensor",
      }),
    );
    fireEvent.change(screen.getByLabelText("What Slab sensor collects"), {
      target: { value: "  slab temperature  " },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save consent" }));
    await waitFor(() =>
      expect(client.recordConsent).toHaveBeenLastCalledWith(
        "d9",
        "slab temperature",
      ),
    );
  });

  it("registers one device on a double tap", async () => {
    let finish: (v: unknown) => void = () => {};
    client.registerDevice.mockReturnValueOnce(new Promise((r) => (finish = r)));
    renderPage();
    await screen.findByText("North wall monitor");
    fillForm();
    const form = screen
      .getByRole("button", { name: "Register device" })
      .closest("form")!;
    fireEvent.submit(form);
    fireEvent.submit(form);
    await act(async () =>
      finish({
        device: device("d9", "Slab sensor"),
        api_key: "flx_live_onlyonce",
      }),
    );
    expect(client.registerDevice).toHaveBeenCalledTimes(1);
  });

  it("says the device list could not load instead of 'no devices', and retries", async () => {
    client.listDevices.mockRejectedValueOnce(new Error("Device read failed"));
    renderPage();
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toMatch(/could not load your devices/);
    expect(screen.queryByText(/No devices registered yet/)).toBeNull();
    fireEvent.click(within(alert).getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("North wall monitor")).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("never shows one device's readings under another, and ignores a late answer", async () => {
    renderPage();
    await screen.findByText("North wall monitor");
    const views = () =>
      screen.getAllByRole("button", { name: "View telemetry" });
    fireEvent.click(views()[0]);
    expect(await screen.findByText("3.1 mm_s")).toBeTruthy();

    client.listDeviceTelemetry.mockRejectedValueOnce(
      new Error("Telemetry read failed"),
    );
    fireEvent.click(views()[1]);
    expect((await screen.findByRole("alert")).textContent).toMatch(
      /could not load the readings/,
    );
    expect(screen.queryByText("3.1 mm_s")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("8.2 mm_s")).toBeTruthy();

    let lateA: (v: unknown) => void = () => {};
    client.listDeviceTelemetry.mockReturnValueOnce(
      new Promise((r) => (lateA = r)),
    );
    fireEvent.click(views()[0]);
    fireEvent.click(views()[1]);
    expect(await screen.findByText("8.2 mm_s")).toBeTruthy();
    await act(async () => lateA([reading(1, "d1", 3.1)]));
    expect(screen.queryByText("3.1 mm_s")).toBeNull();
  });

  it("warns that readings were not checked when the safety limits fail to load", async () => {
    client.listIotSafetyThresholds.mockRejectedValueOnce(new Error("offline"));
    renderPage();
    await screen.findByText("Pile rig monitor");
    fireEvent.click(
      screen.getAllByRole("button", { name: "View telemetry" })[1],
    );
    await screen.findByText("8.2 mm_s");
    const alert = screen.getByRole("alert");
    expect(alert.textContent).toMatch(/have not been checked for breaches/);
    fireEvent.click(within(alert).getByRole("button", { name: "Try again" }));
    // 8.2 mm/s breaches the reviewed 5 mm/s maximum once the limits load.
    expect(
      await screen.findByText(/breaches the reviewed maximum 5 mm_s/),
    ).toBeTruthy();
  });

  it("asks before deleting, and announces a refused pause", async () => {
    const confirm = vi.fn(() => false);
    vi.stubGlobal("confirm", confirm);
    renderPage();
    await screen.findByText("North wall monitor");
    fireEvent.click(
      screen.getByRole("button", { name: "Delete North wall monitor" }),
    );
    expect((confirm.mock.calls[0] as unknown[])[0]).toMatch(
      /Delete North wall monitor\?/,
    );
    expect(client.deleteDevice).not.toHaveBeenCalled();

    client.setDeviceStatus.mockRejectedValueOnce(
      new Error("permission denied"),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Pause North wall monitor" }),
    );
    expect((await screen.findByRole("alert")).textContent).toMatch(
      /Could not pause North wall monitor: permission denied/,
    );
    vi.unstubAllGlobals();
  });

  it("says whether the key was copied", async () => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: vi.fn().mockRejectedValue(new Error("denied")) },
    });
    renderPage();
    await screen.findByText("North wall monitor");
    fillForm();
    fireEvent.click(screen.getByRole("button", { name: "Register device" }));
    fireEvent.click(
      await screen.findByRole("button", { name: "Copy device API key" }),
    );
    expect(await screen.findByText(/Could not copy/)).toBeTruthy();
  });
});
