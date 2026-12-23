import "@testing-library/jest-dom/vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it } from "vitest";
import NotFound from "@/pages/NotFound";

describe("NotFound page behavior", () => {
  beforeEach(() => {
    document.head.innerHTML = "";
  });

  it("sets noindex SEO metadata and canonical /404/", () => {
    render(
      <MemoryRouter initialEntries={["/does-not-exist"]}>
        <NotFound />
      </MemoryRouter>,
    );
    expect(document.head.querySelector('meta[name="robots"]')?.getAttribute("content")).toContain(
      "noindex",
    );
    expect(document.head.querySelector('link[rel="canonical"]')?.getAttribute("href")).toBe(
      "https://freluxtools.com/404/",
    );
  });

  it("provides working navigation links to core tools and home", () => {
    render(
      <MemoryRouter>
        <NotFound />
      </MemoryRouter>,
    );
    expect(screen.getByText("404")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Paint Calculator/i })).toHaveAttribute(
      "href",
      "/paint-calculator",
    );
    expect(screen.getByRole("link", { name: /Tile Calculator/i })).toHaveAttribute(
      "href",
      "/tile-calculator",
    );
    expect(screen.getByRole("link", { name: /Construction Tools/i })).toHaveAttribute(
      "href",
      "/construction-tools",
    );
    expect(screen.getByRole("link", { name: /Learn Hub/i })).toHaveAttribute(
      "href",
      "/learn",
    );
    expect(screen.getByRole("link", { name: /Back to home/i })).toHaveAttribute("href", "/");
  });
});
