/**
 * /case-studies and /case-studies/:id: published before-and-after stories.
 * Visitors must see each study's own photos, facts and dates as recorded, a
 * real "not found" for an unpublished study (kept out of the index), and a
 * retryable error when loading fails rather than a false "not found" or an
 * empty catalogue. The data layer is mocked; the offline cache, labels and
 * currency symbols are real.
 */
import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useNavigate } from "react-router-dom";
import type { CaseStudyView } from "@/lib/case-studies";

const data = vi.hoisted(() => ({ list: vi.fn(), byId: vi.fn() }));
vi.mock("@/lib/case-studies", () => ({
  fetchPublishedCaseStudies: () => data.list(),
  fetchCaseStudyById: (id: string) => data.byId(id),
}));
const seo = vi.hoisted(() => ({ meta: [] as Record<string, unknown>[] }));
vi.mock("@/lib/seo", async (orig) => ({
  ...(await orig<typeof import("@/lib/seo")>()),
  useSeo: (m: Record<string, unknown>) => seo.meta.push(m),
}));
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));
vi.mock("@/components/ui/PageHeader", () => ({
  default: ({ title, subtitle }: { title: string; subtitle?: string }) => (
    <header><h1>{title}</h1>{subtitle && <p>{subtitle}</p>}</header>
  ),
}));

import CaseStudies from "@/pages/CaseStudies";
import CaseStudyDetail from "@/pages/CaseStudyDetail";

const img = (id: string, type: string, sort: number) => ({
  id, gallery_entry_id: "e1", image_url: `https://img/${id}.jpg`, image_type: type, caption: `Photo ${id}`, sort_order: sort,
});
function study(id: string, extra: Record<string, unknown> = {}): CaseStudyView {
  // Gallery order puts a progress shot first, so before/after are not 0 and 1.
  const images = [img(`${id}-progress`, "progress", 0), img(`${id}-before`, "before", 1), img(`${id}-detail`, "progress", 2), img(`${id}-after`, "after", 3)];
  return {
    caseStudy: {
      id, headline: `Headline ${id}`, summary: `Summary ${id}`, project_scope: "Scope text", challenges: "Damp walls",
      outcome: "Dry and bright", materials_used: ["Primer", "Emulsion", "Sealant"], project_duration: "3 weeks",
      budget: 1250000, currency: "NGN", ...extra,
    },
    entry: { id: "e1", title: `Entry ${id}`, project_category: "painting", location: "Lekki, Lagos", completion_date: "2026-05-01" },
    images,
    beforeImage: images[1],
    afterImage: images[3],
  } as unknown as CaseStudyView;
}
const last = () => seo.meta[seo.meta.length - 1];

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  seo.meta = [];
});

describe("Case studies list", () => {
  it("shows each published study with its photos, facts and a link", async () => {
    data.list.mockResolvedValue([study("a"), study("b", { materials_used: ["Tiles"] })]);
    render(<MemoryRouter><CaseStudies /></MemoryRouter>);
    const card = (await screen.findByRole("heading", { name: "Headline a" })).closest("a")!;
    expect(card).toHaveAttribute("href", "/case-studies/a");
    const c = within(card);
    expect(c.getByAltText("Before: Entry a")).toHaveAttribute("src", "https://img/a-before.jpg");
    expect(c.getByAltText("After: Entry a")).toHaveAttribute("src", "https://img/a-after.jpg");
    expect(c.getByText("Painting")).toBeInTheDocument();
    expect(c.getByText("Primer, Emulsion +1")).toBeInTheDocument();
    expect(c.getByText(new Date(2026, 4, 1).toLocaleDateString())).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Headline b" })).toBeInTheDocument();
  });

  it("says so when nothing is published, and points to the gallery", async () => {
    data.list.mockResolvedValue([]);
    render(<MemoryRouter><CaseStudies /></MemoryRouter>);
    expect(await screen.findByText("No case studies published yet")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "browse the full gallery" })).toHaveAttribute("href", "/gallery");
  });

  it("shows saved studies with a notice when offline", async () => {
    data.list.mockResolvedValueOnce([study("a")]);
    const first = render(<MemoryRouter><CaseStudies /></MemoryRouter>);
    await screen.findByText("Headline a");
    first.unmount();
    data.list.mockRejectedValueOnce(new Error("offline"));
    render(<MemoryRouter><CaseStudies /></MemoryRouter>);
    expect(await screen.findByText(/Showing saved case studies/)).toBeInTheDocument();
    expect(screen.getByText("Headline a")).toBeInTheDocument();
  });

  it("reports a failed load instead of an empty catalogue, and retries", async () => {
    data.list.mockRejectedValueOnce(new Error("down"));
    render(<MemoryRouter><CaseStudies /></MemoryRouter>);
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not load case studies");
    expect(screen.queryByText("No case studies published yet")).not.toBeInTheDocument();
    data.list.mockResolvedValueOnce([study("a")]);
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Headline a")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});

function Detail({ path }: { path: string }) {
  return (
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/case-studies/:id" element={<><CaseStudyDetail /><Jump /></>} />
      </Routes>
    </MemoryRouter>
  );
}
function Jump() {
  const nav = useNavigate();
  return <button type="button" onClick={() => nav("/case-studies/b")}>go-b</button>;
}

describe("Case study detail", () => {
  it("tells the whole story with the recorded facts", async () => {
    data.byId.mockResolvedValue(study("a"));
    render(<Detail path="/case-studies/a" />);
    expect(await screen.findByRole("heading", { level: 1, name: "Headline a" })).toBeInTheDocument();
    for (const h of ["Project Scope", "Challenges", "Outcome", "Materials Used"]) expect(screen.getByRole("heading", { name: h })).toBeInTheDocument();
    expect(screen.getByText("Damp walls")).toBeInTheDocument();
    expect(screen.getByText(`₦${(1250000).toLocaleString()}`, { exact: false })).toBeInTheDocument();
    expect(screen.getByText(`Completed ${new Date(2026, 4, 1).toLocaleDateString()}`, { exact: false })).toBeInTheDocument();
    expect(last()).toMatchObject({ title: "Headline a | FRELUX Case Study", description: "Summary a", canonicalPath: "/case-studies/a", noIndex: false });
  });

  it("lists every extra photo once, wherever the before/after pair sits in the gallery order", async () => {
    data.byId.mockResolvedValue(study("a"));
    render(<Detail path="/case-studies/a" />);
    const more = (await screen.findByRole("heading", { name: "More Photos" })).parentElement!;
    const srcs = within(more).getAllByRole("img").map((i) => i.getAttribute("src"));
    expect(srcs).toEqual(["https://img/a-progress.jpg", "https://img/a-detail.jpg"]);
  });

  it("hides More Photos when there is only the before/after pair", async () => {
    const v = study("a");
    v.images = [v.beforeImage!, v.afterImage!];
    data.byId.mockResolvedValue(v);
    render(<Detail path="/case-studies/a" />);
    await screen.findByRole("heading", { level: 1, name: "Headline a" });
    expect(screen.queryByRole("heading", { name: "More Photos" })).not.toBeInTheDocument();
  });

  it("shows the currency code when it has no known symbol, and no budget when none is recorded", async () => {
    data.byId.mockResolvedValueOnce(study("a", { currency: "XYZ" }));
    const v = render(<Detail path="/case-studies/a" />);
    expect(await screen.findByText(`XYZ ${(1250000).toLocaleString()}`, { exact: false })).toBeInTheDocument();
    v.unmount();
    data.byId.mockResolvedValueOnce(study("a", { budget: null }));
    render(<Detail path="/case-studies/a" />);
    await screen.findByRole("heading", { level: 1, name: "Headline a" });
    expect(screen.queryByText(/1,250,000/)).not.toBeInTheDocument();
  });

  it("an unpublished study is 'not found' and kept out of the index", async () => {
    data.byId.mockResolvedValue(null);
    render(<Detail path="/case-studies/gone" />);
    expect(await screen.findByRole("heading", { name: "Case study not found" })).toBeInTheDocument();
    expect(last()).toMatchObject({ noIndex: true });
  });

  it("a failed request is an error with a retry, not 'not found'", async () => {
    data.byId.mockRejectedValueOnce(new Error("network"));
    render(<Detail path="/case-studies/a" />);
    expect(await screen.findByRole("heading", { name: "Could not load this case study" })).toBeInTheDocument();
    expect(screen.queryByText("Case study not found")).not.toBeInTheDocument();
    data.byId.mockResolvedValueOnce(study("a"));
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Headline a" })).toBeInTheDocument();
  });

  it("moving to another study shows that study, never the previous one", async () => {
    let finishB!: (v: CaseStudyView) => void;
    data.byId.mockImplementation((id: string) => id === "a" ? Promise.resolve(null) : new Promise((r) => (finishB = r)));
    render(<Detail path="/case-studies/a" />);
    await screen.findByRole("heading", { name: "Case study not found" });
    fireEvent.click(screen.getByRole("button", { name: "go-b" }));
    await waitFor(() => expect(data.byId).toHaveBeenCalledWith("b"));
    expect(screen.queryByText("Case study not found")).not.toBeInTheDocument();
    finishB(study("b"));
    expect(await screen.findByRole("heading", { level: 1, name: "Headline b" })).toBeInTheDocument();
  });
});
