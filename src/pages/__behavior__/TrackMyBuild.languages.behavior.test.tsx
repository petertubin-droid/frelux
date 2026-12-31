/**
 * Track My Build in the site's other languages: its own wording comes from
 * written `track.*` translations, not from the page translator, in all twelve
 * languages, with every number, amount and name still in its place.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { TRACK_EN } from "@/lib/build-tracker/track-text";

const LOCALES = join(process.cwd(), "src/lib/i18n/locales");
const LANGUAGES = [
  "es",
  "fr",
  "de",
  "pt",
  "ru",
  "id",
  "sw",
  "ar",
  "hi",
  "zh",
  "ja",
  "nl",
];
const dictionary = (lang: string): Record<string, string> =>
  JSON.parse(readFileSync(join(LOCALES, `${lang}.json`), "utf8"));
const placeholders = (text: string) =>
  (text.match(/\{\w+\}/g) ?? []).sort().join(",");

const h = vi.hoisted(() => ({
  lang: "de",
  dict: {} as Record<string, string>,
}));

vi.mock("@/lib/i18n", async (importActual) => {
  const actual = await importActual<typeof import("@/lib/i18n")>();
  return {
    ...actual,
    useLanguage: () => ({
      language: h.lang,
      loadedLanguage: h.lang,
      setLanguage: () => undefined,
      t: (key: string) => h.dict[key] ?? key,
    }),
  };
});
vi.mock("@/lib/international/market-context", () => ({
  useMarket: () => ({
    marketCode: "DE",
    market: { countryName: "Germany", currencyCode: "EUR" },
  }),
  useSeoOfferCurrency: () => "EUR",
}));
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));
vi.mock("@/lib/auth", () => ({ useOptionalAuth: () => null }));

import TrackMyBuild from "@/pages/TrackMyBuild";
import { trackerFromBudgets } from "@/lib/build-tracker/build-tracker";
import { saveLocalTrackers } from "@/lib/build-tracker/tracker-store";

const open = () =>
  render(
    <MemoryRouter initialEntries={["/track-my-build"]}>
      <TrackMyBuild />
    </MemoryRouter>,
  );

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  h.lang = "de";
  h.dict = dictionary("de");
});

describe("Track My Build translations", () => {
  it.each(LANGUAGES)("%s has a written translation of every phrase", (lang) => {
    const dict = dictionary(lang);
    for (const [key, english] of Object.entries(TRACK_EN)) {
      expect(dict[key], `${lang} ${key}`).toBeTruthy();
      expect(dict[key], `${lang} ${key}`).not.toBe(key);
      expect(placeholders(dict[key]), `${lang} ${key}`).toBe(
        placeholders(english),
      );
    }
  });

  it("every phrase the page looks up has English wording", () => {
    const dir = join(process.cwd(), "src/components/build-tracker");
    const files = [
      join(process.cwd(), "src/pages/TrackMyBuild.tsx"),
      join(process.cwd(), "src/lib/build-tracker/build-tracker.ts"),
      ...readdirSync(dir)
        .filter((f) => /\.tsx?$/.test(f))
        .map((f) => join(dir, f)),
    ];
    const used = new Set<string>();
    for (const file of files)
      for (const match of readFileSync(file, "utf8").matchAll(
        /"(track\.[a-z_.]+)"/g,
      ))
        used.add(match[1]);
    const counted = (key: string) =>
      key in TRACK_EN ||
      (`${key}.one` in TRACK_EN && `${key}.other` in TRACK_EN) ||
      // track.health.* / track.kind.* etc. are whole keys in their tables
      false;
    expect([...used].filter((key) => !counted(key))).toEqual([]);
  });

  it("a German owner starts a build in German, not the page translator's wording", async () => {
    open();
    expect(
      await screen.findByRole("heading", { name: h.dict["track.new.title"] }),
    ).toBeInTheDocument();
    expect(screen.queryByText("Start tracking a build")).toBeNull();
    expect(
      screen.getByRole("button", { name: h.dict["track.new.start"] }),
    ).toBeInTheDocument();
    expect(screen.getByText(h.dict["track.new.manual"])).toBeInTheDocument();
    expect(screen.getByText(h.dict["track.new.intro"])).toBeInTheDocument();
  });

  it("shows the build's figures, stages and alerts in German", async () => {
    const tracker = trackerFromBudgets(
      { foundation: 1_000_000 },
      {
        name: "Haus am See",
        currencyCode: "EUR",
        marketCode: "DE",
        source: "manual",
        sourceLabel: "Budget typed in",
        contingency: 0,
      },
    );
    tracker.expenses.push({
      id: "e1",
      date: "2026-01-02",
      stage: "foundation",
      description: "Beton",
      amount: 500_000,
      kind: "material",
      paidTo: "",
      method: "cash",
      receipt: null,
    });
    saveLocalTrackers([tracker]);
    open();
    await screen.findByRole("heading", { name: "Haus am See" });
    const stage = h.dict["track.stage.foundation"];
    expect(screen.getByRole("rowheader", { name: stage })).toBeInTheDocument();
    expect(screen.getByText(h.dict["track.fig.spent"])).toBeInTheDocument();
    expect(
      screen.getByText(h.dict["track.health.paid_ahead"]),
    ).toBeInTheDocument();
    // The alert is the written sentence with the German stage name filled in.
    expect(
      screen.getByText(
        h.dict["track.alert.ahead.title"].replace("{stage}", stage),
        { exact: false },
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Foundation: paid ahead/)).toBeNull();
    expect(screen.queryByText("Record a payment")).toBeNull();
    expect(
      screen.getByRole("heading", { name: h.dict["track.pay.record"] }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        h.dict["track.stages_intro"].replace(
          "{source}",
          h.dict["track.source.manual"],
        ),
      ),
    ).toBeInTheDocument();
  });

  it("an Arabic visitor gets the Arabic wording", async () => {
    h.lang = "ar";
    h.dict = dictionary("ar");
    open();
    expect(
      await screen.findByRole("heading", { name: h.dict["track.new.title"] }),
    ).toBeInTheDocument();
  });

  it("English stays exactly as written", async () => {
    h.lang = "en";
    h.dict = {};
    open();
    expect(
      await screen.findByRole("heading", { name: "Start tracking a build" }),
    ).toBeInTheDocument();
  });
});
