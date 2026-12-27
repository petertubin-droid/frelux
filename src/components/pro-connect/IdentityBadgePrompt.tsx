/**
 * The nudge that tells a pro worker how to earn the FRELUX Verified badge.
 *
 * It renders nothing when there is nothing to ask (see needsIdentityForVerifiedBadge),
 * and links to the verification request form already on the dashboard, so the
 * worker lands on the identity fields rather than on a second copy of them.
 */
import { ShieldCheck } from "lucide-react";
import type { DbProProfile } from "@/types/pro-connect";
import {
  IDENTITY_PROMPT_ANCHOR,
  identityPromptDetail,
  identityPromptHeadline,
  needsIdentityForVerifiedBadge,
} from "@/lib/pro-connect/identity-prompt";

export default function IdentityBadgePrompt({
  profile,
}: {
  profile: Pick<
    DbProProfile,
    "identity_verified_at" | "verification_status"
  > | null;
}) {
  if (!needsIdentityForVerifiedBadge(profile)) return null;

  return (
    <div
      data-testid="identity-badge-prompt"
      className="mb-6 flex flex-col gap-3 rounded-xl border border-blue-200 bg-blue-50/70 p-4 sm:flex-row sm:items-start dark:border-blue-500/20 dark:bg-blue-500/10"
    >
      <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-600/10 text-blue-700 dark:text-blue-300">
        <ShieldCheck className="h-5 w-5" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-foreground">
          {identityPromptHeadline()}
        </p>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          {identityPromptDetail()}
        </p>
      </div>
      <a
        href={`#${IDENTITY_PROMPT_ANCHOR}`}
        className="inline-flex shrink-0 items-center justify-center rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700"
      >
        Add my NIN
      </a>
    </div>
  );
}
