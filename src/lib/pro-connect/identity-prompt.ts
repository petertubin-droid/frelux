/**
 * When a pro worker is asked for the identity document that earns the badge.
 *
 * A pro worker may register without a NIN (only a client account must present
 * one at registration), and the badge is the reward for adding it later: an
 * administrator reviews the document and the profile becomes FRELUX Verified.
 * The prompt exists so that "later" is something the worker is actually told
 * about, once, instead of a badge they never learn how to earn.
 *
 * The prompt is deliberately quiet when there is nothing to ask: a verified
 * worker does not need it, and neither does one whose document is already with
 * an administrator for review.
 */
import type { DbProProfile } from "@/types/pro-connect";

/** Where the dashboard keeps the verification request form. */
export const IDENTITY_PROMPT_ANCHOR = "verification";

export function needsIdentityForVerifiedBadge(
  profile: Pick<DbProProfile, "identity_verified_at" | "verification_status"> | null | undefined,
): boolean {
  if (!profile) return false;
  if (profile.identity_verified_at) return false;
  // Already waiting on an administrator: asking again would read as a bug.
  if (profile.verification_status === "pending") return false;
  return true;
}

/** The one line the prompt leads with, so the copy is testable. */
export function identityPromptHeadline(): string {
  return "Add your NIN to earn the FRELUX Verified badge";
}

/** What happens after the document is submitted. */
export function identityPromptDetail(): string {
  return "A client account needs an identity document to register. A pro worker does not, so yours was left open: submit it here and an administrator reviews it. The FRELUX Verified badge appears on your profile and listings once it is approved.";
}
