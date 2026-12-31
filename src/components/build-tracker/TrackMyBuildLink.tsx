/**
 * A contextual pointer to Track My Build from a page where a visitor has just
 * worked out what a build should cost. A real link (not a button), and the
 * sentence comes from the same table the prerendered HTML uses.
 */
import { Link } from "react-router-dom";
import { Wallet } from "lucide-react";
import { useLanguage } from "@/lib/i18n";
import { trackText } from "@/lib/build-tracker/track-text";
import {
  TRACK_MY_BUILD_PATH,
  trackMyBuildLeadFor,
} from "../../../scripts/lib/track-my-build-links.mjs";

interface Props {
  /** The page this sits on, e.g. "/boq-generator" or "/building-types/3br-bungalow". */
  path: string;
  /** Label of the building type, for /building-types/:slug pages. */
  buildingTypeLabel?: string;
  className?: string;
}

export default function TrackMyBuildLink({
  path,
  buildingTypeLabel,
  className = "",
}: Props) {
  const { t } = useLanguage();
  const lead = trackMyBuildLeadFor(path, buildingTypeLabel);
  if (!lead) return null;
  return (
    <aside
      aria-label={trackText(t, "track.link.aside")}
      data-testid="track-my-build-link"
      className={`flex items-start gap-3 rounded-xl border border-border bg-card p-4 text-sm ${className}`}
    >
      <Wallet aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
      <p className="text-muted-foreground">
        {lead}{" "}
        <Link
          to={TRACK_MY_BUILD_PATH}
          className="font-semibold text-primary underline underline-offset-2 hover:opacity-80"
        >
          {trackText(t, "track.link.name")}
        </Link>
        .
      </p>
    </aside>
  );
}
