/**
 * The prompt that tells a pro worker how to earn the FRELUX Verified badge.
 *
 * A client account must present an identity document to register; a pro worker
 * may skip it. The badge is the reason not to skip it forever, so the dashboard
 * says so once, and stops saying it as soon as the document is verified or
 * already with an administrator.
 */
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";

import {
  identityPromptDetail,
  identityPromptHeadline,
  needsIdentityForVerifiedBadge,
} from "@/lib/pro-connect/identity-prompt";
import IdentityBadgePrompt from "./IdentityBadgePrompt";

const unverified = { identity_verified_at: null, verification_status: "unverified" };
const pending = { identity_verified_at: null, verification_status: "pending" };
const verified = {
  identity_verified_at: "2026-12-01T10:00:00Z",
  verification_status: "verified",
};

describe("needsIdentityForVerifiedBadge", () => {
  it("asks a worker who has not submitted an identity document", () => {
    expect(needsIdentityForVerifiedBadge(unverified as never)).toBe(true);
    expect(
      needsIdentityForVerifiedBadge({
        identity_verified_at: null,
        verification_status: "rejected",
      } as never),
    ).toBe(true);
  });

  it("stays quiet once the document is verified or under review", () => {
    expect(needsIdentityForVerifiedBadge(verified as never)).toBe(false);
    expect(needsIdentityForVerifiedBadge(pending as never)).toBe(false);
  });

  it("stays quiet when there is no profile at all", () => {
    expect(needsIdentityForVerifiedBadge(null)).toBe(false);
    expect(needsIdentityForVerifiedBadge(undefined)).toBe(false);
  });
});

describe("IdentityBadgePrompt", () => {
  it("names the badge and points at the verification form", () => {
    render(<IdentityBadgePrompt profile={unverified as never} />);
    expect(screen.getByText(identityPromptHeadline())).toBeTruthy();
    expect(screen.getByText(identityPromptDetail())).toBeTruthy();
    const link = screen.getByRole("link", { name: /add my nin/i });
    expect(link.getAttribute("href")).toBe("#verification");
  });

  it("renders nothing for a verified worker", () => {
    const { container } = render(<IdentityBadgePrompt profile={verified as never} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("renders nothing while a request is pending", () => {
    const { container } = render(<IdentityBadgePrompt profile={pending as never} />);
    expect(container).toBeEmptyDOMElement();
  });
});
