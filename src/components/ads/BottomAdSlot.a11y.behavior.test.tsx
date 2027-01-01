/**
 * Audit item 18: the mobile bottom ad slot was a plain <div> carrying
 * aria-label, which is not allowed on an element with no role, on 184 pages.
 * It is now an <aside> named "Advertisement", which is allowed and lets a
 * screen reader user recognise and skip it.
 */
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { axe } from "jest-axe";

vi.mock("@/components/ui/AdSlot", () => ({
  default: () => <div data-ad-filled="false" />,
}));

import BottomAdSlot from "./BottomAdSlot";

describe("bottom ad slot semantics", () => {
  it("is a named complementary region with no disallowed attribute", async () => {
    const { container } = render(<BottomAdSlot />);
    const slot = screen.getByRole("complementary", { name: "Advertisement" });
    expect(slot).toBe(screen.getByTestId("bottom-ad-slot"));
    const results = await axe(container, {
      runOnly: [
        "aria-prohibited-attr",
        "aria-allowed-attr",
        "aria-allowed-role",
      ],
    });
    expect(results.violations).toEqual([]);
  });
});
