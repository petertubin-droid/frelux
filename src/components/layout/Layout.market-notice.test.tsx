import { describe, it, expect } from "vitest";
import { render, screen, act } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { AuthProvider } from "@/lib/auth";
import { CreditsProvider } from "@/lib/credits-context";
import { CurrencyProvider } from "@/lib/international/currency-context";
import { ToastProvider } from "@/components/ui/Toast";
import Layout from "@/components/layout/Layout";

const NOTICE = "Market estimate notice";

async function renderLayoutAt(path: string) {
  await act(async () => {
    render(
      <ToastProvider>
        <AuthProvider>
          <CreditsProvider>
            <CurrencyProvider>
              <MemoryRouter initialEntries={[path]}>
                <Routes>
                  <Route element={<Layout />}>
                    <Route path="*" element={<div>page</div>} />
                  </Route>
                </Routes>
              </MemoryRouter>
            </CurrencyProvider>
          </CreditsProvider>
        </AuthProvider>
      </ToastProvider>,
    );
  });
}

describe("market caveat placement in the shell", () => {
  it("does not appear on the homepage", async () => {
    await renderLayoutAt("/");
    expect(screen.queryByRole("group", { name: NOTICE })).toBeNull();
  });

  it("does not appear on the rewards screen", async () => {
    await renderLayoutAt("/rewards");
    expect(screen.queryByRole("group", { name: NOTICE })).toBeNull();
  });

  it("appears on a calculator page", async () => {
    await renderLayoutAt("/paint-calculator");
    expect(screen.queryByRole("group", { name: NOTICE })).toBeTruthy();
  });

  it("on a calculator page it is one collapsed line, with the full caveat a tap away", async () => {
    await renderLayoutAt("/paint-calculator");
    const note = screen.getByRole("group", { name: NOTICE });
    expect(note.tagName).toBe("DETAILS");
    // A11y audit item 27: role="note" hid that the box expands. The native
    // details/summary pair is announced as an expandable group.
    expect(note).not.toHaveAttribute("role");
    expect(note.querySelector("summary")).not.toBeNull();
    expect(note).not.toHaveAttribute("open");
    expect(note.querySelector("summary")).toHaveTextContent(
      /estimates are preliminary/,
    );
    expect(note).toHaveTextContent(/licensed local professional/);
  });
});
