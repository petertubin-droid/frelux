/**
 * Behavioural tests for My Profile (/profile): a person edits their name and
 * phone, changes their photo, and checks their account and subscription.
 * Auth, credits, storage and the database are mocked; each test checks what
 * the person sees, what is saved and what is cleaned up.
 */
import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";

type Auth = {
  user: { id: string; email: string } | null;
  profile: Record<string, unknown> | null;
  loading: boolean;
  isPaid: boolean;
  paidStatus: Record<string, unknown> | null;
  refreshProfile: ReturnType<typeof vi.fn>;
};
let auth: Auth;
const toast = vi.fn();
const db = { update: vi.fn(), eq: vi.fn() };
const store = { upload: vi.fn(), remove: vi.fn(), getPublicUrl: vi.fn() };

vi.mock("@/lib/auth", () => ({ useAuth: () => auth }));
vi.mock("@/components/ui/Toast", () => ({ useToast: () => ({ toast }) }));
vi.mock("@/lib/seo", () => ({ useSeo: vi.fn() }));
vi.mock("@/lib/credits-context", () => ({ useCredits: () => ({ streak: { current_streak: 1 } }) }));
vi.mock("@/components/profile/ProfileCreditsWallet", () => ({ ProfileCreditsWallet: () => null }));
vi.mock("@/lib/supabase", () => ({
  supabase: {
    from: () => ({
      update: (values: unknown) => {
        db.update(values);
        return { eq: (...a: unknown[]) => db.eq(...a) };
      },
    }),
    storage: {
      from: () => ({
        upload: (...a: unknown[]) => store.upload(...a),
        remove: (...a: unknown[]) => store.remove(...a),
        getPublicUrl: (...a: unknown[]) => store.getPublicUrl(...a),
      }),
    },
  },
}));

import Profile from "@/pages/Profile";

const OLD_AVATAR = "https://cdn.test/storage/v1/object/public/avatars/u1/avatar-1.png";
function signedIn(profile: Record<string, unknown> = {}) {
  auth.user = { id: "u1", email: "ada@example.com" };
  auth.profile = {
    full_name: "Ada Obi",
    phone: "+234 801 234 5678",
    avatar_url: null,
    marketplace_id: "FRX-123",
    account_type: "client",
    created_at: "2026-01-15T00:00:00Z",
    ...profile,
  };
}
function Where() {
  return <div data-testid="where">{useLocation().pathname + useLocation().search}</div>;
}
function open() {
  render(
    <MemoryRouter initialEntries={["/profile"]}>
      <Routes>
        <Route path="/profile" element={<Profile />} />
        <Route path="*" element={<Where />} />
      </Routes>
    </MemoryRouter>,
  );
}
const nameBox = () => screen.getByLabelText(/full name/i) as HTMLInputElement;
const phoneBox = () => screen.getByLabelText(/phone number/i) as HTMLInputElement;
const saveBtn = () => screen.getByRole("button", { name: /save changes/i });
const pickPhoto = (file: File) =>
  fireEvent.change(screen.getByLabelText("Profile photo upload"), { target: { files: [file] } });
const png = (size = 1000) => {
  const f = new File(["x"], "me.PNG", { type: "image/png" });
  Object.defineProperty(f, "size", { value: size });
  return f;
};

beforeEach(() => {
  vi.clearAllMocks();
  auth = {
    user: null,
    profile: null,
    loading: false,
    isPaid: false,
    paidStatus: null,
    refreshProfile: vi.fn(async () => {}),
  };
  db.eq.mockResolvedValue({ error: null });
  store.upload.mockResolvedValue({ error: null });
  store.remove.mockResolvedValue({ error: null });
  store.getPublicUrl.mockImplementation((path: string) => ({
    data: { publicUrl: `https://cdn.test/storage/v1/object/public/avatars/${path}` },
  }));
});

describe("Profile: getting in", () => {
  it("shows a loading state while the account is being checked", () => {
    auth.loading = true;
    open();
    expect(screen.getByRole("status", { name: /loading profile/i })).toBeInTheDocument();
  });

  it("sends a guest to sign in and back to their profile", () => {
    open();
    fireEvent.click(screen.getByRole("link", { name: /sign in/i }));
    expect(screen.getByTestId("where")).toHaveTextContent("/login/?redirect=/profile");
  });
});

describe("Profile: editing details", () => {
  beforeEach(() => signedIn());

  it("shows the person's details, prefilled and ready to edit", () => {
    open();
    expect(screen.getByRole("heading", { name: "Ada Obi" })).toBeInTheDocument();
    expect(screen.getByText("FRX-123")).toBeInTheDocument();
    expect(nameBox().value).toBe("Ada Obi");
    expect(phoneBox().value).toBe("+234 801 234 5678");
    expect(screen.getByLabelText(/^email/i)).toBeDisabled();
    expect(saveBtn()).toBeDisabled();
    expect(saveBtn()).toHaveAttribute("title", "No changes to save");
  });

  it("saves trimmed changes, refreshes the account and confirms", async () => {
    open();
    fireEvent.change(nameBox(), { target: { value: "  Ada N. Obi  " } });
    fireEvent.change(phoneBox(), { target: { value: " +234 809 000 1111 " } });
    expect(screen.getByText("Unsaved changes")).toBeInTheDocument();
    fireEvent.click(saveBtn());
    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith(expect.objectContaining({ type: "success", title: "Profile updated" })),
    );
    expect(db.update).toHaveBeenCalledWith({ full_name: "Ada N. Obi", phone: "+234 809 000 1111" });
    expect(db.eq).toHaveBeenCalledWith("id", "u1");
    expect(auth.refreshProfile).toHaveBeenCalled();
  });

  it("will not save an invalid name or phone", () => {
    open();
    fireEvent.change(nameBox(), { target: { value: "A" } });
    fireEvent.blur(nameBox());
    expect(screen.getByText("Full name must be at least 2 characters.")).toBeInTheDocument();
    expect(saveBtn()).toBeDisabled();
    fireEvent.change(nameBox(), { target: { value: "Ada" } });
    fireEvent.change(phoneBox(), { target: { value: "call me" } });
    fireEvent.blur(phoneBox());
    expect(screen.getByText(/enter a valid international phone number/i)).toBeInTheDocument();
    expect(saveBtn()).toHaveAttribute("title", "Please fix validation errors before saving");
    fireEvent.click(saveBtn());
    expect(db.update).not.toHaveBeenCalled();
  });

  it("lets a person clear their phone number", async () => {
    open();
    fireEvent.change(phoneBox(), { target: { value: "" } });
    fireEvent.click(saveBtn());
    await waitFor(() => expect(db.update).toHaveBeenCalledWith({ full_name: "Ada Obi", phone: "" }));
  });

  it("explains why a save failed, using the database's own reason", async () => {
    // Supabase returns errors as plain objects, not Error instances.
    db.eq.mockResolvedValue({ error: { message: "Phone number already in use", code: "23505" } });
    open();
    fireEvent.change(nameBox(), { target: { value: "Ada Obi-Eze" } });
    fireEvent.click(saveBtn());
    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith(
        expect.objectContaining({ type: "error", title: "Failed to save", message: "Phone number already in use" }),
      ),
    );
    expect(auth.refreshProfile).not.toHaveBeenCalled();
    // The edit is kept so the person can try again.
    expect(nameBox().value).toBe("Ada Obi-Eze");
    expect(saveBtn()).toBeEnabled();
  });
});

describe("Profile: changing the photo", () => {
  beforeEach(() => signedIn({ avatar_url: OLD_AVATAR }));

  it("uploads the new photo, points the profile at it and removes the old one", async () => {
    open();
    pickPhoto(png());
    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith(expect.objectContaining({ type: "success", title: "Photo updated" })),
    );
    const [path, , opts] = store.upload.mock.calls[0];
    expect(path).toMatch(/^u1\/avatar-\d+\.png$/);
    expect(opts).toEqual({ contentType: "image/png", upsert: true });
    expect(db.update).toHaveBeenCalledWith({
      avatar_url: `https://cdn.test/storage/v1/object/public/avatars/${path}`,
    });
    expect(store.remove).toHaveBeenCalledWith(["u1/avatar-1.png"]);
    expect(auth.refreshProfile).toHaveBeenCalled();
  });

  it("rejects the wrong file type or an oversized photo before uploading", () => {
    open();
    pickPhoto(new File(["x"], "doc.pdf", { type: "application/pdf" }));
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: "Invalid file format" }));
    pickPhoto(png(6 * 1024 * 1024));
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: "File too large" }));
    expect(store.upload).not.toHaveBeenCalled();
  });

  it("reports an upload failure and keeps the old photo", async () => {
    store.upload.mockResolvedValue({ error: { message: "Bucket quota exceeded" } });
    open();
    pickPhoto(png());
    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith(
        expect.objectContaining({ type: "error", title: "Upload failed", message: "Bucket quota exceeded" }),
      ),
    );
    expect(db.update).not.toHaveBeenCalled();
    expect(store.remove).not.toHaveBeenCalled();
  });

  it("removes the just-uploaded file when the profile cannot be updated", async () => {
    db.eq.mockResolvedValue({ error: { message: "permission denied" } });
    open();
    pickPhoto(png());
    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith(expect.objectContaining({ type: "error", title: "Upload failed" })),
    );
    const [path] = store.upload.mock.calls[0];
    // The new file is cleaned up; the photo still in use is left alone.
    expect(store.remove).toHaveBeenCalledWith([path]);
    expect(store.remove).not.toHaveBeenCalledWith(["u1/avatar-1.png"]);
  });

  it("still confirms the new photo when tidying up the old one fails", async () => {
    store.remove.mockRejectedValue(new Error("network down"));
    open();
    pickPhoto(png());
    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith(expect.objectContaining({ type: "success", title: "Photo updated" })),
    );
    expect(toast).not.toHaveBeenCalledWith(expect.objectContaining({ title: "Upload failed" }));
    expect(auth.refreshProfile).toHaveBeenCalled();
  });
});

describe("Profile: account and subscription", () => {
  beforeEach(() => signedIn({ account_type: "pro_worker" }));

  it("shows an active paid plan with its renewal date", () => {
    auth.isPaid = true;
    auth.paidStatus = { plan: "pro", paid_until: "2027-03-01T00:00:00Z", is_paid: true };
    open();
    expect(screen.getByText(/pro · Active/)).toBeInTheDocument();
    expect(screen.getByText(/Renews \/ expires on/)).toBeInTheDocument();
    expect(screen.getAllByText(/pro worker/i).length).toBeGreaterThan(0);
  });

  it("shows an expired plan", () => {
    auth.paidStatus = { plan: "premium", paid_until: "2026-06-01T00:00:00Z", is_paid: true };
    open();
    expect(screen.getByText(/premium · Expired/)).toBeInTheDocument();
  });

  it("offers a free member an upgrade", () => {
    open();
    expect(screen.getByText("Free Plan")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("link", { name: /upgrade/i }));
    expect(screen.getByTestId("where")).toHaveTextContent(/\/pricing\/?$/);
  });
});
