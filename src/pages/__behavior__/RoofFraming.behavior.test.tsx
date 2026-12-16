/**
 * Behavioural tests for the roof framing page: a visitor enters the plan,
 * pitch, spacing and timber sections, presses Calculate, and reads the
 * member schedule back.
 *
 * Gable, worked by hand: 10 × 8 m at 6/12 with no overhang. Half span 4 m,
 * rise 4 × 0.5 = 2 m, common rafter 4 / cos(26.565°) = 4.47 m. The 10 m eave
 * at ≤ 0.6 m is 17 spaces, so 18 rafters a slope and 36 in all. In 2 × 6:
 * 36 × 4.472 × 3.2808 × 12 / 12 = 528.21 BF, plus a 10 m ridge at 32.81 BF
 * = 561.01 BF over 171 m.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import RoofFramingEstimator from "@/pages/RoofFramingEstimator";
import { publishEntitlement, resetEntitlement } from "@/lib/entitlement-store";

vi.mock("@/lib/seo", () => ({
  useFaqJsonLd: vi.fn(),
  useSeo: vi.fn(),
  useBreadcrumbJsonLd: () => undefined,
}));
vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: null, loading: false, isPaid: false })),
}));

const renderPage = () =>
  render(
    <MemoryRouter>
      <RoofFramingEstimator />
    </MemoryRouter>,
  );
const set = (name: string, value: string) =>
  fireEvent.change(screen.getByRole("spinbutton", { name }), {
    target: { value },
  });
const enterRoof = (overrides: Record<string, string> = {}) => {
  const values: Record<string, string> = {
    "Building length (m)": "10",
    "Building width (m)": "8",
    "Roof pitch (rise per 12 horizontal)": "6",
    "Eave overhang (m)": "0",
    "Maximum rafter spacing (m)": "0.6",
    ...overrides,
  };
  for (const [label, value] of Object.entries(values)) set(label, value);
};
const enterSections = (skip: string[] = []) => {
  for (const key of ["common", "jack", "hip", "ridge"]) {
    if (skip.includes(key)) continue;
    set(`${key} widthIn`, "2");
    set(`${key} depthIn`, "6");
  }
};
const calculate = () =>
  fireEvent.click(
    screen.getByRole("button", { name: /Calculate framing takeoff/i }),
  );
/** The figure under a summary tile such as "Ridge length". */
const tile = (label: string) =>
  screen
    .getAllByText(label, { exact: true })
    .map((node) => node.nextElementSibling?.textContent)
    .find(Boolean);
/** "count × length m" beside a member group. */
const member = (label: string) =>
  screen.getByText(label, { exact: true, selector: "b" }).nextElementSibling
    ?.textContent;

describe("Roof framing: what a visitor sees", () => {
  beforeEach(() => publishEntitlement({ isPaid: true, isAdmin: false }));
  afterEach(() => resetEntitlement());

  it("frames a gable and totals the board feet", () => {
    renderPage();
    enterRoof();
    enterSections();
    calculate();
    expect(member("Common rafters")).toBe("36 × 4.47 m");
    expect(member("Ridge member")).toBe("1 × 10 m");
    expect(tile("Roof rise")).toBe("2 m");
    expect(tile("Ridge length")).toBe("10 m");
    expect(tile("Total board feet")).toBe("561.01 BF");
    expect(tile("Total linear timber")).toBe("171 m");
  });

  it("lengthens every member by the eave overhang", () => {
    renderPage();
    enterRoof({ "Eave overhang (m)": "0.5" });
    enterSections();
    calculate();
    // 11 × 9 m eaves: 4.5 m half span, 20 rafters a slope, 2.25 m rise.
    expect(member("Common rafters")).toBe("40 × 5.03 m");
    expect(tile("Ridge length")).toBe("11 m");
    expect(tile("Roof rise")).toBe("2.25 m");
  });

  it("frames a hip with a shortened ridge and four hips", () => {
    renderPage();
    fireEvent.change(screen.getByRole("combobox", { name: /Roof type/ }), {
      target: { value: "hip" },
    });
    enterRoof();
    enterSections();
    calculate();
    // Ridge = 10 − 8 = 2 m; hip = 4 × √(2 + 0.25) = 6 m.
    expect(tile("Ridge length")).toBe("2 m");
    expect(member("Hip rafters")).toBe("4 × 6 m");
    expect(
      screen.getAllByText(/^Jack rafters \(/, { selector: "b" }).length,
    ).toBeGreaterThan(0);
  });

  it("leaves out the ridge on a square hip", () => {
    renderPage();
    fireEvent.change(screen.getByRole("combobox", { name: /Roof type/ }), {
      target: { value: "hip" },
    });
    enterRoof({ "Building length (m)": "8" });
    enterSections();
    calculate();
    expect(tile("Ridge length")).toBe("0 m");
    expect(screen.queryByText("Ridge member", { selector: "b" })).toBeNull();
    expect(member("Hip rafters")).toBe("4 × 6 m");
  });

  it("adds a measured schedule row to the totals", () => {
    renderPage();
    enterRoof();
    enterSections();
    fireEvent.click(screen.getByRole("button", { name: "+ Add schedule row" }));
    const row = (label: string) =>
      screen.getByLabelText(label, { selector: "input" });
    fireEvent.change(row("Member label"), { target: { value: "Purlins" } });
    fireEvent.change(row("Count"), { target: { value: "4" } });
    fireEvent.change(row("Length (m)"), { target: { value: "10" } });
    fireEvent.change(row("Width (in)"), { target: { value: "2" } });
    fireEvent.change(row("Depth (in)"), { target: { value: "4" } });
    calculate();
    // 4 × 10 m of 2 × 4 = 87.49 BF on top of 561.01.
    expect(member("Purlins")).toBe("4 × 10 m");
    expect(tile("Total board feet")).toBe("648.5 BF");
    expect(tile("Total linear timber")).toBe("211 m");
  });

  it("refuses a pitch at or past the 70° model limit", () => {
    renderPage();
    enterRoof({ "Roof pitch (rise per 12 horizontal)": "40" });
    enterSections();
    calculate();
    expect(screen.getByRole("alert")).toHaveTextContent(
      /less than the model limit of 70°/,
    );
    expect(screen.queryByText("Member layout")).toBeNull();
  });

  it("refuses a zero rafter spacing", () => {
    renderPage();
    enterRoof({ "Maximum rafter spacing (m)": "0" });
    enterSections();
    calculate();
    expect(screen.getByRole("alert")).toHaveTextContent(
      /Rafter spacing must be greater than zero/,
    );
  });

  it("refuses a missing timber section", () => {
    renderPage();
    enterRoof();
    enterSections(["hip"]);
    calculate();
    expect(screen.getByRole("alert")).toHaveTextContent(
      /hip member section width and depth must both be greater than zero/,
    );
  });

  it("refuses a schedule row without a whole count", () => {
    renderPage();
    enterRoof();
    enterSections();
    fireEvent.click(screen.getByRole("button", { name: "+ Add schedule row" }));
    const row = (label: string) =>
      screen.getByLabelText(label, { selector: "input" });
    fireEvent.change(row("Member label"), { target: { value: "Ties" } });
    fireEvent.change(row("Count"), { target: { value: "1.5" } });
    fireEvent.change(row("Length (m)"), { target: { value: "3" } });
    fireEvent.change(row("Width (in)"), { target: { value: "2" } });
    fireEvent.change(row("Depth (in)"), { target: { value: "4" } });
    calculate();
    expect(screen.getByRole("alert")).toHaveTextContent(
      /Additional member row 1 needs a label, positive whole count/,
    );
  });
});

describe("Roof framing: a free visitor", () => {
  afterEach(() => resetEntitlement());

  it("sees the totals and the plan panel but cannot export the schedule", () => {
    publishEntitlement({ isPaid: false, isAdmin: false });
    renderPage();
    enterRoof();
    enterSections();
    calculate();
    expect(tile("Total board feet")).toBe("561.01 BF");
    expect(screen.getAllByText("What stays free").length).toBeGreaterThan(0);
    expect(screen.queryByRole("button", { name: /Export PDF/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /WhatsApp/ })).toBeNull();
  });

  it("gets the schedule export on a plan", () => {
    publishEntitlement({ isPaid: true, isAdmin: false });
    renderPage();
    enterRoof();
    enterSections();
    calculate();
    expect(screen.queryByText("What stays free")).toBeNull();
    expect(
      screen.getByRole("button", { name: /Export PDF/ }),
    ).toBeInTheDocument();
  });
});
