/**
 * Material Advisor — behaviour. The real climate pipeline runs
 * (environmental-data → climate-factors → coastal-exposure → advisor);
 * only the network (NASA POWER and Open-Meteo through `fetch`), the
 * address geocoder, the browser geolocation hook, the market and the map
 * canvas are stubbed.
 *
 * Kano (12.0022, 8.5920), POWER annual normals T2M 26.0, min 19.0,
 * max 33.6, RH 40, rain 2.2 mm/day, UV 1.9, frost 0, elevation 476 m:
 *   rain 2.2 × 365 = 803 mm/yr (< 1,200, not high rainfall)
 *   heat stress: max 33.6 ≥ 33 → yes
 *   coast: nearest reference point 776 km → inland
 *   corrosion score: RH 40 → 0, inland → 0, mean 26.0 ≥ 25 → 1 → moderate
 *   ground: 476 m > 40 → elevated ground
 * Phoenix (33.4484, −112.074) in a US market, T2M 23.9, min 16.0,
 * max 31.5, rain 0.55 mm/day, frost 0.6, elevation 331 m:
 *   23.9 × 9/5 + 32 = 75.0 °F; 16.0 → 60.8 °F; 31.5 → 88.7 °F
 *   0.55 × 365 = 200.75 → 201 mm → 201 / 25.4 = 7.9 in/yr
 *   331 m / 0.3048 = 1,086 ft; coast 263 km / 1.609344 = 163 mi
 *   frost 0.6 days (rare) shows "0.6 days/yr", not "1 days/yr"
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

const geoMock = vi.hoisted(() => ({
  current: {
    location: null as null | {
      latitude: number;
      longitude: number;
      label?: string;
      source: "gps" | "manual";
    },
    loading: false,
    error: null as string | null,
    permissionDenied: false,
    detect: vi.fn(),
    setManual: vi.fn(),
    clear: vi.fn(),
  },
}));
const placesMock = vi.hoisted(() => ({ searchPlaces: vi.fn() }));
const marketMock = vi.hoisted(() => ({ code: "NG" }));

vi.mock("@/lib/location", () => ({ useLocation: () => geoMock.current }));
vi.mock("@/lib/map/geocode", () => placesMock);
vi.mock("@/lib/international/market-context", async (orig) => {
  const actual =
    await orig<typeof import("@/lib/international/market-context")>();
  return {
    ...actual,
    useMarket: () => ({
      ...actual.useMarket(),
      marketCode: marketMock.code,
    }),
  };
});
vi.mock("@/components/map/GlobeMap", () => ({
  GlobeMap: ({ points }: { points: unknown[] }) => (
    <span data-testid="map-point-count">{points.length}</span>
  ),
}));

import MaterialAdvisor from "../MaterialAdvisor";
import { clearEnvironmentalCache } from "@/lib/climate/environmental-data";

// The page now carries an in-content AdSlot (ADS-6); ads are not under test here.
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));

type Normals = {
  T2M: number;
  T2M_MIN: number;
  T2M_MAX: number;
  RH2M: number;
  PRECTOTCORR: number;
  ALLSKY_SFC_UV_INDEX: number;
  FROST_DAYS: number;
  WS2M: number;
};

const KANO: Normals = {
  T2M: 26.0,
  T2M_MIN: 19.0,
  T2M_MAX: 33.6,
  RH2M: 40,
  PRECTOTCORR: 2.2,
  ALLSKY_SFC_UV_INDEX: 1.9,
  FROST_DAYS: 0,
  WS2M: 3.1,
};
const PHOENIX: Normals = {
  T2M: 23.9,
  T2M_MIN: 16.0,
  T2M_MAX: 31.5,
  RH2M: 30,
  PRECTOTCORR: 0.55,
  ALLSKY_SFC_UV_INDEX: 2.1,
  FROST_DAYS: 0.6,
  WS2M: 2.4,
};

function json(body: unknown, status = 200) {
  return Promise.resolve(
    new Response(JSON.stringify(body), {
      status,
      headers: { "Content-Type": "application/json" },
    }),
  );
}

function network(
  normals: Normals | "down",
  elevation: number,
): ReturnType<typeof vi.fn> {
  return vi.fn((url: string) => {
    if (url.startsWith("https://power.larc.nasa.gov")) {
      if (normals === "down") return json({ message: "busy" }, 503);
      const parameter = Object.fromEntries(
        Object.entries(normals).map(([k, v]) => [k, { ANN: v }]),
      );
      return json({
        header: { start: "2001", end: "2020" },
        properties: { parameter },
      });
    }
    if (url.startsWith("https://api.open-meteo.com"))
      return json({ elevation: [elevation] });
    return Promise.reject(new Error(`unexpected ${url}`));
  });
}

function renderPage() {
  return render(
    <MemoryRouter>
      <MaterialAdvisor />
    </MemoryRouter>,
  );
}

function tile(label: string): HTMLElement {
  const heading = screen.getByText(label, { selector: "p" });
  return heading.closest(".card-elevated") as HTMLElement;
}

function typeCoordinates(lat: string, lon: string) {
  fireEvent.change(screen.getByLabelText(/^latitude$/i), {
    target: { value: lat },
  });
  fireEvent.change(screen.getByLabelText(/^longitude$/i), {
    target: { value: lon },
  });
}

describe("Material Advisor (behaviour)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.unstubAllGlobals();
    clearEnvironmentalCache();
    sessionStorage.clear();
    marketMock.code = "NG";
    geoMock.current = {
      location: null,
      loading: false,
      error: null,
      permissionDenied: false,
      detect: vi.fn(),
      setManual: vi.fn(),
      clear: vi.fn(),
    };
    placesMock.searchPlaces.mockResolvedValue([]);
  });

  it("Kano by typed coordinates and Enter: hand-worked factors, only the coordinate is sent", async () => {
    const fetchMock = network(KANO, 476);
    vi.stubGlobal("fetch", fetchMock);
    renderPage();

    typeCoordinates("12.0022", "8.5920");
    fireEvent.keyDown(screen.getByLabelText(/^longitude$/i), { key: "Enter" });

    expect(await screen.findByText("26.0 °C")).toBeInTheDocument();
    expect(tile("Temperature")).toHaveTextContent(
      "Mean min 19.0 °C · mean max 33.6 °C",
    );
    expect(tile("Rainfall")).toHaveTextContent("803 mm/yr");
    expect(tile("Rainfall")).toHaveTextContent("Moderate rainfall");
    expect(tile("Humidity")).toHaveTextContent("40 %");
    expect(tile("UV (annual mean)")).toHaveTextContent("1.90");
    expect(tile("Frost")).toHaveTextContent("None indicated");
    expect(tile("Coastal exposure")).toHaveTextContent("inland");
    expect(tile("Coastal exposure")).toHaveTextContent("≈776 km");
    expect(tile("Corrosion (indicative)")).toHaveTextContent("moderate");
    expect(tile("Ground / drainage")).toHaveTextContent("476 m");
    expect(screen.getAllByText("Climate-matched").length).toBeGreaterThan(0);
    expect(screen.getByText(/Selected:/)).toHaveTextContent(
      "Custom point (12.0022, 8.5920) (12.0022, 8.5920)",
    );

    const urls = fetchMock.mock.calls.map((c) => String(c[0]));
    expect(urls).toHaveLength(2);
    for (const u of urls) {
      const q = new URL(u).searchParams;
      expect(q.get("latitude")).toBe("12.0022");
      expect(q.get("longitude")).toBe("8.592");
    }
  });

  it("a US visitor reads °F, inches, feet and miles (Phoenix), and a rare frost shows its decimal", async () => {
    marketMock.code = "US";
    vi.stubGlobal("fetch", network(PHOENIX, 331));
    renderPage();

    typeCoordinates("33.4484", "-112.074");
    fireEvent.click(screen.getByRole("button", { name: /set point/i }));

    expect(await screen.findByText("75.0 °F")).toBeInTheDocument();
    expect(tile("Temperature")).toHaveTextContent(
      "Mean min 60.8 °F · mean max 88.7 °F (23.9 °C mean)",
    );
    expect(tile("Rainfall")).toHaveTextContent("7.9 in/yr");
    expect(tile("Ground / drainage")).toHaveTextContent("1086 ft");
    expect(tile("Coastal exposure")).toHaveTextContent("≈163 mi");
    expect(tile("Frost")).toHaveTextContent("0.6 days/yr");
    expect(screen.queryByText(/mm\/yr/)).not.toBeInTheDocument();
  });

  it("an outage is not remembered: the next visit asks NASA POWER again and gets the data", async () => {
    const down = network("down", 476);
    vi.stubGlobal("fetch", down);
    const first = renderPage();
    typeCoordinates("12.0022", "8.5920");
    fireEvent.click(screen.getByRole("button", { name: /set point/i }));
    expect(
      await screen.findByText(/environmental data unavailable/i),
    ).toBeInTheDocument();
    expect(screen.queryByText("Climate-matched")).not.toBeInTheDocument();
    first.unmount();

    const up = network(KANO, 476);
    vi.stubGlobal("fetch", up);
    renderPage();
    typeCoordinates("12.0022", "8.5920");
    fireEvent.click(screen.getByRole("button", { name: /set point/i }));

    expect(await screen.findByText("26.0 °C")).toBeInTheDocument();
    expect(up).toHaveBeenCalled();
  });

  it("a GPS fix on the Greenwich meridian (longitude 0) is used", async () => {
    const fetchMock = network(KANO, 46);
    vi.stubGlobal("fetch", fetchMock);
    geoMock.current.location = {
      latitude: 51.4769,
      longitude: 0,
      label: "Greenwich, London",
      source: "gps",
    };
    renderPage();

    expect(await screen.findByText(/Selected:/)).toHaveTextContent(
      "Greenwich, London (51.4769, 0.0000)",
    );
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(new URL(String(fetchMock.mock.calls[0][0])).searchParams.get("longitude")).toBe("0");
    expect(await screen.findByText(/near coast/)).toBeInTheDocument();
  });

  it("names each wrong coordinate and sends nothing", () => {
    const fetchMock = network(KANO, 476);
    vi.stubGlobal("fetch", fetchMock);
    renderPage();

    typeCoordinates("6,455", "abc");
    fireEvent.click(screen.getByRole("button", { name: /set point/i }));
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent(
      "Latitude: use a point for decimals (6.455), not a comma.",
    );
    expect(alert).toHaveTextContent('Longitude: "abc" is not a number.');

    typeCoordinates("", "200");
    fireEvent.click(screen.getByRole("button", { name: /set point/i }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Latitude: enter a valid latitude (−90 to 90).",
    );
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Longitude: 200 is outside −180 to 180.",
    );
    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.getByText(/Selected:/)).toHaveTextContent("no location yet");
  });

  it("an address with no match, and a geocoder that fails, both say so", async () => {
    vi.stubGlobal("fetch", network(KANO, 476));
    renderPage();
    const box = screen.getByLabelText(/search address or place/i);

    fireEvent.change(box, { target: { value: "Qwxzv" } });
    expect(
      await screen.findByText(/No places match “Qwxzv”/, {}, { timeout: 2000 }),
    ).toBeInTheDocument();

    placesMock.searchPlaces.mockRejectedValueOnce(new Error("offline"));
    fireEvent.change(box, { target: { value: "Kano" } });
    expect(
      await screen.findByText(/Address search is not available right now/, {}, { timeout: 2000 }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/No places match/)).not.toBeInTheDocument();

    placesMock.searchPlaces.mockResolvedValueOnce([
      { id: "k", name: "Kano", label: "Kano, Nigeria", lat: 12.0022, lon: 8.592 },
    ]);
    fireEvent.change(box, { target: { value: "Kano city" } });
    const option = await screen.findByRole("button", { name: /Kano, Nigeria/ }, { timeout: 2000 });
    fireEvent.click(option);
    expect(await screen.findByText("26.0 °C")).toBeInTheDocument();
    expect(screen.queryByText(/Address search is not available/)).not.toBeInTheDocument();
    within(tile("Rainfall")).getByText("803 mm/yr");
  });
});
