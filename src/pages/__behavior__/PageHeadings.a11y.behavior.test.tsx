import { describe, expect, it, vi } from "vitest";
import { render, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { ArticleMarkdown } from "@/components/learn/ArticleMarkdown";
import { SubscriptionGate } from "@/components/subscription/SubscriptionGate";

// Accessibility audit items 24-25: every page has exactly one top-level
// heading. Four pages had none (their locked or signed-out screen replaced
// the header), and four had two (the page repeated the shared header's h1).

vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({
    user: null,
    session: null,
    loading: false,
    isAdmin: false,
    isPaid: false,
    paidStatus: null,
  })),
  AuthProvider: ({ children }: { children: React.ReactNode }) => children,
}));

const pages: [string, string, () => Promise<{ default: React.ComponentType }>][] = [
  ["Build-to-Roof (locked)", "/build-to-roof-estimator", () => import("@/pages/BuildToRoofEstimator")],
  ["Image Estimator (locked)", "/image-estimator", () => import("@/pages/ImageEstimator")],
  ["Brand Studio (locked)", "/brand-studio", () => import("@/pages/BrandStudio")],
  ["Credits (signed out)", "/credits", () => import("@/pages/Credits")],
  ["EIFS", "/eifs-wall-estimator", () => import("@/pages/EifsWallEstimator")],
  ["DEFS", "/defs-calculator", () => import("@/pages/DefsCalculator")],
  ["Joinery & Metalwork", "/joinery-metalwork", () => import("@/pages/JoineryMetalworkEstimator")],
  ["Timber Frame", "/timber-frame", () => import("@/pages/TimberFrameEstimator")],
];

describe("one top-level heading per page", () => {
  for (const [name, route, load] of pages) {
    it(`${name} has exactly one h1`, async () => {
      const Page = (await load()).default;
      const { container } = render(
        <MemoryRouter initialEntries={[route]}>
          <Page />
        </MemoryRouter>,
      );
      await waitFor(
        () => expect(container.querySelectorAll("h1").length).toBeGreaterThan(0),
        { timeout: 8000 },
      );
      // Let late async content settle, then count again.
      await new Promise((r) => setTimeout(r, 300));
      const h1s = [...container.querySelectorAll("h1")].map((h) => h.textContent?.trim());
      expect(h1s).toHaveLength(1);
      expect(h1s[0]).toBeTruthy();
    }, 20000);
  }

  it("Timber Frame and Joinery ask for accuracy feedback once, not twice", async () => {
    for (const [route, load] of [
      ["/timber-frame", () => import("@/pages/TimberFrameEstimator")],
      ["/joinery-metalwork", () => import("@/pages/JoineryMetalworkEstimator")],
    ] as const) {
      const Page = (await load()).default;
      const { container, unmount } = render(
        <MemoryRouter initialEntries={[route]}>
          <Page />
        </MemoryRouter>,
      );
      await waitFor(() => expect(container.querySelector("h1")).not.toBeNull(), { timeout: 8000 });
      const asks = [...container.querySelectorAll("h1,h2,h3,h4")].filter((h) =>
        /Was this result accurate/.test(h.textContent ?? ""),
      );
      expect(asks).toHaveLength(1);
      unmount();
    }
  }, 30000);

  it("a '# ' line in a learn article body is a section h2, not a second h1", () => {
    const { container } = render(
      <MemoryRouter>
        <ArticleMarkdown content={"# Tools you need\n\nSome text.\n\n## Step one\n\nMore."} />
      </MemoryRouter>,
    );
    expect(container.querySelector("h1")).toBeNull();
    expect(container.querySelectorAll("h2")).toHaveLength(2);
  });

  it("a subscription gate inside a page keeps an h2 title by default", async () => {
    const { container } = render(
      <MemoryRouter>
        <SubscriptionGate feature="structural_calculator">
          <p>content</p>
        </SubscriptionGate>
      </MemoryRouter>,
    );
    await waitFor(() => expect(container.querySelector("h2")).not.toBeNull(), { timeout: 8000 });
    expect(container.querySelector("h1")).toBeNull();
  });
});
