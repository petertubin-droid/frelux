import { describe, it, expect } from "vitest";
import { render } from "@testing-library/react";
import { Button } from "@/components/ui/shadcn/button";

describe("shadcn/button", () => {
  it("renders default Button without crashing", () => {
    const { container } = render(<Button>Click me</Button>);
    expect(container.textContent).toBe("Click me");
  });

  it("renders glass and glass-premium variants", () => {
    const { container: glass } = render(<Button variant="glass">Glass</Button>);
    expect(glass.firstChild).toHaveClass("backdrop-blur-xl");

    const { container: premium } = render(
      <Button variant="glass-premium">Premium</Button>,
    );
    expect(premium.firstChild).toHaveClass("backdrop-blur-xl");
  });
});
