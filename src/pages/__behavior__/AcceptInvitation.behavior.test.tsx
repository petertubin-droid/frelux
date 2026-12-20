/**
 * Behavioural tests for accepting a workspace invitation (/invite/:token):
 * a visitor sees who invited them and to what role, signs in with the right
 * redirect, and a signed-in user joins and lands in the workspace. The
 * invitation service, auth, workspace context and toasts are mocked.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

const getInvitationByToken = vi.fn();
const acceptInvitation = vi.fn();
const toast = vi.fn();
const switchWorkspace = vi.fn();
const refreshWorkspaces = vi.fn();
const auth: { user: { id: string; email: string } | null } = { user: null };

vi.mock("@/lib/workspace/workspace-service", () => ({
  getInvitationByToken: (...a: unknown[]) => getInvitationByToken(...a),
  acceptInvitation: (...a: unknown[]) => acceptInvitation(...a),
}));
vi.mock("@/lib/auth", () => ({ useAuth: () => auth }));
vi.mock("@/contexts/WorkspaceContext", () => ({
  useWorkspace: () => ({ switchWorkspace, refreshWorkspaces }),
}));
vi.mock("@/components/ui/Toast", () => ({ useToast: () => ({ toast }) }));

import AcceptInvitation from "@/pages/AcceptInvitation";

const invite = (over: Record<string, unknown> = {}) => ({
  id: "inv-1",
  workspace_id: "ws-9",
  email: "ada@site.ng",
  role: "quantity_surveyor",
  workspace: { id: "ws-9", name: "Lekki Towers JV" },
  ...over,
});

function openLink(token = "tok-123") {
  return render(
    <MemoryRouter initialEntries={[`/invite/${token}`]}>
      <Routes>
        <Route path="/invite/:token" element={<AcceptInvitation />} />
        <Route path="/project-workspace" element={<p>Workspace home</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  auth.user = null;
  refreshWorkspaces.mockResolvedValue(undefined);
});

describe("Accept invitation", () => {
  it("shows the workspace, role and invited email to a visitor, and signs in back to the link", async () => {
    getInvitationByToken.mockResolvedValue({ data: invite(), error: null });
    openLink();
    expect(await screen.findByText("Lekki Towers JV")).toBeInTheDocument();
    expect(getInvitationByToken).toHaveBeenCalledWith("tok-123");
    expect(screen.getByText("Quantity Surveyor / QS")).toBeInTheDocument();
    expect(screen.getByText("ada@site.ng")).toBeInTheDocument();
    const signIn = screen.getByRole("link", { name: /Sign In to Accept/ });
    expect(signIn).toHaveAttribute("href", "/login?redirect=/invite/tok-123");
    expect(
      screen.queryByRole("button", { name: /Accept Invitation/ }),
    ).not.toBeInTheDocument();
  });

  it("explains a dead or expired link and offers a way back", async () => {
    getInvitationByToken.mockResolvedValue({
      data: null,
      error: "This invitation has expired",
    });
    openLink();
    expect(
      await screen.findByText("This invitation has expired"),
    ).toBeInTheDocument();
    expect(screen.getByText("Invitation Unavailable")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Return to Projects" }),
    ).toHaveAttribute("href", "/project-workspace");
  });

  it("a signed-in user joins, switches to the workspace and lands on it", async () => {
    auth.user = { id: "u1", email: "ada@site.ng" };
    getInvitationByToken.mockResolvedValue({ data: invite(), error: null });
    acceptInvitation.mockResolvedValue({
      success: true,
      workspaceId: "ws-9",
      error: null,
    });
    openLink();
    expect(await screen.findByText("ada@site.ng")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Accept Invitation/ }));
    expect(await screen.findByText("Workspace home")).toBeInTheDocument();
    expect(acceptInvitation).toHaveBeenCalledWith("tok-123");
    expect(refreshWorkspaces).toHaveBeenCalled();
    expect(switchWorkspace).toHaveBeenCalledWith("ws-9");
    expect(toast).toHaveBeenCalledWith(
      expect.objectContaining({
        variant: "success",
        message: "You have joined Lekki Towers JV.",
      }),
    );
  });

  it("still lands in the workspace when refreshing the workspace list fails", async () => {
    auth.user = { id: "u1", email: "ada@site.ng" };
    getInvitationByToken.mockResolvedValue({ data: invite(), error: null });
    acceptInvitation.mockResolvedValue({
      success: true,
      workspaceId: "ws-9",
      error: null,
    });
    refreshWorkspaces.mockRejectedValue(new Error("network"));
    openLink();
    fireEvent.click(
      await screen.findByRole("button", { name: /Accept Invitation/ }),
    );
    expect(await screen.findByText("Workspace home")).toBeInTheDocument();
    expect(switchWorkspace).toHaveBeenCalledWith("ws-9");
  });

  it("shows the refusal and stays put when accepting fails", async () => {
    auth.user = { id: "u1", email: "ada@site.ng" };
    getInvitationByToken.mockResolvedValue({ data: invite(), error: null });
    acceptInvitation.mockResolvedValue({
      success: false,
      error: "Already a member",
    });
    openLink();
    const button = await screen.findByRole("button", {
      name: /Accept Invitation/,
    });
    fireEvent.click(button);
    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith(
        expect.objectContaining({
          variant: "error",
          message: "Already a member",
        }),
      ),
    );
    expect(screen.queryByText("Workspace home")).not.toBeInTheDocument();
    expect(switchWorkspace).not.toHaveBeenCalled();
    await waitFor(() => expect(button).not.toBeDisabled());
  });

  it("a role this build does not know still renders the invitation", async () => {
    getInvitationByToken.mockResolvedValue({
      data: invite({ role: "site_engineer" }),
      error: null,
    });
    openLink();
    expect(await screen.findByText("site_engineer")).toBeInTheDocument();
    expect(screen.getByText("Lekki Towers JV")).toBeInTheDocument();
  });
});
