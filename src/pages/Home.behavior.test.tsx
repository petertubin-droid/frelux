import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "@/components/ui/Toast";

vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: null, loading: false, isAdmin: false })),
}));
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));
vi.mock("@/lib/queries", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/queries")>();
  return {
    ...actual,
    fetchSiteSettings: vi.fn().mockResolvedValue({
      data: { site_name: "FRELUX", seo_description: "Global construction calculators" },
    }),
  };
});
vi.mock("@/lib/templates", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/templates")>();
  return {
    ...actual,
    getPublicTemplates: vi.fn().mockResolvedValue([
      { name: "3BR Bungalow", slug: "3br-bungalow", type: "building" },
    ]),
  };
});

describe("Home page behavior", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    document.head.innerHTML = "";
  });

  async function renderHome() {
    const Home = (await import("@/pages/Home")).default;
    return render(
      <MemoryRouter>
        <ToastProvider>
          <Home />
        </ToastProvider>
      </MemoryRouter>,
    );
  }

  it("loads site settings and templates into structured data JSON-LD", async () => {
    await renderHome();
    await waitFor(() => {
      const scripts = Array.from(document.head.querySelectorAll('script[type="application/ld+json"]'));
      const combined = scripts.map((s) => s.textContent ?? "").join(" ");
      expect(combined).toContain("Global construction calculators");
      expect(combined).toContain("3br-bungalow");
    });
  });

  it("renders canonical homepage SEO and interactive FAQ accordion", async () => {
    await renderHome();
    expect(document.head.querySelector('link[rel="canonical"]')?.getAttribute("href")).toBe(
      "https://freluxtools.com/",
    );
    const faqBtn = screen.getByRole("button", {
      name: /What is a FRELUX Verified Quote\?/i,
    });
    expect(faqBtn).toBeInTheDocument();
    fireEvent.click(faqBtn);
    expect(faqBtn.getAttribute("aria-expanded")).toBe("true");
  });

  it("exposes flagship tools section and omits broken empty-alt images", async () => {
    const { container } = await renderHome();
    expect(screen.getByRole("region", { name: /Flagship tools/i })).toBeInTheDocument();
    const brokenImgs = Array.from(container.querySelectorAll("img")).filter(
      (img) => !(img.getAttribute("alt") ?? "").trim(),
    );
    expect(brokenImgs).toEqual([]);
  });
});
