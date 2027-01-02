/**
 * Behavioural tests for Pro Connect registration (/pro-connect/register): a
 * professional fills in their details, services and coverage, checks their
 * email and submits an ID, then lands on the confirmation. Existing pros edit
 * their profile in the same flow. The data layer is mocked; each test checks
 * what the professional sees and what is saved.
 */
import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";

const auth: { user: Record<string, unknown> | null; loading: boolean } = {
  user: null,
  loading: false,
};
const pc = {
  fetchCategories: vi.fn(),
  fetchServices: vi.fn(),
  fetchLocations: vi.fn(),
  createProProfile: vi.fn(),
  updateProProfile: vi.fn(),
  updateProfileServices: vi.fn(),
  updateProfileLocations: vi.fn(),
  getMyProProfile: vi.fn(),
  getMyProContactPhone: vi.fn(),
  getProProfileCoverageForEdit: vi.fn(),
  isSlugAvailable: vi.fn(),
  upgradeToProWorker: vi.fn(),
  getAccountType: vi.fn(),
};
const submitIdentityDocument = vi.fn();
const resendSignupConfirmation = vi.fn();
const fetchMyIdentityVerification = vi.fn();

vi.mock("@/lib/auth", () => ({ useAuth: () => auth }));
vi.mock("@/lib/pro-connect", () => ({
  ...Object.fromEntries(
    Object.keys({
      fetchCategories: 1, fetchServices: 1, fetchLocations: 1, createProProfile: 1,
      updateProProfile: 1, updateProfileServices: 1, updateProfileLocations: 1,
      getMyProProfile: 1, getMyProContactPhone: 1, getProProfileCoverageForEdit: 1,
      isSlugAvailable: 1, upgradeToProWorker: 1, getAccountType: 1,
    }).map((k) => [k, (...a: unknown[]) => (pc as Record<string, (...x: unknown[]) => unknown>)[k](...a)]),
  ),
  generateProSlug: (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
}));
vi.mock("@/lib/pro-connect-trades", () => ({
  buildTradeOptions: (cats: Array<{ id: string; name: string }>) =>
    cats.map((c) => ({ key: c.id, ids: [c.id], name: c.name })),
}));
vi.mock("@/lib/worker-channels", () => ({
  submitIdentityDocument: (...a: unknown[]) => submitIdentityDocument(...a),
}));
vi.mock("@/lib/email-verification", () => ({
  resendSignupConfirmation: (...a: unknown[]) => resendSignupConfirmation(...a),
  isEmailConfirmed: (u: { email_confirmed_at?: string } | null) => Boolean(u?.email_confirmed_at),
}));
vi.mock("@/lib/identity-verification", async (orig) => ({
  ...(await orig<object>()),
  fetchMyIdentityVerification: (...a: unknown[]) => fetchMyIdentityVerification(...a),
}));

const uploadProProfilePhoto = vi.fn(async (..._a: unknown[]) => "https://cdn.example.com/p/me.jpg");
vi.mock("@/lib/pro-profile-photo", async (orig) => ({
  ...(await orig<object>()),
  uploadProProfilePhoto: (...a: unknown[]) => uploadProProfilePhoto(...a),
}));

import ProConnectRegister from "@/pages/pro-connect/ProConnectRegister";

const categories = [
  { id: "c-paint", name: "Painter" },
  { id: "c-tile", name: "Tiler" },
];
const services = [
  { id: "s1", name: "Interior painting", category_id: "c-paint" },
  { id: "s2", name: "Floor tiling", category_id: "c-tile" },
];
const locations = [
  { id: "l1", state: "Lagos", city: "Ikeja", area: "Allen", country: "NG" },
  { id: "l2", state: "Abuja", city: "Garki", area: null, country: "NG" },
  { id: "l3", state: "Greater Accra", city: "Accra", area: null, country: "GH" },
];

function Where() {
  const l = useLocation();
  return <div data-testid="where">{l.pathname + l.search}</div>;
}
function open() {
  render(
    <MemoryRouter initialEntries={["/pro-connect/register"]}>
      <Routes>
        <Route path="/pro-connect/register" element={<ProConnectRegister />} />
        <Route path="*" element={<Where />} />
      </Routes>
    </MemoryRouter>,
  );
}
const click = (name: string | RegExp) =>
  fireEvent.click(screen.getByRole("button", { name }));
const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

async function fillStep1() {
  await screen.findByRole("option", { name: "Painter" });
  type("Display Name *", "Kemi Paints");
  fireEvent.change(screen.getByLabelText("Professional Category *"), {
    target: { value: "c-paint" },
  });
  fireEvent.change(screen.getByLabelText("Profile Photo *"), {
    target: { files: [new File(["x"], "me.jpg", { type: "image/jpeg" })] },
  });
  click("Continue");
}

describe("Pro Connect registration: what a professional sees", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    auth.user = { id: "u1", email: "kemi@example.com", email_confirmed_at: null };
    auth.loading = false;
    pc.fetchCategories.mockResolvedValue(categories);
    pc.fetchServices.mockResolvedValue(services);
    pc.fetchLocations.mockResolvedValue(locations);
    pc.getAccountType.mockResolvedValue("client");
    pc.getMyProProfile.mockResolvedValue(null);
    pc.isSlugAvailable.mockResolvedValue(true);
    pc.createProProfile.mockResolvedValue({ id: "p1" });
    pc.updateProProfile.mockResolvedValue(true);
    pc.updateProfileServices.mockResolvedValue(true);
    pc.updateProfileLocations.mockResolvedValue(true);
    pc.upgradeToProWorker.mockResolvedValue(true);
    fetchMyIdentityVerification.mockResolvedValue({ status: "none" });
    submitIdentityDocument.mockResolvedValue({ success: true, message: "ID received" });
    resendSignupConfirmation.mockResolvedValue({ success: true, message: "Email sent" });
  });

  it("sends a signed-out visitor to log in and come back", async () => {
    auth.user = null;
    open();
    expect((await screen.findByTestId("where")).textContent).toBe(
      "/login/?redirect=/pro-connect/register",
    );
  });

  it("starts a new professional with their email name filled in", async () => {
    open();
    expect(screen.getByRole("heading", { name: "Become a FRELUX Professional" })).toBeTruthy();
    expect((screen.getByLabelText("Display Name *") as HTMLInputElement).value).toBe("kemi");
  });

  it("requires a display name and a category before continuing", async () => {
    open();
    await screen.findByRole("option", { name: "Painter" });
    type("Display Name *", "  ");
    click("Continue");
    expect(screen.getByRole("alert").textContent).toBe("Display name is required");
    type("Display Name *", "Kemi");
    click("Continue");
    expect(screen.getByRole("alert").textContent).toBe("Please select a category");
    expect(pc.createProProfile).not.toHaveBeenCalled();
  });

  it("creates the profile with the details entered", async () => {
    open();
    await screen.findByRole("option", { name: "Painter" });
    type("Display Name *", "Kemi Paints");
    type("Business Name", "Kemi Ltd");
    fireEvent.change(screen.getByLabelText("Professional Category *"), { target: { value: "c-paint" } });
    type("Years of Experience", "7");
    type("Phone", "08030000000");
    const photo = new File(["x"], "me.jpg", { type: "image/jpeg" });
    fireEvent.change(screen.getByLabelText("Profile Photo *"), { target: { files: [photo] } });
    click("Continue");
    expect(await screen.findByText("Select Your Services")).toBeTruthy();
    // The compulsory photo goes to the profile that was just created.
    expect(uploadProProfilePhoto).toHaveBeenCalledWith("p1", photo);
    expect(pc.createProProfile).toHaveBeenCalledWith(
      expect.objectContaining({
        display_name: "Kemi Paints",
        business_name: "Kemi Ltd",
        category_id: "c-paint",
        slug: "kemi-paints",
        years_experience: 7,
        contact_phone: "08030000000",
        contact_phone_public: false,
      }),
    );
  });

  it("picks a different link when the profile address is taken", async () => {
    pc.isSlugAvailable.mockResolvedValue(false);
    open();
    await fillStep1();
    await screen.findByText("Select Your Services");
    const slug = pc.createProProfile.mock.calls[0][0].slug as string;
    expect(slug).toMatch(/^kemi-paints-\d{4}$/);
  });

  it("explains a failed profile creation and stays on the first step", async () => {
    pc.createProProfile.mockResolvedValue(null);
    open();
    await fillStep1();
    expect((await screen.findByRole("alert")).textContent).toBe(
      "Failed to create profile. Please try again.",
    );
    expect(screen.queryByText("Select Your Services")).toBeNull();
  });

  it("only offers services for the chosen category and saves the ones ticked", async () => {
    open();
    await fillStep1();
    await screen.findByText("Select Your Services");
    expect(screen.getByLabelText("Interior painting")).toBeTruthy();
    expect(screen.queryByLabelText("Floor tiling")).toBeNull();
    fireEvent.click(screen.getByLabelText("Interior painting"));
    click("Continue");
    await waitFor(() =>
      expect(pc.updateProfileServices).toHaveBeenCalledWith("p1", ["s1"]),
    );
  });

  it("explains when services could not be saved", async () => {
    pc.updateProfileServices.mockResolvedValue(false);
    open();
    await fillStep1();
    await screen.findByText("Select Your Services");
    click("Continue");
    expect((await screen.findByRole("alert")).textContent).toMatch(/couldn't save your selected services/);
  });

  it("saves coverage, availability and lists the profile", async () => {
    open();
    await fillStep1();
    await screen.findByText("Select Your Services");
    click("Continue");
    await screen.findByRole("button", { name: "Complete Profile" });
    expect(screen.getByText("Lagos")).toBeTruthy();
    expect(screen.queryByText("Greater Accra")).toBeNull();
    click("Allen, Ikeja");
    click("busy");
    fireEvent.change(screen.getByLabelText("Additional service area (city, region, or radius)"), {
      target: { value: "  Lekki  " },
    });
    click("Complete Profile");
    expect(await screen.findByText("Email Verification")).toBeTruthy();
    expect(pc.updateProfileLocations).toHaveBeenCalledWith("p1", ["l1"]);
    expect(pc.updateProProfile).toHaveBeenCalledWith("p1", {
      availability: "busy",
      country: "NG",
      service_area_text: "Lekki",
      is_profile_complete: true,
      is_listed: true,
    });
  });

  async function toEmailStep() {
    open();
    await fillStep1();
    await screen.findByText("Select Your Services");
    click("Continue");
    await screen.findByRole("button", { name: "Complete Profile" });
    click("Complete Profile");
    await screen.findByText("Email Verification");
  }

  it("shows the account email and resends the confirmation", async () => {
    await toEmailStep();
    expect(screen.getByText("kemi@example.com")).toBeTruthy();
    expect(screen.getByText(/Email not confirmed yet/)).toBeTruthy();
    click("Resend confirmation email");
    expect(await screen.findByText("Email sent")).toBeTruthy();
    expect(resendSignupConfirmation).toHaveBeenCalledWith("kemi@example.com");
  });

  it("rejects a NIN that is not 11 digits", async () => {
    await toEmailStep();
    click("Continue");
    fireEvent.change(screen.getByLabelText(/National Identification Number/), { target: { value: "12345" } });
    click("Submit ID for verification");
    expect(await screen.findByText("Enter your 11-digit National Identification Number")).toBeTruthy();
    expect(submitIdentityDocument).not.toHaveBeenCalled();
  });

  it("submits an ID, shows it as pending and upgrades the account", async () => {
    await toEmailStep();
    click("Continue");
    fireEvent.change(screen.getByLabelText(/National Identification Number/), { target: { value: "12345678901" } });
    click("Submit ID for verification");
    expect(await screen.findByTestId("identity-pending-panel")).toBeTruthy();
    expect(screen.getByText("ID received")).toBeTruthy();
    expect(submitIdentityDocument).toHaveBeenCalledWith("national_id", "12345678901", "u1");
    expect(pc.upgradeToProWorker).toHaveBeenCalled();
    click(/Skip for now/);
    expect(screen.getByText("Profile Created!")).toBeTruthy();
    expect(screen.getByText("Government ID submitted, pending admin verification")).toBeTruthy();
    expect(screen.getByRole("link", { name: "View My Profile" }).getAttribute("href")).toBe(
      "/pro-connect/kemi-paints/",
    );
  });

  it("shows why an ID submission failed and does not upgrade the account", async () => {
    submitIdentityDocument.mockResolvedValue({ success: false, message: "Document already used" });
    await toEmailStep();
    click("Continue");
    fireEvent.change(screen.getByLabelText("Document type *"), { target: { value: "international_passport" } });
    fireEvent.change(screen.getByLabelText(/Document number/), { target: { value: "A1234567" } });
    click("Submit ID for verification");
    expect(await screen.findByText(/Document already used|Identity document submission failed/)).toBeTruthy();
    expect(pc.upgradeToProWorker).not.toHaveBeenCalled();
  });

  it("lets a pro skip the ID and still see the unverified notice", async () => {
    await toEmailStep();
    click("Continue");
    click(/Skip for now/);
    expect(screen.getByText("Profile Created!")).toBeTruthy();
    expect(screen.queryByText("Government ID submitted, pending admin verification")).toBeNull();
    expect(screen.getByRole("link", { name: "Go to Dashboard" })).toBeTruthy();
  });

  it("loads an existing profile for editing and updates instead of creating", async () => {
    pc.getMyProProfile.mockResolvedValue({
      id: "p9", display_name: "Old Name", business_name: "", category_id: "c-tile",
      slug: "old-name", bio: "", years_experience: 3, contact_phone_public: true,
      country: "NG", service_area_text: "", website_url: "", availability: "available",
      profile_image_url: "https://cdn.example.com/p9/me.jpg",
    });
    pc.getMyProContactPhone.mockResolvedValue("0809");
    pc.getProProfileCoverageForEdit.mockResolvedValue({ ok: true, services: [{ service_id: "s2" }], locations: [] });
    open();
    expect(await screen.findByRole("heading", { name: "Edit Professional Profile" })).toBeTruthy();
    await waitFor(() => expect((screen.getByLabelText("Display Name *") as HTMLInputElement).value).toBe("Old Name"));
    type("Display Name *", "New Name");
    click("Continue");
    expect(await screen.findByText("Select Your Services")).toBeTruthy();
    expect(pc.createProProfile).not.toHaveBeenCalled();
    expect(pc.updateProProfile).toHaveBeenCalledWith("p9", expect.objectContaining({ display_name: "New Name", category_id: "c-tile" }));
    expect((screen.getByLabelText("Floor tiling") as HTMLInputElement).checked).toBe(true);
  });

  it("blocks editing when saved coverage could not be loaded", async () => {
    pc.getMyProProfile.mockResolvedValue({
      id: "p9", display_name: "Old Name", category_id: "c-tile", slug: "old-name",
      country: "NG", availability: "available",
    });
    pc.getMyProContactPhone.mockResolvedValue("");
    pc.getProProfileCoverageForEdit.mockResolvedValue({ ok: false });
    open();
    expect((await screen.findByRole("alert")).textContent).toMatch(/couldn't load your saved services/);
    click("Continue");
    expect(screen.getByRole("alert").textContent).toMatch(/could not be loaded/);
    expect(pc.updateProProfile).not.toHaveBeenCalled();
  });
});
