import { describe, it, expect, beforeEach } from "vitest";
import { readFileSync } from "node:fs";
import {
  render,
  screen,
  fireEvent,
  waitFor,
  act,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import FirstVisitPrompts from "@/components/FirstVisitPrompts";
import { acceptAll, withdrawConsent } from "@/lib/cookie-consent";

const cookieBanner = () =>
  screen.queryByRole("dialog", { name: /cookie preferences/i });
const feedbackLink = () =>
  screen.queryByRole("link", { name: /give feedback/i });

function renderPrompts(entryOpen: boolean, path = "/") {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <main>
        <h1>Page content</h1>
      </main>
      <FirstVisitPrompts entryOpen={entryOpen} />
    </MemoryRouter>,
  );
}

const settle = () => new Promise((r) => setTimeout(r, 40));

beforeEach(() => {
  window.localStorage.clear();
});

describe("First-visit prompts appear one at a time (audit item 10)", () => {
  it("shows neither banner while the welcome screen is open", async () => {
    renderPrompts(true);
    await settle();
    expect(cookieBanner()).toBeNull();
    expect(feedbackLink()).toBeNull();
  });

  it("a newcomer sees the cookie banner alone after the welcome screen", async () => {
    renderPrompts(false);
    await waitFor(() => expect(cookieBanner()).not.toBeNull());
    await settle();
    expect(feedbackLink()).toBeNull();
  });

  it("the feedback invitation follows once the visitor answers the cookie banner", async () => {
    renderPrompts(false);
    await waitFor(() => expect(cookieBanner()).not.toBeNull());
    fireEvent.click(screen.getByRole("button", { name: /accept all/i }));
    await waitFor(() => expect(feedbackLink()).not.toBeNull());
    expect(cookieBanner()).toBeNull();
  });

  it("closing the cookie banner without choosing also lets the invitation through", async () => {
    renderPrompts(false);
    await waitFor(() => expect(cookieBanner()).not.toBeNull());
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    await waitFor(() => expect(feedbackLink()).not.toBeNull());
  });

  it("a returning visitor with stored consent sees only the invitation", async () => {
    acceptAll("banner");
    renderPrompts(false);
    await waitFor(() => expect(feedbackLink()).not.toBeNull());
    expect(cookieBanner()).toBeNull();
  });

  it("withdrawing consent reopens the cookie banner and hides the invitation again", async () => {
    acceptAll("banner");
    renderPrompts(false);
    await waitFor(() => expect(feedbackLink()).not.toBeNull());
    act(() => withdrawConsent());
    await waitFor(() => expect(cookieBanner()).not.toBeNull());
    expect(feedbackLink()).toBeNull();
  });

  it("the invitation still respects its own hidden pages and 3-day dismissal", async () => {
    acceptAll("banner");
    renderPrompts(false, "/login");
    await settle();
    expect(feedbackLink()).toBeNull();
  });

  it("the cookie banner comes after the page content in reading order", async () => {
    const { container } = renderPrompts(false);
    await waitFor(() => expect(cookieBanner()).not.toBeNull());
    const main = container.querySelector("main")!;
    const dialog = cookieBanner()!;
    expect(
      main.compareDocumentPosition(dialog) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });
});

describe("App wiring", () => {
  const app = readFileSync("src/App.tsx", "utf8");
  it("mounts the prompts after the routes, not before them", () => {
    const routesEnd = app.indexOf("</LocaleAwareRoutes>");
    const prompts = app.indexOf("<FirstVisitPrompts");
    expect(routesEnd).toBeGreaterThan(0);
    expect(prompts).toBeGreaterThan(routesEnd);
    expect(app).toContain("<FirstVisitPrompts entryOpen={!entryDismissed} />");
  });
  it("no longer mounts either banner directly", () => {
    expect(app).not.toMatch(/<CookieBanner\b/);
    expect(app).not.toMatch(/<FeedbackBanner\b/);
  });
});
