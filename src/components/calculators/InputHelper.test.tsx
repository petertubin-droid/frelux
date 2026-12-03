import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

import { FieldHelper, GuidedField, MixRatioField } from "./InputHelper";

/**
 * The helper is the difference between a calculator a first-time visitor can
 * answer and three blank boxes they close the tab on. These tests pin that it
 * explains the field, offers a value in one click, and that the mix control
 * fills all three parts from a ratio a drawing would name.
 */

describe("FieldHelper", () => {
  it("explains the field in ordinary words with an example", () => {
    render(<FieldHelper guidance="mix-cement-parts" />);
    expect(screen.getByText(/What is cement parts\?/i)).toBeInTheDocument();
    expect(
      screen.getByText(
        /one part cement, two parts sand and four parts aggregate/i,
      ),
    ).toBeInTheDocument();
    expect(screen.getByText(/For 1:2:4, enter 1 here/i)).toBeInTheDocument();
  });

  it("opens as a native disclosure, so it works without JavaScript", () => {
    render(<FieldHelper guidance="cement-bag-size" />);
    const details = screen.getByTestId("field-helper-cement-bag-size");
    expect(details.tagName).toBe("DETAILS");
    expect(details.querySelector("summary")).not.toBeNull();
  });

  it("offers the typical value and hands it back", () => {
    const onUse = vi.fn();
    render(<FieldHelper guidance="cement-bag-size" onUseTypical={onUse} />);
    fireEvent.click(
      screen.getByRole("button", { name: /Use 50 kg \(typical\)/ }),
    );
    expect(onUse).toHaveBeenCalledWith("50");
  });

  it("hides the typical chip once the field already holds it", () => {
    render(
      <FieldHelper
        guidance="cement-bag-size"
        currentValue="50"
        onUseTypical={() => {}}
      />,
    );
    expect(
      screen.queryByRole("button", { name: /typical/i }),
    ).not.toBeInTheDocument();
  });

  it("renders nothing when it has no guidance", () => {
    const { container } = render(<FieldHelper />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe("GuidedField", () => {
  it("takes the typical value as its placeholder and shows the helper", () => {
    render(
      <GuidedField
        label="Cement bag size (kg)"
        value=""
        onChange={() => {}}
        guidance="cement-bag-size"
      />,
    );
    expect(screen.getByLabelText(/Cement bag size/i)).toHaveAttribute(
      "placeholder",
      "50",
    );
    expect(
      screen.getByTestId("field-helper-cement-bag-size"),
    ).toBeInTheDocument();
  });

  it("reports what the visitor types", () => {
    const onChange = vi.fn();
    render(
      <GuidedField
        label="Waste"
        value=""
        onChange={onChange}
        guidance="waste-allowance"
      />,
    );
    fireEvent.change(screen.getByLabelText("Waste"), {
      target: { value: "7" },
    });
    expect(onChange).toHaveBeenCalledWith("7");
  });
});

describe("MixRatioField", () => {
  const renderMix = (parts = { cement: "1", sand: "2", aggregate: "4" }) =>
    render(
      <MixRatioField
        cement={parts.cement}
        sand={parts.sand}
        aggregate={parts.aggregate}
        onChangeParts={() => {}}
      />,
    );

  it("asks for the ratio a drawing names, not three unexplained parts", () => {
    renderMix();
    expect(
      screen.getByRole("combobox", { name: /Concrete mix ratio/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Cement : sand : aggregate = 1 : 2 : 4/),
    ).toBeInTheDocument();
  });

  it("fills all three parts when a preset is chosen", () => {
    const onChangeParts = vi.fn();
    render(
      <MixRatioField
        cement="1"
        sand="2"
        aggregate="4"
        onChangeParts={onChangeParts}
      />,
    );
    fireEvent.change(
      screen.getByRole("combobox", { name: /Concrete mix ratio/i }),
      { target: { value: "1:3:6" } },
    );
    expect(onChangeParts).toHaveBeenCalledWith({
      cement: "1",
      sand: "3",
      aggregate: "6",
    });
  });

  it("still lets a custom specification be typed part by part", () => {
    const onChangeParts = vi.fn();
    render(
      <MixRatioField
        cement="1"
        sand="2"
        aggregate="5"
        onChangeParts={onChangeParts}
      />,
    );
    // A mix that matches no preset reads as custom and keeps its figures.
    expect(
      screen.getByRole("combobox", { name: /Concrete mix ratio/i }),
    ).toHaveValue("custom");
    fireEvent.change(
      screen.getByRole("spinbutton", { name: /Mix sand parts/i }),
      { target: { value: "2.5" } },
    );
    expect(onChangeParts).toHaveBeenCalledWith({
      cement: "1",
      sand: "2.5",
      aggregate: "5",
    });
  });

  it("explains each part under its own field", () => {
    renderMix();
    expect(
      screen.getByTestId("field-helper-mix-cement-parts"),
    ).toBeInTheDocument();
    expect(
      screen.getByTestId("field-helper-mix-sand-parts"),
    ).toBeInTheDocument();
    expect(
      screen.getByTestId("field-helper-mix-coarse-aggregate-parts"),
    ).toBeInTheDocument();
  });
});
