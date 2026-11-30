import { describe, it, expect } from "vitest";
import { render } from "@testing-library/react";
import {
  Card,
  GlassCard,
  CardHeader,
  CardTitle,
  CardContent,
} from "@/components/ui/shadcn/card";

describe("shadcn/card", () => {
  it("renders default Card without crashing", () => {
    const { container } = render(
      <Card>
        <CardHeader>
          <CardTitle>Title</CardTitle>
        </CardHeader>
        <CardContent>Content</CardContent>
      </Card>,
    );
    expect(container.textContent).toContain("Title");
    expect(container.textContent).toContain("Content");
  });

  it("renders GlassCard with glassy classes", () => {
    const { container } = render(
      <GlassCard variant="glass">
        <p>Glassy</p>
      </GlassCard>,
    );
    expect(container.firstChild).toHaveClass("backdrop-blur-2xl");
  });

  it("renders elevated and interactive glass variants", () => {
    const { container: elevated } = render(
      <Card variant="glass-elevated">Elevated</Card>,
    );
    expect(elevated.firstChild).toHaveClass("backdrop-blur-3xl");

    const { container: interactive } = render(
      <Card variant="glass-interactive">Interactive</Card>,
    );
    expect(interactive.firstChild).toHaveClass("hover:border-white/70");
  });
});
