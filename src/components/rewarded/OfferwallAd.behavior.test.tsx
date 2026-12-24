// Rewards → Offers tab. The saved wall URL read stands in; the panel is real.
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const saved = vi.hoisted(() => ({ row: null as unknown, fail: false }));
vi.mock("@/lib/supabase-lazy", () => ({
  getSupabase: async () => {
    if (saved.fail) throw new Error("offline");
    const q = {
      select: () => q,
      eq: () => q,
      maybeSingle: async () => ({ data: saved.row, error: null }),
    };
    return { from: () => q };
  },
}));

import { OfferwallAd, buildOfferwallUrl } from "@/components/rewarded/OfferwallAd";

const DEFAULT = "https://offerwall.ad/wall/1b50ede6cf94ed6dbeedb6274efc2b6d";

function open() {
  return render(
    <MemoryRouter>
      <OfferwallAd userId="u-1" onBack={vi.fn()} />
    </MemoryRouter>,
  );
}

describe("Offers tab (offerwall)", () => {
  beforeEach(() => {
    saved.row = null;
    saved.fail = false;
  });

  it("no saved wall: shows the default wall for this member and a new-tab link to the same offers", async () => {
    const { container } = open();
    await waitFor(() =>
      expect(container.querySelector("iframe")?.getAttribute("src")).toBe(`${DEFAULT}?uid=u-1`),
    );
    const iframe = container.querySelector("iframe")!;
    expect(iframe.getAttribute("loading")).toBeNull();
    const links = screen.getAllByRole("link", { name: /new tab/i });
    expect(links).toHaveLength(2);
    for (const a of links) {
      expect(a).toHaveAttribute("href", `${DEFAULT}?uid=u-1`);
      expect(a).toHaveAttribute("target", "_blank");
      expect(a.getAttribute("rel")).toContain("noopener");
    }
  });

  it("a saved wall URL with its own query keeps it and adds uid properly", async () => {
    saved.row = { credentials: { wall_url: "https://offerwall.ad/wall/abc?theme=dark" } };
    const { container } = open();
    await waitFor(() =>
      expect(container.querySelector("iframe")?.getAttribute("src")).toBe(
        "https://offerwall.ad/wall/abc?theme=dark&uid=u-1",
      ),
    );
  });

  it("the settings read failing still shows the default wall", async () => {
    saved.fail = true;
    const { container } = open();
    await waitFor(() =>
      expect(container.querySelector("iframe")?.getAttribute("src")).toBe(`${DEFAULT}?uid=u-1`),
    );
  });

  // Browsers never fire an error event on an iframe (React does not even
  // listen for one), so a refused or empty wall shows as loaded. That is why
  // the new-tab link is always on screen rather than only on error.
  it("the loading cover goes once the wall loads and the new-tab link stays", async () => {
    const { container } = open();
    expect(screen.getByText(/Loading offerwall/)).toBeInTheDocument();
    await waitFor(() => expect(container.querySelector("iframe")?.getAttribute("src")).toBeTruthy());
    fireEvent.load(container.querySelector("iframe")!);
    expect(screen.queryByText(/Loading offerwall/)).not.toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: /new tab/i }).length).toBeGreaterThan(0);
  });

  it("buildOfferwallUrl: odd ids are encoded, non-https or broken saved URLs fall back", () => {
    expect(buildOfferwallUrl(null, "a b&c")).toBe(`${DEFAULT}?uid=a+b%26c`);
    expect(buildOfferwallUrl("http://evil.example/wall", "u")).toBe(`${DEFAULT}?uid=u`);
    expect(buildOfferwallUrl("not a url", "u")).toBe(`${DEFAULT}?uid=u`);
    expect(buildOfferwallUrl("https://offerwall.ad/wall/x?uid=old", "u")).toBe(
      "https://offerwall.ad/wall/x?uid=u",
    );
  });
});
