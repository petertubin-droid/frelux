import { render, screen, fireEvent } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import NoticeBanner from "@/components/layout/NoticeBanner";
import { NOTICE_WORD_LIMIT } from "@/config/site-notices";

vi.mock("@/lib/i18n", () => ({
  useLanguage: () => ({ t: (key: string) => key }),
}));

function mockReducedMotion(reduce: boolean) {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: (query: string) => ({
      matches: reduce && query.includes("prefers-reduced-motion"),
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }),
  });
}

describe("NoticeBanner", () => {
  beforeEach(() => mockReducedMotion(false));

  it("keeps the notice out of search result snippets while still showing it", () => {
    render(<NoticeBanner kind="christmas" message="Merry Christmas from FRELUX" />);
    const strip = screen.getByTestId("maintenance-ticker");
    expect(strip).toHaveAttribute("data-nosnippet");
    expect(strip.tagName).toBe("DIV");
    expect(strip).toHaveTextContent("Merry Christmas from FRELUX");
  });

  it("renders nothing without a message, whatever the kind", () => {
    const { container } = render(<NoticeBanner kind="christmas" message="   " />);
    expect(container).toBeEmptyDOMElement();
  });

  it("carries the tone of the kind it is given", () => {
    const cases = [
      ["maintenance", "orange"],
      ["update", "emerald"],
      ["price", "blue"],
      ["info", "bg-muted"],
    ] as const;
    for (const [kind, tone] of cases) {
      const { container, unmount } = render(
        <NoticeBanner kind={kind} message={`${kind} notice`} />,
      );
      const strip = container.querySelector('[data-testid="maintenance-ticker"]');
      expect(strip, kind).not.toBeNull();
      expect(strip!.className, kind).toContain(tone);
      expect(strip!.getAttribute("data-notice-kind")).toBe(kind);
      unmount();
    }
  });

  it("labels the strip with the voice, not always 'maintenance'", () => {
    render(<NoticeBanner kind="update" message="New calculators are live." />);
    expect(screen.getByRole("status").textContent).toContain("What's new");
    expect(screen.getByRole("status").textContent).not.toContain("Maintenance:");
  });

  it("wishes Christmas properly, with the tree and snow", () => {
    const { container } = render(
      <NoticeBanner
        kind="christmas"
        title="Merry Christmas"
        message="Thank you for building with us this year."
      />,
    );
    const strip = container.querySelector('[data-testid="maintenance-ticker"]')!;
    expect(strip.className).toContain("notice-christmas");
    expect(strip.textContent).toContain("🎄");
    expect(strip.textContent).toContain("Merry Christmas");
    expect(container.querySelector(".notice-snow")).not.toBeNull();
  });

  it("draws no snow for visitors who ask for reduced motion", () => {
    mockReducedMotion(true);
    const { container } = render(
      <NoticeBanner kind="christmas" message="Season's greetings." />,
    );
    expect(container.querySelector(".notice-snow")).toBeNull();
    // The greeting still reads, it simply holds still.
    expect(container.textContent).toContain("Season's greetings.");
  });

  it("keeps a short notice on the strip and offers no panel", () => {
    render(<NoticeBanner kind="info" message="Prices are unchanged this week." />);
    expect(screen.queryByRole("button", { name: /read the full notice/i })).toBeNull();
  });

  it("opens a long notice in full instead of a five minute crawl", () => {
    const long = Array.from(
      { length: 120 },
      (_, index) => `Sentence ${index + 1} of the bulletin.`,
    ).join(" ");
    const { container } = render(
      <NoticeBanner kind="price" title="Price bulletin" message={long} />,
    );

    // The strip carries the opening, not the whole bulletin.
    const track = container.querySelector(".maintenance-ticker-track")!;
    expect(track.textContent).toContain("Sentence 1");
    expect(track.textContent!.length).toBeLessThan(long.length);

    const button = screen.getByRole("button", { name: /read the full notice/i });
    expect(button).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(button);
    expect(button).toHaveAttribute("aria-expanded", "true");
    const panel = container.querySelector(`#${CSS.escape(button.getAttribute("aria-controls")!)}`);
    expect(panel).not.toBeNull();
    expect(panel!.textContent).toContain("Price bulletin");
    expect(panel!.textContent).toContain("Sentence 120");
  });

  it("accepts a notice at the full five thousand word ceiling", () => {
    const message = Array.from({ length: NOTICE_WORD_LIMIT }, () => "word").join(" ");
    const { container } = render(<NoticeBanner kind="info" message={message} />);
    expect(container.querySelector('[data-testid="maintenance-ticker"]')).not.toBeNull();
  });

  it("marks a scan's own notice as automatic so the panel can say so", () => {
    const { container } = render(
      <NoticeBanner kind="price" automatic message="Material price update: 9 prices refreshed." />,
    );
    expect(
      container
        .querySelector('[data-testid="maintenance-ticker"]')!
        .getAttribute("data-notice-automatic"),
    ).toBe("true");
  });
});
