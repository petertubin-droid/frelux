import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { SoilTestClassifier } from "./SoilTestClassifier";
import { regionalSoilEstimate } from "@/lib/site-intelligence/soil-classification";

const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

describe("SoilTestClassifier", () => {
  it("shows the regional estimate as screening only before any test is entered", () => {
    render(
      <SoilTestClassifier regional={regionalSoilEstimate("clay", "Survey")} userSelectionSlug={null} foundationDepthM={1} />,
    );
    expect(screen.getByText(/regional profile records clay ground, which is a screening estimate only/i)).toBeInTheDocument();
    expect(screen.getByText(/Investigation: essential/)).toBeInTheDocument();
    expect(screen.getByText(/60 to 300 kPa/)).toBeInTheDocument();
  });

  it("classifies a lean clay from limits and shows correlated strength as an estimate", () => {
    render(<SoilTestClassifier regional={null} userSelectionSlug={null} foundationDepthM={1} />);
    type("Passing 0.075 mm (%)", "80");
    type("Liquid limit (%)", "38");
    type("Plastic limit (%)", "18");
    type("SPT N (blows/300 mm)", "20");
    expect(screen.getByTestId("uscs-result")).toHaveTextContent("CL · Lean clay");
    expect(screen.getByTestId("condition-result")).toHaveTextContent("stiff");
    expect(screen.getAllByText(/correlation estimate/).length).toBeGreaterThan(0);
  });

  it("reports invalid input instead of classifying", () => {
    render(<SoilTestClassifier regional={null} userSelectionSlug={null} foundationDepthM={1} />);
    type("Passing 0.075 mm (%)", "140");
    expect(screen.getByRole("alert")).toHaveTextContent(/between 0 and 100/);
    expect(screen.queryByTestId("uscs-result")).not.toBeInTheDocument();
  });

  it("flags a contradiction between site tests and the regional profile", () => {
    render(
      <SoilTestClassifier regional={regionalSoilEstimate("sandy", "Survey")} userSelectionSlug={null} foundationDepthM={1} />,
    );
    type("Passing 0.075 mm (%)", "85");
    type("Liquid limit (%)", "38");
    type("Plastic limit (%)", "18");
    type("Undrained shear strength (kPa)", "100");
    expect(screen.getByText(/regional profile records sandy ground/)).toBeInTheDocument();
  });

  it("applies the class and bearing only when the user asks", () => {
    const onApplyClass = vi.fn();
    const onApplyBearing = vi.fn();
    render(
      <SoilTestClassifier
        regional={null}
        userSelectionSlug={null}
        foundationDepthM={1}
        onApplyClass={onApplyClass}
        onApplyBearing={onApplyBearing}
      />,
    );
    type("Passing 0.075 mm (%)", "85");
    type("Liquid limit (%)", "38");
    type("Plastic limit (%)", "18");
    type("Undrained shear strength (kPa)", "100");
    type("Bulk unit weight (kN/m³)", "19");
    expect(onApplyClass).not.toHaveBeenCalled();
    expect(onApplyBearing).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Use this class for the site" }));
    expect(onApplyClass).toHaveBeenCalledWith("clay");
    expect(screen.getByText(/Preliminary allowable bearing/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Try this figure in the scenarios" }));
    expect(onApplyBearing).toHaveBeenCalledTimes(1);
    expect(onApplyBearing.mock.calls[0][0]).toBeGreaterThan(150);
  });
});
