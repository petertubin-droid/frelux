import { useSeasonalDecor } from "@/lib/seasonal/seasonal-store";
import SeasonalParticles from "./SeasonalParticles";

/** Site-wide particle layer driven by the admin's seasonal settings. */
export default function SeasonalEffects() {
  const decor = useSeasonalDecor();
  return (
    <SeasonalParticles
      kind={decor.particles}
      count={decor.particleCount}
      speed={decor.speed}
      scope={decor.scope}
    />
  );
}
