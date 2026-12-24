/**
 * Behavioural tests for the 4-View Envelope & Plan Generator.
 *
 * Real `measureFace` and `buildEnvelope`; the photo is a 1200 × 800 px image
 * (aspect 1.5), served by a stub `Image` because jsdom does not decode files.
 * The default handles cover 76% of the width and 65% of the height of each
 * photo: 912 × 520 px of wall.
 *
 *   Eave height stated as 2,600 mm: 2,600 / 520 = 5 mm per px.
 *   Wall width 912 × 5 = 4,560 mm on every elevation (old code: 3,040 mm,
 *   because it measured a fraction across and a fraction down on one ruler).
 *   Footprint 4.56 × 4.56 = 20.7936 → 20.794 m² ("20.79"), perimeter 18.24 m,
 *   gross wall 4 × 4.56 × 2.6 = 47.424 m².
 *   Front window 0.16 × 0.16 → 192 × 128 px → 960 × 640 mm = 0.6144 m²;
 *   front door 0.12 × 0.30 → 144 × 240 px → 720 × 1,200 mm = 0.864 m².
 *   Openings 1.4784 m² ("1.48"), net 47.424 − 1.4784 = 45.9456 ("45.95").
 *   Ridge 0.12 above the eave on Left and Right: 0.12 × 800 = 96 px = 480 mm.
 *   Pitch atan(480 / 2,280) = 11.89°, roof 20.794 / cos = 21.2498 ("21.25").
 *   Back stated at 2,700 mm instead: 912 × 2,700 / 520 = 4,735.4 mm,
 *   reconciled (4,560 + 4,735.4) / 2 = 4,647.7 mm, 175.4 / 4,647.7 = 3.774%.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import FourViewEnvelope from "@/pages/FourViewEnvelope";

// The page now carries an in-content AdSlot (ADS-6); ads are not under test here.
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));

vi.mock("@/lib/seo", () => ({
  useSeo: vi.fn(),
  useBreadcrumbJsonLd: vi.fn(),
  SITE_URL: "https://freluxtools.com",
}));
vi.mock("@/components/ShareEstimateButton", () => ({
  ShareEstimateButton: () => null,
}));
vi.mock("@/components/calculators/SaveToProjectButton", () => ({
  default: () => null,
}));
vi.mock("@/components/geometry/EnvelopeViewer3D", () => ({
  default: () => null,
}));

/** Photo size the stub reports; "broken" fires onerror instead. */
let photo: { width: number; height: number } | "broken" = {
  width: 1200,
  height: 800,
};

class StubImage {
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  naturalWidth = 0;
  naturalHeight = 0;
  width = 0;
  height = 0;
  set src(_value: string) {
    const size = photo;
    setTimeout(() => {
      if (size === "broken") {
        this.onerror?.();
        return;
      }
      this.naturalWidth = this.width = size.width;
      this.naturalHeight = this.height = size.height;
      this.onload?.();
    }, 0);
  }
}

beforeEach(() => {
  photo = { width: 1200, height: 800 };
  vi.stubGlobal("Image", StubImage);
});
afterEach(() => {
  vi.unstubAllGlobals();
});

function renderPage() {
  render(
    <MemoryRouter>
      <FourViewEnvelope />
    </MemoryRouter>,
  );
}

function tab(label: string) {
  return screen.getByRole("button", { name: new RegExp(`^${label}$`) });
}

async function measure(
  label: "Front" | "Back" | "Left" | "Right",
  options: {
    lengthMm: string;
    mode?: "width" | "height";
    ridge?: boolean;
    window?: boolean;
    door?: boolean;
  },
) {
  fireEvent.click(tab(label));
  const input = screen.getByLabelText(`${label} photograph`);
  const file = new File(["photo"], `${label.toLowerCase()}.jpg`, {
    type: "image/jpeg",
  });
  await act(async () => {
    fireEvent.change(input, { target: { files: [file] } });
  });
  fireEvent.change(screen.getByLabelText("Which known length"), {
    target: { value: options.mode ?? "height" },
  });
  fireEvent.change(screen.getByLabelText("Known length in millimetres"), {
    target: { value: options.lengthMm },
  });
  if (options.window)
    fireEvent.click(screen.getByRole("button", { name: /^Window$/ }));
  if (options.door)
    fireEvent.click(screen.getByRole("button", { name: /^Door$/ }));
  if (options.ridge)
    fireEvent.click(screen.getByRole("button", { name: /^Ridge$/ }));
  await screen.findByRole("img", { name: `Rectified ${label} elevation` });
}

function quantity(label: string): string {
  const term = screen.getByText(label, { selector: "dt" });
  return term.nextElementSibling?.textContent ?? "";
}

async function measureHouse(backMm = "2600") {
  await measure("Front", { lengthMm: "2600", window: true, door: true });
  await measure("Back", { lengthMm: backMm });
  await measure("Left", { lengthMm: "2600", ridge: true });
  await measure("Right", { lengthMm: "2600", ridge: true });
  await screen.findByRole("heading", { name: "Quantities" });
}

describe("FourViewEnvelope behaviour", () => {
  it("measures a 3:2 photo in true proportion: 2,600 mm eave gives a 4,560 mm wall, not 3,040", async () => {
    renderPage();
    await measure("Front", { lengthMm: "2600" });
    expect(screen.getByText(/4560 × 2600 mm · 0 openings/)).toBeTruthy();
    expect(screen.getByText(/Ready so far: 1 of 4/)).toBeTruthy();
  });

  it("closes the shell from four elevations with the hand-worked quantities", async () => {
    renderPage();
    await measureHouse();
    expect(quantity("Footprint")).toBe("20.79 m²");
    expect(quantity("Perimeter")).toBe("18.24 m");
    expect(quantity("Gross wall area")).toBe("47.42 m²");
    expect(quantity("Openings")).toBe("1.48 m²");
    expect(quantity("Net wall area")).toBe("45.95 m²");
    expect(quantity("Roof pitch")).toBe("11.89°");
    expect(quantity("True roof area")).toBe("21.25 m²");
    const audit = screen
      .getByRole("heading", { name: "Audit trail" })
      .closest("section")!;
    expect(
      within(audit).getByText(
        /Rise 480 mm over a half-depth run of 2280 mm gives a pitch of 11.89°/,
      ),
    ).toBeTruthy();
  });

  it("flags front and back 3.774% apart against 2%, and clears it at a 5% tolerance; a blank tolerance is named", async () => {
    renderPage();
    await measureHouse("2700");
    expect(screen.getByText("4.648 m")).toBeTruthy();
    expect(screen.getByText("3.774% apart")).toBeTruthy();
    expect(
      screen.getByText(/differ by 3.774%, beyond the 2% photo tolerance/),
    ).toBeTruthy();

    const tolerance = screen.getByLabelText("Photo tolerance percent");
    fireEvent.change(tolerance, { target: { value: "5" } });
    expect(screen.queryByText(/beyond the 5% photo tolerance/)).toBeNull();
    expect(screen.queryByText(/beyond the 2% photo tolerance/)).toBeNull();

    fireEvent.change(tolerance, { target: { value: "" } });
    expect(
      screen.getByText(/The checks below use the 2 % default until you do/),
    ).toBeTruthy();
    expect(tolerance.getAttribute("aria-invalid")).toBe("true");
    expect(
      screen.getByText(/differ by 3.774%, beyond the 2% photo tolerance/),
    ).toBeTruthy();
  });

  it("removes an opening by its name and a ridge with its own button", async () => {
    renderPage();
    await measureHouse();
    fireEvent.click(tab("Front"));
    fireEvent.click(
      screen.getByRole("button", {
        name: "Remove door 2 from the Front elevation",
      }),
    );
    // 47.424 − 0.6144 = 46.8096
    expect(quantity("Openings")).toBe("0.61 m²");
    expect(quantity("Net wall area")).toBe("46.81 m²");

    fireEvent.click(tab("Left"));
    fireEvent.click(screen.getByRole("button", { name: "Remove ridge" }));
    fireEvent.click(tab("Right"));
    fireEvent.click(screen.getByRole("button", { name: "Remove ridge" }));
    expect(quantity("Roof pitch")).toBe("0°");
    expect(quantity("True roof area")).toBe("20.79 m²");
    expect(
      screen.getByText(/No roof rise was measured on the left or right/),
    ).toBeTruthy();
  });

  it("says a front ridge is not used for the pitch", async () => {
    renderPage();
    await measure("Front", { lengthMm: "2600", ridge: true });
    expect(
      screen.getByText(
        /A ridge marked on the Front elevation is drawn but not used/,
      ),
    ).toBeTruthy();
  });

  it("names a length that is not a number and keeps the elevation unmeasured", async () => {
    renderPage();
    await measure("Front", { lengthMm: "2600" });
    fireEvent.change(screen.getByLabelText("Known length in millimetres"), {
      target: { value: "2.6m" },
    });
    expect(screen.getByText(/"2.6m" is not a length/)).toBeTruthy();
    expect(screen.getByText(/Ready so far: 0 of 4/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Known length in millimetres"), {
      target: { value: "2,600" },
    });
    expect(screen.getByText(/Ready so far: 1 of 4/)).toBeTruthy();
  });

  it("refuses a file that is not a photograph and says so", async () => {
    photo = "broken";
    renderPage();
    const input = screen.getByLabelText("Front photograph");
    await act(async () => {
      fireEvent.change(input, {
        target: {
          files: [new File(["x"], "plan.pdf", { type: "image/jpeg" })],
        },
      });
    });
    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toMatch(
        /plan.pdf could not be read as a photograph/,
      ),
    );
    fireEvent.change(screen.getByLabelText("Known length in millimetres"), {
      target: { value: "2600" },
    });
    expect(screen.getByText(/No photograph loaded/)).toBeTruthy();
    expect(screen.getByText(/Ready so far: 0 of 4/)).toBeTruthy();
  });
});
