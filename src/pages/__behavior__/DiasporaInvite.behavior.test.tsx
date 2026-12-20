/**
 * Behavioural tests for accepting a Diaspora Site Tracker invitation
 * (/diaspora-tracker/invite?token=…). The server exchange is mocked.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

const acceptInvitation = vi.fn();
vi.mock("@/lib/diaspora/queries", () => ({
  acceptInvitation: (...a: unknown[]) => acceptInvitation(...a),
}));
vi.mock("@/lib/seo", () => ({ useSeo: vi.fn() }));

import DiasporaInvite from "@/pages/DiasporaInvite";

function openLink(url = "/diaspora-tracker/invite?token=abc") {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/diaspora-tracker/invite" element={<DiasporaInvite />} />
        <Route path="/diaspora-tracker/:id" element={<p>Project page</p>} />
        <Route path="/diaspora-tracker" element={<p>My projects</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => vi.clearAllMocks());

describe("Diaspora invitation", () => {
  it("accepts the token once and opens the project", async () => {
    acceptInvitation.mockResolvedValue({ projectId: "p-77", error: null });
    openLink();
    fireEvent.click(screen.getByRole("button", { name: "Accept invitation" }));
    expect(
      await screen.findByText(/Invitation\s+accepted/),
    ).toBeInTheDocument();
    expect(acceptInvitation).toHaveBeenCalledTimes(1);
    expect(acceptInvitation).toHaveBeenCalledWith("abc");
    fireEvent.click(screen.getByRole("button", { name: "Open the project" }));
    expect(screen.getByText("Project page")).toBeInTheDocument();
  });

  it("shows the server's refusal, such as a different signed-in email", async () => {
    acceptInvitation.mockResolvedValue({
      projectId: null,
      error: "This invitation was sent to another email address.",
    });
    openLink();
    fireEvent.click(screen.getByRole("button", { name: "Accept invitation" }));
    expect(
      await screen.findByText(
        "This invitation was sent to another email address.",
      ),
    ).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("link", { name: "Back to your projects" }),
    );
    expect(screen.getByText("My projects")).toBeInTheDocument();
  });

  it("never offers Accept on a link without a token", () => {
    openLink("/diaspora-tracker/invite");
    expect(
      screen.getByText("This link is missing its invitation token."),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Accept invitation" }),
    ).not.toBeInTheDocument();
    expect(acceptInvitation).not.toHaveBeenCalled();
  });

  it("recovers from a dropped connection instead of spinning forever", async () => {
    acceptInvitation.mockRejectedValue(new Error("Failed to fetch"));
    openLink();
    fireEvent.click(screen.getByRole("button", { name: "Accept invitation" }));
    expect(
      await screen.findByText(
        "The invitation could not be checked. Try the link again.",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Checking the/)).not.toBeInTheDocument();
  });
});
