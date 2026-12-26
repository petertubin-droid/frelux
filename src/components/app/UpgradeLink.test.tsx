/**
 * Inside the installed Android app there is nothing to buy, so upgrade
 * buttons disappear (Play billing policy); on the web they stay.
 */
import { afterEach, describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { resetAppModeForTests } from "@/lib/app-mode";
import { UpgradeLink } from "./UpgradeLink";

function show(fallback?: string) {
  return render(
    <MemoryRouter>
      <UpgradeLink to="/pricing" inAppFallback={fallback}>
        Upgrade
      </UpgradeLink>
    </MemoryRouter>,
  );
}

afterEach(() => {
  delete window.__FRELUX_APP_MODE__;
  sessionStorage.clear();
  resetAppModeForTests();
});

describe("UpgradeLink", () => {
  it("on the web it is a normal link to Pricing", () => {
    show();
    expect(screen.getByRole("link", { name: "Upgrade" })).toHaveAttribute(
      "href",
      "/pricing",
    );
  });

  it("in the app there is no upgrade link", () => {
    window.__FRELUX_APP_MODE__ = true;
    resetAppModeForTests();
    show();
    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.queryByText("Upgrade")).toBeNull();
  });

  it("in the app a gate can say why instead", () => {
    window.__FRELUX_APP_MODE__ = true;
    resetAppModeForTests();
    show("Plans and purchases aren't available in the app.");
    expect(screen.queryByRole("link")).toBeNull();
    expect(
      screen.getByText("Plans and purchases aren't available in the app."),
    ).toBeInTheDocument();
  });
});
