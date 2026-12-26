import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import PlanStudio from "./PlanStudio";
import { BuildingSizeProvider } from "@/lib/measurement/building-size-context";
import {
  PLAN_STUDIO_DESCRIPTION,
  PLAN_STUDIO_FAQS,
  PLAN_STUDIO_FEATURE_LIST,
  PLAN_STUDIO_KEYWORDS,
  PLAN_STUDIO_TITLE,
} from "@/content/plan-studio";

vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));
vi.mock("@/lib/international/market-context", () => ({
  useMarket: () => ({
    market: { marketCode: "NG", currencyCode: "NGN" },
    marketCode: "NG",
  }),
  useSeoOfferCurrency: () => "NGN",
  useProjectLocationCurrency: () => ({
    projectCurrencyCode: "NGN",
    projectCurrencySymbol: "₦",
  }),
}));

function renderStudio() {
  return render(
    <MemoryRouter initialEntries={["/plan-studio"]}>
      <BuildingSizeProvider>
        <PlanStudio />
      </BuildingSizeProvider>
    </MemoryRouter>,
  );
}

describe("PlanStudio About, FAQ accordion, and SEO schema", () => {
  beforeEach(() => {
    window.history.replaceState({}, "", "/plan-studio");
    localStorage.clear();
    document.head.querySelectorAll("script[type='application/ld+json']").forEach((el) => el.remove());
  });

  afterEach(() => {
    window.history.replaceState({}, "", "/");
  });

  it("renders the shared About This Tool section and jump link", () => {
    renderStudio();

    const nav = screen.getByRole("navigation", { name: "Jump to a part of this page" });
    expect(within(nav).getByRole("button", { name: "About" })).toBeInTheDocument();
    expect(within(nav).getByRole("button", { name: "Tutorial" })).toBeInTheDocument();
    expect(within(nav).getByRole("button", { name: "How it works" })).toBeInTheDocument();
    expect(within(nav).getByRole("button", { name: "Questions" })).toBeInTheDocument();

    const about = screen.getByTestId("about-this-tool");
    expect(about).toHaveAttribute("id", "studio-about");
    expect(within(about).getByRole("heading", { name: /About This Tool & Methodology/i })).toBeInTheDocument();
    expect(within(about).getByText(/How the drawing is measured, checked and priced/i)).toBeInTheDocument();
    expect(within(about).getByText(/50 mm in metric markets/i)).toBeInTheDocument();
  });

  it("uses the shared FAQ accordion with synchronized FAQPage schema", () => {
    renderStudio();

    const faqWrap = document.getElementById("studio-faq") as HTMLElement;
    expect(faqWrap).toBeTruthy();

    const firstBtn = within(faqWrap).getByRole("button", {
      name: new RegExp(PLAN_STUDIO_FAQS[0].question, "i"),
    });
    const secondBtn = within(faqWrap).getByRole("button", {
      name: new RegExp(PLAN_STUDIO_FAQS[1].question, "i"),
    });

    expect(firstBtn).toHaveAttribute("aria-expanded", "true");
    expect(secondBtn).toHaveAttribute("aria-expanded", "false");

    fireEvent.click(secondBtn);
    expect(firstBtn).toHaveAttribute("aria-expanded", "false");
    expect(secondBtn).toHaveAttribute("aria-expanded", "true");
    expect(within(faqWrap).getByText(PLAN_STUDIO_FAQS[1].answer)).toBeInTheDocument();

    const faqScript = document.getElementById("faq-jsonld");
    expect(faqScript).toBeTruthy();
    const faqJson = JSON.parse(faqScript!.textContent || "{}");
    expect(faqJson["@type"]).toBe("FAQPage");
    expect(faqJson.mainEntity).toHaveLength(PLAN_STUDIO_FAQS.length);
    expect(faqJson.mainEntity[0].name).toBe(PLAN_STUDIO_FAQS[0].question);
  });

  it("emits rich SEO metadata and SoftwareApplication structured data without HowTo", async () => {
    renderStudio();

    await waitFor(() => {
      expect(document.title).toBe(PLAN_STUDIO_TITLE);
    });
    expect(
      document.head.querySelector("meta[name='description']")?.getAttribute("content"),
    ).toBe(PLAN_STUDIO_DESCRIPTION);
    expect(
      document.head.querySelector("meta[name='keywords']")?.getAttribute("content"),
    ).toBe(PLAN_STUDIO_KEYWORDS);

    const sdScript =
      document.getElementById("page-structured-data-0") ||
      document.getElementById("page-structured-data");
    expect(sdScript).toBeTruthy();
    const sd = JSON.parse(sdScript!.textContent || "{}");
    expect(sd["@type"]).toBe("SoftwareApplication");
    expect(sd.name).toBe("FRELUX Plan Studio");
    expect(sd.isAccessibleForFree).toBe(true);
    expect(sd.offers.priceCurrency).toBe("USD");
    expect(sd.featureList).toHaveLength(PLAN_STUDIO_FEATURE_LIST.length);
    expect(sd.inLanguage).toContain("fr");
    expect(sd.inLanguage).toContain("en");
    expect(document.head.innerHTML).not.toContain('"@type":"HowTo"');
  });
});
