import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";

import PresetShell3D from "@/components/plans/PresetShell3D";
import { emptyPreset, type PresetDocument } from "@/lib/plans/preset-document";

const document = {
  ...emptyPreset("Shell test", "US"),
  rooms: [
    {
      id: "r1",
      name: "Living Room",
      spaceType: "living_room",
      x: 0,
      y: 0,
      w: 6,
      h: 4,
      ceilingM: 3,
      doors: 1,
      windows: 1,
      floor: 0,
    },
  ],
} as PresetDocument;

/**
 * The panel has to be readable when there is no picture: a browser without
 * WebGL still gets the numbers the model was built from, and the caption names
 * the market its wall thicknesses belong to.
 */
describe("the 3D shell panel", () => {
  it("prints what the model was built from, and its market", () => {
    render(<PresetShell3D document={document} marketCode="US" />);
    const caption = screen.getByText(/Shell from the drawing:/);
    expect(caption).toHaveTextContent("1 rooms");
    expect(caption).toHaveTextContent("24.0 m²");
    expect(caption).toHaveTextContent("203 mm outer wall");
    expect(caption).toHaveTextContent("(US)");
    expect(caption).toHaveTextContent(
      "no foundation, roof structure or members are modelled",
    );
  });

  it("says the thickness is unverified rather than claiming one", () => {
    render(
      <PresetShell3D
        document={{ ...document, marketCode: "XX" }}
        marketCode="XX"
      />,
    );
    expect(
      screen.getByText(/thickness not verified for XX/),
    ).toBeInTheDocument();
  });

  it("announces an accessible alert when WebGL is unavailable instead of trapping it inside role=img", () => {
    render(<PresetShell3D document={document} marketCode="US" />);
    expect(screen.getByRole("alert")).toHaveTextContent(
      /This browser cannot show the 3D shell/i,
    );
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });
});
