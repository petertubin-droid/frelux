/**
 * Several pages listed the same related tool twice (Tyrolene, Finish,
 * Painting, Colors, Templates, POP ceiling cost, Screeding cost, Tile cost).
 * The section now shows each path once, keeping the first entry.
 */
import React from "react";
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { RelatedTools } from "@/components/seo/SeoSections";

describe("RelatedTools", () => {
  it("shows each linked tool once when a page repeats an entry", () => {
    render(
      <MemoryRouter>
        <RelatedTools
          links={[
            { label: "Paint", path: "/paint-calculator" },
            { label: "Build to roof", path: "/build-to-roof-estimator" },
            { label: "Paint again", path: "/paint-calculator" },
            { label: "Build to roof", path: "/build-to-roof-estimator" },
          ]}
        />
      </MemoryRouter>,
    );
    const links = screen.getAllByRole("link");
    expect(links.map((a) => a.getAttribute("href"))).toEqual([
      "/paint-calculator",
      "/build-to-roof-estimator",
    ]);
    expect(screen.queryByText("Paint again")).toBeNull();
  });
});
