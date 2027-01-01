import { lazy, Suspense } from "react";
import { useSeasonalDecor } from "@/lib/seasonal/seasonal-store";

// The particle canvas is decoration, so it loads after first paint and only
// while a season with particles is running.
const SeasonalParticles = lazy(() => import("./SeasonalParticles"));

/** Site-wide particle layer driven by the admin's seasonal settings. */
export default function SeasonalEffects() {
  const decor = useSeasonalDecor();
  if (decor.particles === "none") return null;
  return (
    <Suspense fallback={null}>
      <SeasonalParticles
        kind={decor.particles}
        count={decor.particleCount}
        speed={decor.speed}
        scope={decor.scope}
      />
    </Suspense>
  );
}
