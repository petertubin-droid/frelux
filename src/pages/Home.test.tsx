import { describe, it, expect, vi, beforeEach } from "vitest";
import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { ToastProvider } from "@/components/ui/Toast";

vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: null, loading: false })),
}));

vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));
beforeEach(() => {
  vi.clearAllMocks();
});

async function renderPage() {
  const Comp = (await import("@/pages/Home")).default;
  return render(
    <MemoryRouter>
      <ToastProvider>
        <Comp />
      </ToastProvider>
    </MemoryRouter>,
  );
}

describe("Home", () => {
  it("renders without crashing", async () => {
    const { container } = await renderPage();
    expect(container.innerHTML).not.toBe("");
  });

  it("renders FRELUX VERIFY and FRELUX PAY global FAQs", async () => {
    const { container } = await renderPage();
    expect(container.textContent).toContain("What is a FRELUX Verified Quote?");
    expect(container.textContent).toContain(
      "How does FRELUX PAY work for global subscriptions?",
    );
  });
});

describe("Home image alt text", () => {
  it("gives every rendered image a non-empty alt attribute", async () => {
    const { container } = await renderPage();
    const offenders = Array.from(container.querySelectorAll("img"))
      .filter((img) => !(img.getAttribute("alt") ?? "").trim())
      .map((img) => img.getAttribute("src") ?? "(no src)");
    expect(offenders).toEqual([]);
  });
});
