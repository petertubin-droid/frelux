import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";

vi.mock("@/lib/seo", () => ({ useSeo: vi.fn() }));

import EmbedCalculator from "@/pages/EmbedCalculator";
import { useSeo } from "@/lib/seo";

const page = () =>
  render(
    <MemoryRouter>
      <EmbedCalculator />
    </MemoryRouter>,
  );

const snippet = () => (screen.getByLabelText("Embed code") as HTMLTextAreaElement).value;

describe("Embed calculator page", () => {
  beforeEach(() => {
    vi.mocked(useSeo).mockClear();
    // The preview frame is checked by its src; the test never loads it.
    const settings = (window as unknown as { happyDOM?: { settings: { disableIframePageLoading: boolean } } })
      .happyDOM?.settings;
    if (settings) settings.disableIframePageLoading = true;
  });

  it("is titled for publishers and canonical to itself", () => {
    page();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "Add free construction calculators to your website",
    );
    expect(vi.mocked(useSeo)).toHaveBeenCalledWith(
      expect.objectContaining({ canonicalPath: "/embed-calculator" }),
    );
  });

  it("starts on Nigeria and previews exactly what the snippet frames", () => {
    page();
    expect(screen.getByLabelText("Country")).toHaveValue("NG");
    expect(snippet()).toContain("/embed/block-calculator/?market=NG");
    const preview = screen.getByTitle(/preview, Nigeria/);
    expect(preview.getAttribute("src")).toBe("/embed/block-calculator/?market=NG");
  });

  it("changing the country changes the snippet and the preview", async () => {
    const user = userEvent.setup();
    page();
    await user.selectOptions(screen.getByLabelText("Country"), "KE");
    expect(snippet()).toContain("market=KE");
    expect(snippet()).not.toContain("market=NG");
    expect(screen.getByTitle(/preview, Kenya/).getAttribute("src")).toContain("market=KE");
  });

  it("drops the resize script when the publisher's site allows none", async () => {
    const user = userEvent.setup();
    page();
    expect(snippet()).toContain("<script>");
    await user.click(screen.getByLabelText(/Grow the frame/));
    expect(snippet()).not.toContain("<script>");
    expect(snippet()).toContain("<iframe");
  });

  it("copies the snippet and says so", async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    page();
    await user.click(screen.getByRole("button", { name: "Copy embed code" }));
    expect(writeText).toHaveBeenCalledWith(snippet());
    expect(await screen.findByRole("status")).toHaveTextContent("Embed code copied.");
  });

  it("tells the publisher how to copy by hand when the browser blocks it", async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockRejectedValue(new Error("denied"));
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    page();
    await user.click(screen.getByRole("button", { name: "Copy embed code" }));
    expect(await screen.findByRole("status")).toHaveTextContent(/Select the code above/);
  });

  it("carries theme, units and the price switch into both the snippet and the preview", async () => {
    const user = userEvent.setup();
    page();
    await user.selectOptions(screen.getByLabelText("Colour theme"), "dark");
    await user.selectOptions(screen.getByLabelText("Units"), "ft");
    await user.click(screen.getByLabelText(/Let readers add their own prices/));
    const src = new URL(screen.getByTitle(/preview, Nigeria/).getAttribute("src")!, "https://x.test");
    expect(Object.fromEntries(src.searchParams)).toEqual({ market: "NG", theme: "dark", unit: "ft", prices: "0" });
    expect(snippet()).toContain("/embed/block-calculator/?market=NG&amp;theme=dark&amp;unit=ft&amp;prices=0");
    expect(snippet()).toContain('allow="clipboard-write"');
  });

  it("adds a custom button colour and can put the FRELUX blue back", async () => {
    const user = userEvent.setup();
    page();
    const reset = screen.getByRole("button", { name: "Use the FRELUX blue" });
    expect(reset).toBeDisabled();
    const picker = screen.getByLabelText("Button colour");
    fireEvent.input(picker, { target: { value: "#ff6600" } });
    fireEvent.change(picker, { target: { value: "#ff6600" } });
    expect(snippet()).toContain("accent=ff6600");
    expect(screen.getByTitle(/preview/).getAttribute("src")).toContain("accent=ff6600");
    await user.click(screen.getByRole("button", { name: "Use the FRELUX blue" }));
    expect(snippet()).not.toContain("accent=");
  });

  it("resets the copied confirmation when a setting changes", async () => {
    const user = userEvent.setup();
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: vi.fn().mockResolvedValue(undefined) },
      configurable: true,
    });
    page();
    await user.click(screen.getByRole("button", { name: "Copy embed code" }));
    expect(await screen.findByRole("status")).toHaveTextContent("Embed code copied.");
    await user.selectOptions(screen.getByLabelText("Colour theme"), "auto");
    expect(screen.getByRole("status")).toHaveTextContent("");
    expect(screen.getByRole("button", { name: "Copy embed code" })).toBeInTheDocument();
  });

  it("lets the publisher choose the calculators and where the frame opens", async () => {
    const user = userEvent.setup();
    page();
    // All four by default: the address stays as short as before.
    expect(snippet()).not.toContain("calcs=");
    expect(snippet()).toContain('title="Construction calculators by FRELUX"');
    await user.click(screen.getByRole("checkbox", { name: "Plaster and render calculator" }));
    await user.click(screen.getByRole("checkbox", { name: "Paving calculator" }));
    expect(snippet()).toContain("calcs=blocks%2Cconcrete");
    await user.selectOptions(screen.getByLabelText("Opens on"), "concrete");
    expect(snippet()).toContain("calc=concrete");
    const frame = screen.getByTitle(/preview/) as HTMLIFrameElement;
    expect(frame.getAttribute("src")).toContain("calcs=blocks%2Cconcrete");
    // Down to one: the selector choice goes, the frame is named for it, and
    // the last box cannot be unticked.
    await user.click(screen.getByRole("checkbox", { name: "Block and cement calculator" }));
    expect(screen.queryByLabelText("Opens on")).toBeNull();
    expect(snippet()).toContain('title="Concrete calculator by FRELUX"');
    expect(screen.getByRole("checkbox", { name: "Concrete calculator" })).toBeDisabled();
  });

  it("describes what the live preview shows as the choices change", async () => {
    const user = userEvent.setup();
    page();
    const summary = screen.getByTestId("embed-preview-summary");
    expect(summary).toHaveTextContent("Shows Blocks, Concrete, Plaster, Paving in the selector. Opens on Blocks.");
    await user.selectOptions(screen.getByLabelText("Opens on"), "paving");
    expect(summary).toHaveTextContent("Opens on Paving.");
    const frame = screen.getByTitle(/preview/) as HTMLIFrameElement;
    expect(frame.getAttribute("src")).toContain("calc=paving");
    // Dropping the opening calculator moves the opening to the first left.
    await user.click(screen.getByRole("checkbox", { name: "Paving calculator" }));
    expect(summary).toHaveTextContent("Shows Blocks, Concrete, Plaster in the selector. Opens on Blocks.");
    expect(screen.getByTitle(/preview/).getAttribute("src")).not.toContain("calc=");
    await user.click(screen.getByRole("checkbox", { name: "Block and cement calculator" }));
    await user.click(screen.getByRole("checkbox", { name: "Plaster and render calculator" }));
    expect(summary).toHaveTextContent("Shows the concrete calculator on its own, with no selector.");
  });

  it("sizes the preview to the height the frame reports, and ignores other senders", () => {
    page();
    const frame = screen.getByTitle(/preview/) as HTMLIFrameElement;
    fireEvent(window, new MessageEvent("message", { data: { type: "frelux:embed-height", height: 1234 }, source: window }));
    expect(frame.style.height).not.toBe("1234px");
    fireEvent(
      window,
      new MessageEvent("message", { data: { type: "frelux:embed-height", height: 1234 }, source: frame.contentWindow }),
    );
    expect(frame.style.height).toBe("1234px");
    fireEvent(
      window,
      new MessageEvent("message", { data: { type: "frelux:embed-height", height: 99999 }, source: frame.contentWindow }),
    );
    expect(frame.style.height).toBe("1234px");
  });

  it("explains how to prefill a wall for readers", () => {
    page();
    expect(screen.getByText("&length=40&height=3&doors=2")).toBeInTheDocument();
    expect(screen.getByText("&walls=10x3,6x2.7")).toBeInTheDocument();
  });
});
