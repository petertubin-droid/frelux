import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { StudioErrorBoundary } from "@/components/plans/studio/StudioErrorBoundary";

function FlakyPanel({ shouldThrow }: { shouldThrow: boolean }) {
  if (shouldThrow) {
    throw new Error("Chunk failed to load");
  }
  return <div data-testid="panel-ok">Panel loaded</div>;
}

describe("StudioErrorBoundary", () => {
  it("isolates a failing studio panel, announces an alert, and keeps siblings alive", () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    try {
      render(
        <div>
          <div data-testid="board-sibling">Main board</div>
          <StudioErrorBoundary label="3D shell">
            <FlakyPanel shouldThrow />
          </StudioErrorBoundary>
        </div>,
      );

      expect(screen.getByTestId("board-sibling")).toBeInTheDocument();
      const alert = screen.getByRole("alert");
      expect(alert).toHaveTextContent(
        "3D shell could not be displayed right now.",
      );
      expect(alert).toHaveTextContent("Your drawing and measurements are safe.");
      expect(alert).toHaveTextContent("Chunk failed to load");
      expect(
        screen.getByRole("button", { name: "Try again" }),
      ).toBeInTheDocument();
    } finally {
      consoleError.mockRestore();
    }
  });

  it("recovers cleanly when the user clicks Try again after the error clears", () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    try {
      let boom = true;
      function Recoverable() {
        if (boom) throw new Error("Temporary WebGL failure");
        return <div data-testid="panel-ok">Recovered view</div>;
      }

      render(
        <StudioErrorBoundary label="Roof studio">
          <Recoverable />
        </StudioErrorBoundary>,
      );

      expect(screen.getByRole("alert")).toHaveTextContent(
        "Roof studio could not be displayed right now.",
      );

      boom = false;
      fireEvent.click(screen.getByRole("button", { name: "Try again" }));

      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
      expect(screen.getByTestId("panel-ok")).toHaveTextContent(
        "Recovered view",
      );
    } finally {
      consoleError.mockRestore();
    }
  });
});
