/**
 * /faq: every tool question in one index. Visitors search, filter by trade and
 * open answers; the page must show only questions that exist in the registry,
 * publish the same list to search engines, and never hide a tool that matches.
 * The registry is real; SEO side effects, ads and the header are mocked.
 */
import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const seo = vi.hoisted(() => ({ faq: [] as { question: string; answer: string }[][] }));
vi.mock("@/lib/seo", async (orig) => ({
  ...(await orig<typeof import("@/lib/seo")>()),
  useSeo: () => undefined,
  useBreadcrumbJsonLd: () => undefined,
  useFaqJsonLd: (items: { question: string; answer: string }[]) => {
    seo.faq.push(items);
  },
}));
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));
vi.mock("@/components/ui/PageHeader", () => ({
  default: ({ title, subtitle }: { title: string; subtitle: string }) => (
    <header><h1>{title}</h1><p>{subtitle}</p></header>
  ),
}));

import Faq from "@/pages/Faq";
import { FAQ_CATEGORIES, TOOL_FAQS, allToolFaqQuestions } from "@/config/tool-faqs";

const all = allToolFaqQuestions();
const page = () => render(<MemoryRouter><Faq /></MemoryRouter>);
const search = (text: string) =>
  fireEvent.change(screen.getByRole("searchbox", { name: "Search the questions" }), { target: { value: text } });
const panel = (name: string) =>
  screen.getByRole("heading", { level: 3, name: new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\&]/g, "\\$&")}`) }).closest("div.overflow-hidden") as HTMLElement;
const questionButtons = () => screen.queryAllByRole("button", { expanded: false }).concat(screen.queryAllByRole("button", { expanded: true }));
const nav = () => screen.getByRole("navigation", { name: "Question categories" });

beforeEach(() => { seo.faq = []; });

describe("FAQ index", () => {
  it("lists every registry question once and states the true totals", () => {
    page();
    expect(questionButtons()).toHaveLength(all.length);
    expect(screen.getByText(`${all.length} answers across ${TOOL_FAQS.length} topics`, { exact: false })).toBeInTheDocument();
    for (const g of TOOL_FAQS) expect(panel(g.name)).toBeTruthy();
  });

  it("publishes exactly the questions shown, once, as structured data", () => {
    page();
    expect(seo.faq).toHaveLength(1);
    expect(seo.faq[0].map((i) => i.question)).toEqual(all.map((q) => q.q));
  });

  it("links each tool to its calculator and its full guide", () => {
    page();
    const g = TOOL_FAQS[0];
    const p = within(panel(g.name));
    expect(p.getByRole("link", { name: /Calculator/ })).toHaveAttribute("href", g.route);
    expect(p.getByRole("link", { name: /Full guide/ })).toHaveAttribute("href", `/faq/${g.slug}`);
  });

  it("opens one answer at a time per tool and closes it again", () => {
    page();
    const g = TOOL_FAQS[0];
    const p = within(panel(g.name));
    const [first, second] = g.questions;
    expect(p.getByRole("button", { name: new RegExp(escape(first.q)) })).toHaveAttribute("aria-expanded", "true");
    expect(p.getByText(first.a)).toBeInTheDocument();
    fireEvent.click(p.getByRole("button", { name: new RegExp(escape(second.q)) }));
    expect(p.queryByText(first.a)).not.toBeInTheDocument();
    expect(p.getByText(second.a)).toBeInTheDocument();
    fireEvent.click(p.getByRole("button", { name: new RegExp(escape(second.q)) }));
    expect(p.queryByText(second.a)).not.toBeInTheDocument();
  });
});

describe("FAQ search", () => {
  it("narrows to matching questions and counts them", () => {
    page();
    search("primer");
    const expected = all.filter((q) => (q.q + " " + q.a).toLowerCase().includes("primer")
      || TOOL_FAQS.some((g) => g.name.toLowerCase().includes("primer") && g.questions.includes(q)));
    expect(expected.length).toBeGreaterThan(0);
    expect(questionButtons()).toHaveLength(expected.length);
    expect(screen.getByText(`${expected.length} of ${all.length} questions match`, { exact: false })).toBeInTheDocument();
  });

  it("shows every question of a tool whose name is searched", () => {
    const g = TOOL_FAQS.find((t) => t.questions.some((q) => !(q.q + q.a).toLowerCase().includes(t.name.toLowerCase())))!;
    page();
    search(g.name);
    const p = within(panel(g.name));
    for (const q of g.questions) expect(p.getByRole("button", { name: new RegExp(escape(q.q)) })).toBeInTheDocument();
  });

  it("keeps the answer the visitor opened when a search removes earlier rows", () => {
    // A tool whose 2nd question contains a word its 1st does not.
    let g = TOOL_FAQS[0], word = "";
    outer: for (const t of TOOL_FAQS) {
      const [a, b] = t.questions;
      if (!b) continue;
      for (const w of b.q.toLowerCase().match(/[a-z]{6,}/g) ?? []) {
        if (!(a.q + a.a).toLowerCase().includes(w) && !t.name.toLowerCase().includes(w)) { g = t; word = w; break outer; }
      }
    }
    expect(word).not.toBe("");
    page();
    const second = g.questions[1];
    fireEvent.click(within(panel(g.name)).getByRole("button", { name: new RegExp(escape(second.q)) }));
    search(word);
    const p = within(panel(g.name));
    expect(p.getByRole("button", { name: new RegExp(escape(second.q)) })).toHaveAttribute("aria-expanded", "true");
    expect(p.getByText(second.a)).toBeInTheDocument();
    // No other question in this tool is shown open.
    expect(p.getAllByRole("button", { expanded: true })).toHaveLength(1);
  });

  it("ignores a one-letter search and clears with the clear button", () => {
    page();
    search("a");
    expect(questionButtons()).toHaveLength(all.length);
    search("zzzzqqq");
    expect(screen.getByText(/Nothing matches that yet/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Clear the search" }));
    expect(questionButtons()).toHaveLength(all.length);
  });

  it("'Show every question' resets both the search and the trade filter", () => {
    page();
    const cat = FAQ_CATEGORIES.find((c) => TOOL_FAQS.some((g) => g.category === c.id))!;
    fireEvent.click(within(nav()).getByRole("button", { name: new RegExp(`^${escape(cat.label)}`) }));
    search("zzzzqqq");
    fireEvent.click(screen.getByRole("button", { name: "Show every question" }));
    expect(screen.getByRole("searchbox")).toHaveValue("");
    expect(questionButtons()).toHaveLength(all.length);
  });
});

describe("FAQ trade filter", () => {
  it("shows only the chosen trade, with the tool counts on each chip", () => {
    page();
    for (const c of FAQ_CATEGORIES) {
      const tools = TOOL_FAQS.filter((g) => g.category === c.id);
      if (tools.length === 0) {
        expect(within(nav()).queryByRole("button", { name: new RegExp(`^${escape(c.label)}`) })).toBeNull();
        continue;
      }
      const chip = within(nav()).getByRole("button", { name: new RegExp(`^${escape(c.label)}`) });
      expect(chip).toHaveTextContent(String(tools.length));
      fireEvent.click(chip);
      expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toContain(c.label);
      expect(questionButtons()).toHaveLength(tools.reduce((n, g) => n + g.questions.length, 0));
    }
    fireEvent.click(within(nav()).getByRole("button", { name: /^All trades/ }));
    expect(questionButtons()).toHaveLength(all.length);
  });
});

function escape(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

describe("FAQ number markers contrast (audit item 16)", () => {
  it("paints the 01, 02… markers in full primary, not a faded tint", () => {
    const { container } = page();
    const markers = Array.from(
      container.querySelectorAll<HTMLElement>("button[aria-expanded] > span[aria-hidden='true']"),
    ).filter((el) => /^\d{2}$/.test(el.textContent ?? ""));
    expect(markers.length).toBeGreaterThan(0);
    for (const m of markers) {
      expect(m.classList.contains("text-primary")).toBe(true);
      expect([...m.classList].some((c) => /^text-primary\/\d+$/.test(c))).toBe(false);
    }
  });
});
