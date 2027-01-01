import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, cleanup } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

// The signup posts through supabase.functions.invoke; stub the client
// before importing the component so the module picks up the mock.
const invokeMock = vi.fn();
vi.mock("@/lib/supabase", async () => {
  const actual =
    await vi.importActual<typeof import("@/lib/supabase")>("@/lib/supabase");
  return {
    ...actual,
    supabase: { functions: { invoke: (...a: unknown[]) => invokeMock(...a) } },
  };
});

import NewsletterSignup from "@/components/newsletter/NewsletterSignup";

describe("NewsletterSignup", () => {
  beforeEach(() => {
    cleanup();
    invokeMock.mockReset();
  });

  it("submits the trimmed email with its source", async () => {
    invokeMock.mockResolvedValue({ data: { subscribed: true }, error: null });
    render(<NewsletterSignup source="footer" />);
    const input = screen.getByLabelText(
      "Email address for weekly price updates",
    );
    await userEvent.type(input, "  Jane@Example.COM  ");
    await userEvent.click(screen.getByRole("button"));
    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent(/subscribed/i),
    );
    expect(invokeMock).toHaveBeenCalledWith("subscribe-newsletter", {
      body: { email: "jane@example.com", source: "footer" },
    });
  });

  it("surfaces the real error message on failure", async () => {
    invokeMock.mockResolvedValue({
      data: null,
      error: new Error("Valid email required"),
    });
    render(<NewsletterSignup />);
    await userEvent.type(
      screen.getByLabelText("Email address for weekly price updates"),
      "not-an-email",
    );
    await userEvent.click(screen.getByRole("button"));
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent(/valid email/i),
    );
  });

  it("disables the submit button while a request is in flight", async () => {
    let resolveInvoke: (v: unknown) => void = () => {};
    invokeMock.mockReturnValue(
      new Promise((r) => {
        resolveInvoke = r;
      }),
    );
    render(<NewsletterSignup />);
    await userEvent.type(
      screen.getByLabelText("Email address for weekly price updates"),
      "a@b.co",
    );
    const button = screen.getByRole("button");
    await userEvent.click(button);
    expect(button).toBeDisabled();
    resolveInvoke({ data: { subscribed: true }, error: null });
    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent(/subscribed/i),
    );
  });
});

describe("NewsletterSignup contrast (audit item 16)", () => {
  it("uses AA-readable white captions on the dark footer", () => {
    render(<NewsletterSignup source="footer" tone="onDark" />);
    const label = screen.getByText(/^weekly price updates$/i, {
      selector: "label",
    });
    expect(label.className).toContain("text-white/70");
    expect(label.className).not.toContain("text-muted-foreground");
    const caption = screen.getByText(/one email every monday/i);
    expect(caption.className).toContain("text-white/70");
  });

  it("keeps the theme's muted text on light pages", () => {
    render(<NewsletterSignup source="price_book" />);
    const caption = screen.getByText(/one email every monday/i);
    expect(caption.className).toContain("text-muted-foreground");
    expect(caption.className).not.toContain("text-white/70");
  });
});
