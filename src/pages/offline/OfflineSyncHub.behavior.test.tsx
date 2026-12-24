import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it } from "vitest";
import OfflineSyncHub from "@/pages/offline/OfflineSyncHub";

describe("OfflineSyncHub page behavior", () => {
  beforeEach(() => {
    localStorage.clear();
    document.head.innerHTML = "";
  });

  it("sets noindex SEO and toggles simulated offline mode", () => {
    render(
      <MemoryRouter>
        <OfflineSyncHub />
      </MemoryRouter>,
    );
    expect(document.head.querySelector('meta[name="robots"]')?.getAttribute("content")).toContain(
      "noindex",
    );
    fireEvent.click(screen.getByRole("button", { name: /Simulate Jobsite Signal Drop/i }));
    expect(screen.getByText(/Simulating remote jobsite network blackout/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Exit Signal Drop Simulation/i }));
    expect(screen.getByText(/Network connection restored/i)).toBeInTheDocument();
  });

  it("buffers an offline field measurement mutation into the sync queue", () => {
    render(
      <MemoryRouter>
        <OfflineSyncHub />
      </MemoryRouter>,
    );
    const recordBtn = screen.getByRole("button", { name: /Measurement|Field Measurement/i });
    fireEvent.click(recordBtn);
    expect(screen.getByText(/Buffered measurement to edge storage/i)).toBeInTheDocument();
  });
});
