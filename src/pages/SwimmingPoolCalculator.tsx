import SpecialistToolPage, {
  num,
  req,
  type SpecialistToolConfig,
} from "@/components/tools/specialist/SpecialistToolPage";
import {
  calculateSwimmingPool,
  type PoolResult,
} from "@/lib/estimation/specialist/swimming-pool-engine";
import { parseList } from "@/lib/estimation/specialist/types";
import PoolSection from "@/components/tools/specialist/visuals/PoolSection";

export const SWIMMING_POOL_CONFIG: SpecialistToolConfig<PoolResult> = {
  route: "/swimming-pool-calculator",
  toolName: "Swimming Pool Calculator",
  fileSlug: "swimming-pool",
  defaults: {
    scalars: {
      lengthM: "10",
      widthM: "5",
      shallowDepthM: "1.0",
      deepDepthM: "2.0",
      freeboardM: "0.15",
      wallThicknessMm: "200",
      floorThicknessMm: "200",
      blindingMm: "50",
      workingSpaceM: "0.6",
      steelKgPerM3: "110",
      tileWastePercent: "10",
      copingWidthM: "0.3",
      turnoverHours: "6",
      filtrationRateM3PerHrM2: "35",
      maxSuctionVelocityMs: "1.5",
      maxReturnVelocityMs: "2.0",
      pipeBoresMm: "",
    },
    rows: {},
  },
  groups: [
    {
      key: "size",
      title: "Pool size",
      description:
        "A rectangular pool whose floor slopes evenly from the shallow end to the deep end. Depths are water depths.",
      fields: [
        { key: "lengthM", label: "Length", unit: "m" },
        { key: "widthM", label: "Width", unit: "m" },
        { key: "shallowDepthM", label: "Shallow end water depth", unit: "m" },
        { key: "deepDepthM", label: "Deep end water depth", unit: "m" },
        {
          key: "freeboardM",
          label: "Wall above the water line",
          unit: "m",
          help: "From the water line to the underside of the coping, typically 0.1 to 0.2 m.",
        },
      ],
    },
    {
      key: "shell",
      title: "Shell and finishes",
      fields: [
        { key: "wallThicknessMm", label: "Wall thickness", unit: "mm" },
        { key: "floorThicknessMm", label: "Floor thickness", unit: "mm" },
        { key: "blindingMm", label: "Blinding", unit: "mm" },
        {
          key: "workingSpaceM",
          label: "Working space round the shell",
          unit: "m",
        },
        {
          key: "steelKgPerM3",
          label: "Steel ratio",
          unit: "kg/m³",
          help: "Planning figure, often 90 to 130 kg/m³ for a pool shell. The engineer's schedule replaces it.",
        },
        { key: "tileWastePercent", label: "Tile waste", unit: "%" },
        { key: "copingWidthM", label: "Coping width", unit: "m" },
      ],
    },
    {
      key: "circulation",
      title: "Circulation",
      description:
        "Take the turnover time and filtration rate from your pool standard or the filter maker.",
      fields: [
        {
          key: "turnoverHours",
          label: "Turnover time",
          unit: "h",
          help: "Time to pass the whole pool through the filter. Domestic pools commonly 4 to 8 h, public pools shorter.",
        },
        {
          key: "filtrationRateM3PerHrM2",
          label: "Filtration rate",
          unit: "m³/h per m²",
          help: "High rate sand filters are often rated 30 to 50.",
        },
        {
          key: "maxSuctionVelocityMs",
          label: "Suction velocity limit",
          unit: "m/s",
        },
        {
          key: "maxReturnVelocityMs",
          label: "Return velocity limit",
          unit: "m/s",
        },
        {
          key: "pipeBoresMm",
          label: "Pipe bores on sale (optional)",
          unit: "mm",
          kind: "text",
          help: "Internal diameters, comma separated. Blank uses 40 to 150 mm.",
        },
      ],
    },
  ],
  compute: (v) => {
    const s = v.scalars;
    return calculateSwimmingPool({
      lengthM: req(s.lengthM),
      widthM: req(s.widthM),
      shallowDepthM: req(s.shallowDepthM),
      deepDepthM: req(s.deepDepthM),
      freeboardM: num(s.freeboardM),
      wallThicknessMm: num(s.wallThicknessMm),
      floorThicknessMm: num(s.floorThicknessMm),
      blindingMm: num(s.blindingMm),
      workingSpaceM: num(s.workingSpaceM),
      steelKgPerM3: num(s.steelKgPerM3),
      tileWastePercent: num(s.tileWastePercent),
      copingWidthM: num(s.copingWidthM),
      turnoverHours: req(s.turnoverHours),
      filtrationRateM3PerHrM2: req(s.filtrationRateM3PerHrM2),
      maxSuctionVelocityMs: num(s.maxSuctionVelocityMs),
      maxReturnVelocityMs: num(s.maxReturnVelocityMs),
      pipeBoresMm: s.pipeBoresMm?.trim()
        ? parseList(s.pipeBoresMm, [])
        : undefined,
    });
  },
  renderVisual: (v, result) => (
    <PoolSection
      lengthM={Number(v.scalars.lengthM)}
      shallowM={Number(v.scalars.shallowDepthM)}
      deepM={Number(v.scalars.deepDepthM)}
      freeboardM={Number(v.scalars.freeboardM)}
      wallMm={Number(v.scalars.wallThicknessMm)}
      floorMm={Number(v.scalars.floorThicknessMm)}
      volumeM3={result ? result.volumeM3 : null}
    />
  ),
  disclaimer:
    "Preliminary pool quantities and circulation sizing from the figures you enter. The shell is a water-retaining structure: an engineer designs its thickness and steel, and your pool standard governs turnover, depths and safety.",
  method:
    "Water volume is length × width × the average of the two depths. The floor is measured along its slope and the walls up to the coping. Shell concrete is the wall centreline × average wall height × thickness plus the sloped floor slab, and steel is that volume × the planning ratio. The dig adds the working space and goes down to the underside of the blinding. Pump flow is volume ÷ turnover time, filter area is flow ÷ filtration rate, and each pipe takes the smallest bore that keeps the velocity under its limit.",
  scopeNote:
    "Rectangular in-ground pools with one even floor slope. Freeform shapes, overflow and infinity edges, balance tanks, heating and dosing systems need a pool designer.",
};

export default function SwimmingPoolCalculator() {
  return <SpecialistToolPage config={SWIMMING_POOL_CONFIG} />;
}
