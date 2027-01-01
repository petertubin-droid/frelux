import { describe, it, expect, beforeEach } from "vitest";
import {
  loadFont,
  clearDynamicFonts,
  loadTypographyFonts,
  preloadFontForPreview,
} from "./font-loader";
import { getFont } from "./font-library";

describe("font-loader", () => {
  beforeEach(() => {
    clearDynamicFonts();
  });

  it("loadFont injects a link tag into the document head", () => {
    loadFont("Roboto");
    const link = document.head.querySelector('link[data-font-loader="Roboto"]');
    expect(link).toBeTruthy();
    expect((link as HTMLLinkElement)?.rel).toBe("stylesheet");
    expect((link as HTMLLinkElement)?.href).toContain(
      "fonts.googleapis.com/css2",
    );
    expect((link as HTMLLinkElement)?.href).toContain("family=Roboto");
  });

  it("loadFont does not duplicate for same family", () => {
    loadFont("Roboto");
    loadFont("Roboto");
    const links = document.head.querySelectorAll(
      'link[data-font-loader="Roboto"]',
    );
    expect(links.length).toBe(1);
  });

  it("loadFont uses weights from font-library when available", () => {
    const font = getFont("Roboto");
    loadFont("Roboto");
    const link = document.head.querySelector(
      'link[data-font-loader="Roboto"]',
    ) as HTMLLinkElement;
    if (font) {
      expect(link.href).toContain(font.weights.join(";"));
    }
  });

  it("loadFont uses default weights when font not in library", () => {
    loadFont("UnknownFontXYZ");
    const link = document.head.querySelector(
      'link[data-font-loader="UnknownFontXYZ"]',
    ) as HTMLLinkElement;
    expect(link.href).toContain("400;500;600;700");
  });

  it("loadTypographyFonts loads all unique families from config", () => {
    loadTypographyFonts({
      body: "Roboto",
      headings: "Poppins",
      navigation: "Roboto",
      buttons: "Poppins",
      calculatorTitles: "Roboto",
      calculatorResults: "Poppins",
      admin: "Roboto",
    });
    const interLink = document.head.querySelector(
      'link[data-font-loader="Roboto"]',
    );
    const pjkLink = document.head.querySelector(
      'link[data-font-loader="Poppins"]',
    );
    expect(interLink).toBeTruthy();
    expect(pjkLink).toBeTruthy();
  });

  it("preloadFontForPreview calls loadFont", () => {
    preloadFontForPreview("Roboto");
    const link = document.head.querySelector('link[data-font-loader="Roboto"]');
    expect(link).toBeTruthy();
  });

  it("clearDynamicFonts removes all loaded font links", () => {
    loadFont("Roboto");
    loadFont("Poppins");
    expect(
      document.head.querySelectorAll("link[data-font-loader]").length,
    ).toBe(2);
    clearDynamicFonts();
    expect(
      document.head.querySelectorAll("link[data-font-loader]").length,
    ).toBe(0);
  });

  it("buildFontUrl encodes spaces as +", () => {
    loadFont("Roboto Condensed");
    const link = document.head.querySelector(
      'link[data-font-loader="Roboto Condensed"]',
    ) as HTMLLinkElement;
    expect(link.href).toContain("family=Roboto+Condensed");
  });

  it("never asks Google for the self-hosted families (the refused requests on every page)", () => {
    loadTypographyFonts({
      body: "Inter",
      headings: "Plus Jakarta Sans",
      navigation: "Clash Display",
      buttons: "Inter",
      calculatorTitles: "Clash Display",
      calculatorResults: "Plus Jakarta Sans",
      admin: "Inter",
    });
    expect(document.head.querySelectorAll("link[data-font-loader]")).toHaveLength(0);
    expect(document.head.querySelector('link[href*="fonts.googleapis.com"]')).toBeNull();
  });

  it("still loads a Google family an admin picks alongside the self-hosted ones", () => {
    loadTypographyFonts({
      body: "Inter",
      headings: "Poppins",
      navigation: "Inter",
      buttons: "Inter",
      calculatorTitles: "Inter",
      calculatorResults: "Inter",
      admin: "Inter",
    });
    const links = document.head.querySelectorAll("link[data-font-loader]");
    expect(links).toHaveLength(1);
    expect((links[0] as HTMLLinkElement).href).toContain("family=Poppins");
  });
});
