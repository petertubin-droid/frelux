import { describe, it, expect, vi, beforeEach } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

vi.mock("@/lib/branding", () => ({ useBranding: () => ({ branding: null }) }));
vi.mock("@/lib/theme", () => ({ useTheme: () => ({ theme: "light" }) }));

let row: { data: unknown; error: { message: string } | null };
let saveResult: { error: { message: string } | null };
const updateMock = vi.fn();
const eqMock = vi.fn();

vi.mock("@/lib/supabase", () => ({
  supabase: {
    from: vi.fn(() => ({
      select: vi.fn(() => ({
        limit: vi.fn(() => ({
          maybeSingle: vi.fn(() => Promise.resolve(row)),
        })),
      })),
      update: (payload: unknown) => {
        updateMock(payload);
        return {
          eq: (...a: unknown[]) => {
            eqMock(...a);
            return Promise.resolve(saveResult);
          },
        };
      },
    })),
  },
}));

import AdminSeasonalDecor from "./AdminSeasonalDecor";
import {
  resetSeasonalStore,
  useSeasonalState,
} from "@/lib/seasonal/seasonal-store";

function StoreProbe() {
  const { config } = useSeasonalState();
  return (
    <output data-testid="store">
      {config.enabled ? config.accessory : "off"}
    </output>
  );
}

function renderPage() {
  return render(
    <MemoryRouter>
      <AdminSeasonalDecor />
      <StoreProbe />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  updateMock.mockClear();
  eqMock.mockClear();
  row = { data: { id: "row-1", seasonal_decor: null }, error: null };
  saveResult = { error: null };
  act(() => resetSeasonalStore());
});

const select = (label: RegExp) =>
  screen.getByLabelText(label) as HTMLSelectElement;

describe("Admin > Seasonal Decorations", () => {
  it("loads with decorations off and the Christmas defaults", async () => {
    renderPage();
    expect(
      await screen.findByText(/Off\. The site shows the normal FRELUX brand/),
    ).toBeInTheDocument();
    expect(select(/^Theme/).value).toBe("christmas");
    expect(select(/Logo accessory/).value).toBe("santa-hat");
    expect(select(/^Effect/).value).toBe("snow");
    expect(
      screen.getByRole("switch", { name: "Seasonal decorations enabled" }),
    ).toHaveAttribute("aria-checked", "false");
  });

  it("switches Christmas on with snow, saves a clean payload and updates the live site", async () => {
    renderPage();
    await screen.findByText(/Off\./);
    fireEvent.click(
      screen.getByRole("switch", { name: "Seasonal decorations enabled" }),
    );
    fireEvent.change(select(/When to show/), { target: { value: "always" } });
    fireEvent.change(screen.getByLabelText(/Greeting under the name/), {
      target: { value: "  Merry <i>Xmas</i> " },
    });
    fireEvent.change(select(/^Amount/), { target: { value: "medium" } });
    expect(screen.getByText("Showing to visitors now.")).toBeInTheDocument();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /Save changes/ }));
    });
    expect(eqMock).toHaveBeenCalledWith("id", "row-1");
    const payload = updateMock.mock.calls[0][0].seasonal_decor;
    expect(payload).toMatchObject({
      enabled: true,
      theme: "christmas",
      accessory: "santa-hat",
      particles: "snow",
      density: "medium",
      scope: "header",
      greeting: "Merry iXmas/i",
      schedule: { mode: "always" },
    });
    expect(
      await screen.findByText(/Seasonal\s+decorations saved/),
    ).toBeInTheDocument();
    expect(screen.getByTestId("store")).toHaveTextContent("santa-hat");
  });

  it("choosing a theme fills a matching look but keeps the on/off switch", async () => {
    row = {
      data: { id: "row-1", seasonal_decor: { enabled: true } },
      error: null,
    };
    renderPage();
    await screen.findByText(/Showing|Scheduled/);
    fireEvent.change(select(/^Theme/), { target: { value: "new-year" } });
    expect(select(/Logo accessory/).value).toBe("party-hat");
    expect(select(/Name style/).value).toBe("gold");
    expect(select(/^Animation/).value).toBe("shimmer");
    expect(select(/^Effect/).value).toBe("confetti");
    expect(
      screen.getByRole("switch", { name: "Seasonal decorations enabled" }),
    ).toHaveAttribute("aria-checked", "true");
  });

  it("blocks saving an invalid date and explains the format", async () => {
    renderPage();
    await screen.findByText(/Off\./);
    fireEvent.change(screen.getByLabelText(/Start \(MM-DD\)/), {
      target: { value: "13-45" },
    });
    expect(
      screen.getByText("Use MM-DD, for example 12-01."),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Save changes/ })).toBeDisabled();
  });

  it("previews the draft on light and dark surfaces, with effects", async () => {
    renderPage();
    await screen.findByText(/Off\./);
    fireEvent.change(select(/Logo accessory/), { target: { value: "holly" } });
    const preview = screen.getByTestId("seasonal-preview");
    const hats = within(preview).getAllByTestId("seasonal-accessory");
    // Light logo, dark logo and the phone bottom bar.
    expect(hats).toHaveLength(3);
    hats.forEach((h) => expect(h).toHaveAttribute("data-accessory", "holly"));
    expect(
      within(screen.getByTestId("nav-preview")).getByTestId("nav-snow-heap"),
    ).toBeInTheDocument();
    expect(within(preview).getAllByTestId("seasonal-particles")).toHaveLength(
      2,
    );
    fireEvent.change(select(/^Effect/), { target: { value: "none" } });
    expect(within(preview).queryByTestId("seasonal-particles")).toBeNull();
    // No snowfall, no snow heap; the corner accessory stays.
    expect(within(preview).queryByTestId("nav-snow-heap")).toBeNull();
    expect(screen.getByTestId("nav-decor-summary")).toHaveTextContent(
      "Holly sprig on the corner",
    );
    expect(select(/^Amount/)).toBeDisabled();
  });

  it("lets the admin switch the bottom bar decoration off and saves it", async () => {
    renderPage();
    await screen.findByText(/Off\./);
    expect(screen.getByTestId("nav-decor-summary")).toHaveTextContent(
      /Santa hat on the corner, a snow heap along the top edge/,
    );
    fireEvent.click(
      screen.getByRole("switch", { name: "Decorate the bottom navigation bar" }),
    );
    expect(screen.getByTestId("nav-decor-summary")).toHaveTextContent(
      "Off. The bottom bar stays plain.",
    );
    expect(
      within(screen.getByTestId("nav-preview")).queryByTestId("nav-seasonal"),
    ).toBeNull();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /Save changes/ }));
    });
    expect(updateMock.mock.calls[0][0].seasonal_decor).toMatchObject({
      bottomNavDecor: false,
    });
  });

  it("explains when the database column is missing instead of failing", async () => {
    row = {
      data: null,
      error: { message: "column site_settings.seasonal_decor does not exist" },
    };
    renderPage();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /Apply\s+the latest migrations/,
    );
    expect(screen.getByRole("button", { name: /Save changes/ })).toBeDisabled();
  });

  it("shows a save error and leaves the live site unchanged", async () => {
    saveResult = { error: { message: "permission denied" } };
    renderPage();
    await screen.findByText(/Off\./);
    fireEvent.click(
      screen.getByRole("switch", { name: "Seasonal decorations enabled" }),
    );
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /Save changes/ }));
    });
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "permission denied",
    );
    expect(screen.getByTestId("store")).toHaveTextContent("off");
  });

  it("shows a load error", async () => {
    row = { data: null, error: { message: "network down" } };
    renderPage();
    expect(await screen.findByText("network down")).toBeInTheDocument();
  });
});
