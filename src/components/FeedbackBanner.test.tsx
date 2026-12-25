import { describe, it, expect, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import FeedbackBanner from "@/components/FeedbackBanner";

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <FeedbackBanner />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  window.localStorage.clear();
});

describe("FeedbackBanner", () => {
  it("shows on the homepage", async () => {
    renderAt("/");
    await waitFor(() =>
      expect(screen.getByRole("link", { name: /give feedback/i })).toBeTruthy(),
    );
  });

  it("shows on content and tool pages everywhere", async () => {
    renderAt("/learn");
    await waitFor(() =>
      expect(screen.getByRole("link", { name: /give feedback/i })).toBeTruthy(),
    );
  });

  it("does not show on the feedback page itself", async () => {
    renderAt("/feedback");
    await new Promise((r) => setTimeout(r, 30));
    expect(screen.queryByRole("link", { name: /give feedback/i })).toBeNull();
  });

  it("does not show on admin or client-facing share screens", async () => {
    renderAt("/admin/feedback");
    await new Promise((r) => setTimeout(r, 30));
    expect(screen.queryByRole("link", { name: /give feedback/i })).toBeNull();
    renderAt("/estimate/abc123");
    await new Promise((r) => setTimeout(r, 30));
    expect(screen.queryByRole("link", { name: /give feedback/i })).toBeNull();
  });

  it("hides after dismissal (3-day cooldown) and remembers it in localStorage", async () => {
    renderAt("/");
    await waitFor(() =>
      expect(screen.getByRole("link", { name: /give feedback/i })).toBeTruthy(),
    );
    fireEvent.click(
      screen.getByRole("button", { name: /dismiss feedback banner/i }),
    );
    expect(
      window.localStorage.getItem("frelux_feedback_banner_dismissed"),
    ).toBeTruthy();
    renderAt("/");
    await new Promise((r) => setTimeout(r, 30));
    expect(screen.queryByRole("link", { name: /give feedback/i })).toBeNull();
  });

  it("does not float over Plan Studio, in any language (the card covered the tool rail)", async () => {
    for (const path of ["/plan-studio", "/fr/plan-studio", "/plan-studio/"]) {
      const view = renderAt(path);
      await new Promise((r) => setTimeout(r, 30));
      expect(screen.queryByRole("link", { name: /give feedback/i })).toBeNull();
      view.unmount();
    }
  });

  it("still floats on pages whose address only resembles the studio's", async () => {
    renderAt("/plan-studio-guide");
    await waitFor(() =>
      expect(screen.getByRole("link", { name: /give feedback/i })).toBeTruthy(),
    );
  });
});
