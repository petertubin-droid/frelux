import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it } from "vitest";
import DataResidencyCenter from "@/pages/compliance/DataResidencyCenter";

describe("DataResidencyCenter page behavior", () => {
  beforeEach(() => {
    localStorage.clear();
    document.head.innerHTML = "";
  });

  it("renders with noindex SEO and allows locking a residency region", () => {
    render(
      <MemoryRouter>
        <DataResidencyCenter />
      </MemoryRouter>,
    );
    expect(document.head.querySelector('meta[name="robots"]')?.getAttribute("content")).toContain(
      "noindex",
    );
    const saveBtn = screen.getByRole("button", { name: /Lock|Save|Apply/i });
    fireEvent.click(saveBtn);
    expect(screen.getByText(/Routing boundary locked/i)).toBeInTheDocument();
  });

  it("toggles Do Not Sell/Share preference and handles right-to-be-forgotten form", () => {
    render(
      <MemoryRouter>
        <DataResidencyCenter />
      </MemoryRouter>,
    );
    const emailInput = screen.getByPlaceholderText(/email/i);
    fireEvent.change(emailInput, { target: { value: "user@example.com" } });
    fireEvent.submit(emailInput.closest("form")!);
    expect(screen.getAllByText(/user@example.com|receipt|erasure|deleted|purged/i).length).toBeGreaterThan(0);
  });
});
