import { describe, it, expect } from "vitest";
import { render } from "@testing-library/react";
import { Badge } from "@/components/ui/shadcn/badge";

describe("shadcn/badge", () => {
  it("renders default Badge without crashing", () => {
    const { container } = render(<Badge>Default</Badge>);
    expect(container.textContent).toBe("Default");
  });

  it("renders glassy variants", () => {
    const { container: glass } = render(<Badge variant="glass">Glass</Badge>);
    expect(glass.firstChild).toHaveClass("backdrop-blur-md");

    const { container: primary } = render(
      <Badge variant="glass-primary">Primary</Badge>,
    );
    expect(primary.firstChild).toHaveClass("text-primary");

    const { container: premium } = render(
      <Badge variant="glass-premium">Premium</Badge>,
    );
    expect(premium.firstChild).toHaveClass("text-amber-900");
  });
});
