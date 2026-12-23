/**
 * About page (and the shared LegalLayout every legal page uses), as a
 * visitor sees it. Page, layout and useLegalPage are real; only the
 * legal-page read stands in.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import About from "@/pages/legal/About";
import { formatLegalDate } from "@/components/legal/format-legal-date";

type Read = { data: unknown; error: { message: string } | null };
let read: () => Promise<Read> = async () => ({ data: null, error: null });
const slugs: string[] = [];

vi.mock("@/lib/queries", () => ({
  fetchLegalPage: (slug: string) => {
    slugs.push(slug);
    return read();
  },
}));

class IO {
  observe() {}
  disconnect() {}
  unobserve() {}
}

const renderPage = () =>
  render(
    <MemoryRouter>
      <About />
    </MemoryRouter>,
  );

const realTZ = process.env.TZ;
beforeEach(() => {
  slugs.length = 0;
  read = async () => ({ data: null, error: null });
  vi.stubGlobal("IntersectionObserver", IO);
});
afterEach(() => {
  if (realTZ === undefined) delete process.env.TZ;
  else process.env.TZ = realTZ;
  vi.unstubAllGlobals();
});

describe("About page (behaviour)", () => {
  it("with nothing published, shows the built-in page once: intro, contents and every section", async () => {
    renderPage();
    expect(screen.getByText("Loading…")).toBeTruthy();
    expect(await screen.findByRole("heading", { level: 1, name: "About FRELUX" })).toBeTruthy();
    expect(slugs).toEqual(["about"]);

    // The intro used to be printed twice, in the header and again above the sections.
    expect(screen.getAllByText(/FRELUX is a construction intelligence and estimation platform/)).toHaveLength(1);
    // No <p> inside <p> (the browser splits it and the styling falls off).
    expect(document.querySelector("p p")).toBeNull();

    for (const h of ["Our mission", "Our business details", "Contact us"]) {
      const section = document.getElementById(`section-${h.replace(/\s+/g, "-").toLowerCase()}`)!;
      expect(within(section).getByRole("heading", { level: 2, name: h })).toBeTruthy();
      expect(screen.getByRole("link", { name: h }).getAttribute("href")).toBe(`#${section.id}`);
    }
  });

  it("the business details and contact sections link to WhatsApp, email, contact and partners", async () => {
    renderPage();
    const details = await screen.findByText(/RC-7492815/);
    const section = details.closest("section")!;
    const wa = within(section).getByRole("link", { name: "+234 906 361 2439" });
    expect(wa.getAttribute("href")).toBe("https://wa.me/2349063612439");
    expect(wa.getAttribute("rel")).toContain("noopener");
    expect(within(section).getByRole("link", { name: "freluxtools@gmail.com" }).getAttribute("href")).toBe(
      "mailto:freluxtools@gmail.com",
    );
    expect(within(section).getByRole("link", { name: "contact page" }).getAttribute("href")).toBe("/contact");
    expect(within(section).getByRole("link", { name: "partnerships page" }).getAttribute("href")).toBe("/partners");

    const contact = document.getElementById("section-contact-us")!;
    expect(within(contact).getByRole("link", { name: "WhatsApp" }).getAttribute("href")).toBe(
      "https://wa.me/2349063612439",
    );
  });

  it("'Last updated' is the stated calendar day in every time zone", async () => {
    // 2026-10-30 is midnight UTC; in New York that instant is the 29th.
    process.env.TZ = "America/New_York";
    expect(new Date("2026-10-30").getDate()).toBe(29);
    expect(formatLegalDate("2026-10-30")).toBe("October 30, 2026");
    renderPage();
    expect(await screen.findByText("Last updated October 30, 2026")).toBeTruthy();
    expect(formatLegalDate("not a date")).toBeNull();
  });

  it("an admin-published page replaces the built-in text, paragraph by paragraph, with its own date", async () => {
    read = async () => ({
      data: {
        slug: "about",
        title: "About us",
        content: "First paragraph.\n\nSecond paragraph.",
        updated_at: "2026-12-01T10:00:00Z",
      },
      error: null,
    });
    renderPage();
    expect(await screen.findByRole("heading", { level: 1, name: "About us" })).toBeTruthy();
    expect(screen.getByText("First paragraph.")).toBeTruthy();
    expect(screen.getByText("Second paragraph.")).toBeTruthy();
    expect(screen.getByText("Last updated December 1, 2026")).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Our mission" })).toBeNull();
  });

  it("a published page without a date does not claim it was updated today", async () => {
    read = async () => ({
      data: { slug: "about", title: "About us", content: "Text.", updated_at: null },
      error: null,
    });
    renderPage();
    expect(await screen.findByText("Text.")).toBeTruthy();
    expect(screen.queryByText(/Last updated/)).toBeNull();
  });

  it("a failed or dropped read falls back to the built-in page instead of loading forever", async () => {
    read = async () => ({ data: null, error: { message: "permission denied" } });
    const first = renderPage();
    expect(await screen.findByRole("heading", { level: 2, name: "Our mission" })).toBeTruthy();
    first.unmount();

    read = () => Promise.reject(new TypeError("Failed to fetch"));
    renderPage();
    expect(await screen.findByRole("heading", { level: 2, name: "Our mission" })).toBeTruthy();
    expect(screen.queryByText("Loading…")).toBeNull();
  });
});
