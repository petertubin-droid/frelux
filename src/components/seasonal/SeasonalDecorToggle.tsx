import { Snowflake } from "lucide-react";
import { isSeasonActive } from "@/lib/seasonal/seasonal-decor";
import {
  setSeasonalDismissed,
  useSeasonalState,
} from "@/lib/seasonal/seasonal-store";
import { classNames } from "@/lib/utils";

/**
 * Lets a visitor switch seasonal decorations off (or back on) for themselves.
 * Only shown while a season is running and the admin allows it.
 */
export default function SeasonalDecorToggle({
  className,
}: {
  className?: string;
}) {
  const { config, dismissed } = useSeasonalState();
  if (!config.allowVisitorDismiss || !isSeasonActive(config)) return null;
  return (
    <button
      type="button"
      onClick={() => setSeasonalDismissed(!dismissed)}
      aria-pressed={!dismissed}
      className={classNames(
        "inline-flex min-h-[44px] items-center gap-1.5 rounded-md text-sm underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        className,
      )}
    >
      <Snowflake aria-hidden="true" className="h-4 w-4" />
      {dismissed
        ? "Show seasonal decorations"
        : "Turn off seasonal decorations"}
    </button>
  );
}
