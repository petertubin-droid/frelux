import SpecialistToolPage, {
  bool,
  num,
  req,
  type SpecialistToolConfig,
} from "@/components/tools/specialist/SpecialistToolPage";
import {
  calculateCoolingLoad,
  type CoolingResult,
  type GlassOrientation,
} from "@/lib/estimation/specialist/cooling-load-engine";
import { parseList } from "@/lib/estimation/specialist/types";

const ORIENTATIONS = [
  { value: "west", label: "West" },
  { value: "east", label: "East" },
  { value: "equator", label: "Facing the equator" },
  { value: "pole", label: "Facing the pole" },
  { value: "none", label: "No window" },
];

const BREAKDOWN_LABELS: Record<string, string> = {
  walls: "Walls",
  roof: "Roof",
  glassConduction: "Glass conduction",
  solar: "Sun through glass",
  airSensible: "Outdoor air (heat)",
  people: "People (heat)",
  lighting: "Lighting",
  equipment: "Equipment",
  airLatent: "Outdoor air (moisture)",
  peopleLatent: "People (moisture)",
};

export const COOLING_LOAD_CONFIG: SpecialistToolConfig<CoolingResult> = {
  route: "/air-conditioning-load-calculator",
  toolName: "Air Conditioning Load Calculator",
  fileSlug: "air-conditioning-load",
  defaults: {
    scalars: {
      // Local climate figures: blank until the visitor enters them.
      outdoorDesignC: "",
      outdoorMoistureGPerKg: "",
      indoorDesignC: "24",
      indoorMoistureGPerKg: "9.3",
      wallU: "2.0",
      roofU: "1.0",
      glassU: "5.8",
      glassShgc: "0.7",
      airChangesPerHour: "0.5",
      ventilationLsPerPerson: "7.5",
      lightingWPerM2: "8",
      safetyPercent: "10",
      cop: "3.2",
      unitSizesBtu: "",
    },
    rows: {
      rooms: [
        {
          label: "Living room",
          floorAreaM2: "24",
          ceilingHeightM: "3",
          exposedWallLengthM: "10",
          windowAreaM2: "4",
          windowOrientation: "west",
          shadingFactor: "0.7",
          roofExposed: "true",
          occupants: "4",
          equipmentW: "300",
        },
        {
          label: "Bedroom",
          floorAreaM2: "14",
          ceilingHeightM: "3",
          exposedWallLengthM: "7",
          windowAreaM2: "2",
          windowOrientation: "east",
          shadingFactor: "0.7",
          roofExposed: "true",
          occupants: "2",
          equipmentW: "100",
        },
      ],
    },
  },
  groups: [
    {
      key: "climate",
      title: "Design climate",
      description:
        "Take both outdoor figures from local climate data for the design condition your code or engineer uses, such as the 1% cooling design day.",
      fields: [
        {
          key: "outdoorDesignC",
          label: "Outdoor design temperature",
          unit: "°C",
          help: "Dry bulb at the cooling design condition. There is no global default.",
          siteData: true,
        },
        {
          key: "outdoorMoistureGPerKg",
          label: "Outdoor moisture content",
          unit: "g/kg",
          help: "Humid tropics about 18 to 22, hot dry climates about 6 to 10.",
          siteData: true,
        },
        { key: "indoorDesignC", label: "Indoor setpoint", unit: "°C" },
        {
          key: "indoorMoistureGPerKg",
          label: "Indoor moisture content",
          unit: "g/kg",
          help: "9.3 g/kg is about 50% relative humidity at 24 °C.",
        },
      ],
    },
    {
      key: "rooms",
      title: "Rooms to cool",
      description:
        "One row per room with its own indoor unit. Exposed wall is the outside wall length.",
      repeat: {
        itemLabel: "Room",
        defaults: {
          label: "",
          floorAreaM2: "12",
          ceilingHeightM: "2.7",
          exposedWallLengthM: "4",
          windowAreaM2: "1.5",
          windowOrientation: "equator",
          shadingFactor: "1",
          roofExposed: "false",
          occupants: "2",
          equipmentW: "100",
        },
      },
      fields: [
        { key: "label", label: "Room", kind: "text" },
        { key: "floorAreaM2", label: "Floor area", unit: "m²" },
        { key: "ceilingHeightM", label: "Ceiling height", unit: "m" },
        { key: "exposedWallLengthM", label: "Exposed wall length", unit: "m" },
        { key: "windowAreaM2", label: "Window area", unit: "m²" },
        {
          key: "windowOrientation",
          label: "Windows face",
          kind: "select",
          options: ORIENTATIONS,
        },
        {
          key: "shadingFactor",
          label: "Shading factor",
          help: "1 = full sun, 0.7 = blinds, 0.5 = deep overhang",
        },
        {
          key: "roofExposed",
          label: "Roof directly above",
          kind: "checkbox",
        },
        { key: "occupants", label: "People at peak" },
        {
          key: "equipmentW",
          label: "Equipment",
          unit: "W",
          help: "TV about 100 W, desktop PC about 150 W, fridge about 150 W",
        },
      ],
    },
    {
      key: "fabric",
      title: "Building fabric and air",
      fields: [
        {
          key: "wallU",
          label: "Wall U-value",
          unit: "W/m²K",
          help: "Rendered sandcrete or hollow block about 2.0 to 2.8, insulated cavity about 0.3",
        },
        {
          key: "roofU",
          label: "Roof and ceiling U-value",
          unit: "W/m²K",
          help: "Metal roof over a POP ceiling about 1.0 to 2.0, insulated about 0.3",
        },
        {
          key: "glassU",
          label: "Glass U-value",
          unit: "W/m²K",
          help: "Single glazing 5.8, double about 2.8",
        },
        {
          key: "glassShgc",
          label: "Glass solar heat gain coefficient",
          help: "Clear single 0.8, tinted about 0.5, reflective about 0.3",
        },
        { key: "airChangesPerHour", label: "Air leakage", unit: "ACH" },
        {
          key: "ventilationLsPerPerson",
          label: "Fresh air per person",
          unit: "L/s",
        },
        { key: "lightingWPerM2", label: "Lighting", unit: "W/m²" },
      ],
    },
    {
      key: "equipment",
      title: "Unit selection",
      fields: [
        { key: "safetyPercent", label: "Safety margin", unit: "%" },
        {
          key: "cop",
          label: "Unit COP",
          help: "Non-inverter about 2.8, inverter about 3.5 to 4.5. Cooling kW ÷ COP = electrical kW.",
        },
        {
          key: "unitSizesBtu",
          label: "Unit sizes on sale (optional)",
          unit: "BTU/h",
          kind: "text",
          help: "Comma separated. Blank uses 9,000 to 60,000 BTU/h.",
        },
      ],
    },
  ],
  compute: (v) => {
    const s = v.scalars;
    return calculateCoolingLoad({
      rooms: (v.rows.rooms ?? []).map((r) => ({
        label: r.label,
        floorAreaM2: req(r.floorAreaM2),
        ceilingHeightM: req(r.ceilingHeightM),
        exposedWallLengthM: req(r.exposedWallLengthM),
        windowAreaM2: req(r.windowAreaM2),
        windowOrientation: (r.windowOrientation || "none") as GlassOrientation,
        shadingFactor: req(r.shadingFactor),
        roofExposed: bool(r.roofExposed),
        occupants: req(r.occupants),
        equipmentW: req(r.equipmentW),
      })),
      outdoorDesignC: req(s.outdoorDesignC),
      outdoorMoistureGPerKg: req(s.outdoorMoistureGPerKg),
      indoorDesignC: num(s.indoorDesignC),
      indoorMoistureGPerKg: num(s.indoorMoistureGPerKg),
      wallU: num(s.wallU),
      roofU: num(s.roofU),
      glassU: num(s.glassU),
      glassShgc: num(s.glassShgc),
      airChangesPerHour: num(s.airChangesPerHour),
      ventilationLsPerPerson: num(s.ventilationLsPerPerson),
      lightingWPerM2: num(s.lightingWPerM2),
      safetyFactor:
        num(s.safetyPercent) === undefined
          ? undefined
          : (num(s.safetyPercent) as number) / 100,
      cop: num(s.cop),
      unitSizesBtu: s.unitSizesBtu?.trim()
        ? parseList(s.unitSizesBtu, [])
        : undefined,
    });
  },
  renderDetail: (result) => (
    <div className="overflow-x-auto">
      <table className="w-full text-xs">
        <caption className="mb-1 text-left text-sm font-semibold">
          Where the heat comes from, W
        </caption>
        <thead>
          <tr className="text-left text-muted-foreground">
            <th className="py-1">Source</th>
            {result.rooms.map((r) => (
              <th key={r.label}>{r.label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Object.entries(BREAKDOWN_LABELS).map(([key, label]) => (
            <tr key={key} className="border-t border-border/50">
              <td className="py-1">{label}</td>
              {result.rooms.map((r) => (
                <td key={r.label}>{r.breakdown[key] ?? 0}</td>
              ))}
            </tr>
          ))}
          <tr className="border-t border-border font-semibold">
            <td className="py-1">Total with margin</td>
            {result.rooms.map((r) => (
              <td key={r.label}>
                {r.totalW} W · {r.btuPerHour} BTU/h
              </td>
            ))}
          </tr>
          <tr className="border-t border-border/50">
            <td className="py-1">Unit to buy, as shops label it</td>
            {result.rooms.map((r) => (
              <td key={r.label}>
                {r.unitBtu?.toLocaleString("en-US")} BTU/h · {r.hp} HP
              </td>
            ))}
          </tr>
        </tbody>
      </table>
    </div>
  ),
  disclaimer:
    "Preliminary cooling load from the climate and building figures you enter, for choosing split units. A mechanical engineer's load calculation governs ducted, central and commercial systems.",
  method:
    "A peak hour heat balance in the spirit of the ASHRAE residential load method. Walls, roof and glass conduct U × area × temperature difference, with a sol-air allowance for sun on walls (5 K) and an exposed roof (15 K). Sun through glass is area × peak irradiance for the orientation × SHGC × shading. Outdoor air from leakage and fresh air adds 1.23 × L/s × ΔT of heat and 3.01 × L/s × moisture difference in g/kg. People, lighting and equipment are added, then the safety margin, and each room is rounded up to the next unit size on sale. Electrical input is cooling kW ÷ COP.",
  scopeNote:
    "Room by room peak loads for split and multi-split units. Hourly simulation, diversity across rooms, duct design and commercial ventilation rates need a mechanical engineer.",
};

/**
 * Figures for tests and worked examples only (a humid tropical design day).
 * They are not a design basis anywhere and are never loaded into the form.
 */
export const COOLING_EXAMPLE_SITE_DATA = {
  outdoorDesignC: "35",
  outdoorMoistureGPerKg: "20",
} as const;

export default function AirConditioningLoad() {
  return <SpecialistToolPage config={COOLING_LOAD_CONFIG} />;
}
