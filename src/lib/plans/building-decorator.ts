/**
 * Real-world Building Decorator catalog & state for the 3D Plan Studio.
 *
 * Feeds the 3D takeoff view with complete architectural exterior, interior,
 * roofing, fenestration, porch, balustrade, and compound finishes so users
 * can design a takeoff to look like a real building rather than a plain box.
 *
 * Everything here is purely presentational finish selection and produces a
 * shareable Finish Schedule. Structural quantities and base BOQ costs stay
 * strictly derived from the drawn plan with zero double-pricing.
 */
import {
  DESIGN_STYLES,
  designStyleOf,
  type DesignStyle,
  type DesignStyleKey,
  type WallCladding,
} from "./compound-scene";

export type DecoratorPresetKey =
  | DesignStyleKey
  | "nigerian-duplex"
  | "abuja-stone-parapet"
  | "savannah-bungalow"
  | "coastal-white-villa"
  | "neoclassical-estate"
  | "industrial-loft";

export type RoofFinishMaterial =
  | "clay-tile"
  | "standing-seam"
  | "long-span-aluminum"
  | "asphalt-shingle"
  | "concrete-deck";

export type GlassTintKey =
  | "clear-sky"
  | "smoked-bronze"
  | "solar-grey"
  | "blue-reflective"
  | "frosted-privacy";

export type RailingStyleKey =
  | "frameless-glass"
  | "matte-black-steel"
  | "bronze-cable"
  | "white-iron"
  | "timber-slat";

export type ColumnFinishKey =
  "match-wall" | "stone-clad" | "matte-steel" | "warm-timber" | "fluted-white";

export type DriveSurface = "interlock" | "paving" | "concrete";
export type TreeStyle = "round" | "palm" | "cypress";

export interface FinishSwatch {
  key: string;
  label: string;
  hex: number;
  roughness?: number;
  metalness?: number;
  opacity?: number;
}

export interface BuildingDecoration {
  presetKey: DecoratorPresetKey;
  // Exterior walls & base
  wallMaterial: WallCladding;
  wallColor: number;
  accentColor: number;
  sillColor: number;
  plinthColor: number;
  plinthMaterial: WallCladding;
  columnFinish: ColumnFinishKey;
  columnColor: number;
  // Roof, eaves, soffit & rainwater trim
  roofMaterial: RoofFinishMaterial;
  roofColor: number;
  ridgeCapColor: number;
  fasciaColor: number;
  gutterColor: number;
  soffitColor: number;
  // Windows, glazing & entry doors
  frameColor: number;
  glassTint: GlassTintKey;
  doorColor: number;
  // Porch, veranda, balcony & stairs
  railingStyle: RailingStyleKey;
  railingColor: number;
  stepColor: number;
  // Interior floor finishes (visible in Cutaway & Top views)
  livingFloorColor: number;
  wetFloorColor: number;
  // Compound & landscaping
  fenceMaterial: WallCladding;
  fenceColor: number;
  driveSurface: DriveSurface;
  pavingColor: number;
  treeStyle: TreeStyle;
  carColor: number;
  // Architectural night / soffit lighting accent
  exteriorLights: boolean;
}

export interface DecoratorPreset {
  key: DecoratorPresetKey;
  label: string;
  region: string;
  summary: string;
  decoration: Omit<BuildingDecoration, "presetKey">;
}

export const WALL_COLOR_SWATCHES: readonly FinishSwatch[] = [
  { key: "crisp-white", label: "Crisp white", hex: 0xf5f5f2 },
  { key: "warm-ivory", label: "Warm ivory", hex: 0xf2ece0 },
  { key: "greige", label: "Architectural greige", hex: 0xd8d2c7 },
  { key: "sand-beige", label: "Warm sand", hex: 0xe6d6bc },
  { key: "linen-cream", label: "Linen cream", hex: 0xebe3d5 },
  { key: "sage-olive", label: "Sage olive", hex: 0xaab39e },
  { key: "terracotta-wash", label: "Terracotta clay", hex: 0xc97b5d },
  { key: "charcoal-slate", label: "Charcoal slate", hex: 0x4b5057 },
  { key: "graphite-dark", label: "Deep graphite", hex: 0x32363b },
  { key: "cladding-natural", label: "Natural material tone", hex: 0xffffff },
];

export const ACCENT_COLOR_SWATCHES: readonly FinishSwatch[] = [
  { key: "charcoal", label: "Charcoal", hex: 0x2f3337 },
  { key: "warm-timber", label: "Cedar timber", hex: 0x8a5a36 },
  { key: "brass-gold", label: "Brushed brass", hex: 0xb08d57 },
  { key: "bronze", label: "Dark bronze", hex: 0x5b4636 },
  { key: "terracotta", label: "Terracotta", hex: 0xc0764f },
  { key: "stone-cream", label: "Limestone cream", hex: 0xd8cbb4 },
  { key: "slate-grey", label: "Slate grey", hex: 0x59626b },
  { key: "matte-black", label: "Matte black", hex: 0x181a1d },
];

export const PLINTH_COLOR_SWATCHES: readonly FinishSwatch[] = [
  { key: "concrete-grey", label: "Concrete grey", hex: 0x8d8f91 },
  { key: "dark-slate", label: "Dark slate", hex: 0x454a50 },
  { key: "charcoal-band", label: "Charcoal band", hex: 0x2e3136 },
  { key: "warm-sandstone", label: "Warm sandstone", hex: 0xb8a384 },
  { key: "split-stone", label: "Split-face stone", hex: 0x9c9284 },
  { key: "earth-brick", label: "Burnt brick", hex: 0x8c523c },
];

export const ROOF_MATERIAL_OPTIONS: readonly {
  key: RoofFinishMaterial;
  label: string;
  roughness: number;
  metalness: number;
  bumpScale: number;
}[] = [
  {
    key: "clay-tile",
    label: "Clay tile",
    roughness: 0.72,
    metalness: 0.04,
    bumpScale: 0.055,
  },
  {
    key: "standing-seam",
    label: "Standing seam",
    roughness: 0.36,
    metalness: 0.65,
    bumpScale: 0.032,
  },
  {
    key: "long-span-aluminum",
    label: "Long-span aluminium",
    roughness: 0.42,
    metalness: 0.52,
    bumpScale: 0.04,
  },
  {
    key: "asphalt-shingle",
    label: "Slate shingle",
    roughness: 0.84,
    metalness: 0.05,
    bumpScale: 0.048,
  },
  {
    key: "concrete-deck",
    label: "Concrete deck",
    roughness: 0.88,
    metalness: 0.04,
    bumpScale: 0.018,
  },
];

export const ROOF_COLOR_SWATCHES: readonly FinishSwatch[] = [
  { key: "charcoal", label: "Charcoal slate", hex: 0x3b4046 },
  { key: "terracotta", label: "Terracotta red", hex: 0xa9573a },
  { key: "midnight", label: "Midnight black", hex: 0x222529 },
  { key: "bronze-brown", label: "Espresso bronze", hex: 0x563f32 },
  { key: "forest-green", label: "Deep forest", hex: 0x2f4d3b },
  { key: "royal-navy", label: "Slate navy", hex: 0x2c3d56 },
  { key: "zinc-silver", label: "Zinc silver", hex: 0x8a929a },
  { key: "stone-taupe", label: "Warm taupe", hex: 0x6e6257 },
];

export const SOFFIT_COLOR_SWATCHES: readonly FinishSwatch[] = [
  { key: "white-pvc", label: "White PVC", hex: 0xf6f4ef },
  { key: "cedar-wood", label: "Warm cedar wood", hex: 0x9e6b3f },
  { key: "dark-walnut", label: "Dark walnut WPC", hex: 0x5a3a24 },
  { key: "concrete-pale", label: "Painted concrete", hex: 0xdcd7ce },
  { key: "charcoal", label: "Charcoal matte", hex: 0x35393e },
];

export const FRAME_COLOR_SWATCHES: readonly FinishSwatch[] = [
  { key: "matte-black", label: "Matte black", hex: 0x1f2326 },
  { key: "dark-bronze", label: "Dark bronze", hex: 0x4b3a2c },
  { key: "crisp-white", label: "Crisp white", hex: 0xf4f1ea },
  { key: "anthracite", label: "Anthracite grey", hex: 0x3d434a },
  { key: "natural-oak", label: "Natural oak", hex: 0x8f6239 },
  { key: "olive-sage", label: "Olive sage", hex: 0x56624a },
];

export const GLASS_TINT_SWATCHES: readonly FinishSwatch[] = [
  {
    key: "clear-sky",
    label: "Clear sky",
    hex: 0xbfd9e8,
    opacity: 0.36,
    roughness: 0.06,
  },
  {
    key: "smoked-bronze",
    label: "Smoked bronze",
    hex: 0x6c5949,
    opacity: 0.56,
    roughness: 0.08,
  },
  {
    key: "solar-grey",
    label: "Solar grey",
    hex: 0x56606a,
    opacity: 0.58,
    roughness: 0.07,
  },
  {
    key: "blue-reflective",
    label: "Blue reflective",
    hex: 0x4a7ea1,
    opacity: 0.54,
    roughness: 0.04,
  },
  {
    key: "frosted-privacy",
    label: "Frosted privacy",
    hex: 0xdde5ea,
    opacity: 0.72,
    roughness: 0.42,
  },
];

export const DOOR_COLOR_SWATCHES: readonly FinishSwatch[] = [
  { key: "walnut", label: "Walnut timber", hex: 0x6a4428 },
  { key: "natural-oak", label: "Natural oak", hex: 0x9c6e44 },
  { key: "matte-black", label: "Matte black", hex: 0x1d1f22 },
  { key: "charcoal-steel", label: "Charcoal steel", hex: 0x3a3f44 },
  { key: "navy-blue", label: "Heritage navy", hex: 0x24324a },
  { key: "deep-burgundy", label: "Deep burgundy", hex: 0x64242b },
  { key: "sage-green", label: "Sage green", hex: 0x4e6350 },
];

export const RAILING_STYLES: readonly {
  key: RailingStyleKey;
  label: string;
  color: number;
  roughness: number;
  metalness: number;
  opacity: number;
}[] = [
  {
    key: "frameless-glass",
    label: "Frameless glass",
    color: 0xbdd7e6,
    roughness: 0.08,
    metalness: 0.15,
    opacity: 0.48,
  },
  {
    key: "matte-black-steel",
    label: "Black steel",
    color: 0x22262b,
    roughness: 0.42,
    metalness: 0.75,
    opacity: 1,
  },
  {
    key: "bronze-cable",
    label: "Bronze rail",
    color: 0x5e4736,
    roughness: 0.38,
    metalness: 0.68,
    opacity: 1,
  },
  {
    key: "white-iron",
    label: "White iron",
    color: 0xf1efe9,
    roughness: 0.52,
    metalness: 0.35,
    opacity: 1,
  },
  {
    key: "timber-slat",
    label: "Timber slat",
    color: 0x875834,
    roughness: 0.76,
    metalness: 0.04,
    opacity: 1,
  },
];

export const COLUMN_FINISH_OPTIONS: readonly {
  key: ColumnFinishKey;
  label: string;
  color: number;
}[] = [
  { key: "match-wall", label: "Match wall", color: 0xefebe4 },
  { key: "stone-clad", label: "Stone clad", color: 0xb4aa99 },
  { key: "matte-steel", label: "Dark steel", color: 0x2b3036 },
  { key: "warm-timber", label: "Warm timber", color: 0x8b5d38 },
  { key: "fluted-white", label: "Fluted white", color: 0xf8f6f2 },
];

export const STEP_FINISH_SWATCHES: readonly FinishSwatch[] = [
  { key: "terrazzo-grey", label: "Terrazzo grey", hex: 0xbdb7ad },
  { key: "travertine", label: "Travertine beige", hex: 0xd4c3a5 },
  { key: "granite-dark", label: "Dark granite", hex: 0x4f5256 },
  { key: "terracotta-quarry", label: "Quarry tile", hex: 0xa45d43 },
  { key: "decking-timber", label: "Timber deck", hex: 0x865734 },
];

export const INTERIOR_FLOOR_SWATCHES: readonly FinishSwatch[] = [
  { key: "porcelain-marble", label: "Porcelain marble", hex: 0xedeae4 },
  { key: "warm-oak", label: "Warm oak", hex: 0xb5895e },
  { key: "terracotta-floor", label: "Terracotta tile", hex: 0xb97856 },
  { key: "polished-concrete", label: "Polished concrete", hex: 0xa5a7a9 },
  { key: "sand-ceramic", label: "Neutral ceramic", hex: 0xd7ccb8 },
  { key: "slate-dark", label: "Charcoal slate", hex: 0x5c6066 },
];

export const CLADDING_OPTIONS: readonly {
  key: WallCladding;
  label: string;
}[] = [
  { key: "plaster", label: "Smooth plaster" },
  { key: "brick", label: "Facing brick" },
  { key: "stone", label: "Natural stone" },
  { key: "cladding", label: "Timber cladding" },
];

export const DRIVE_OPTIONS: readonly {
  key: DriveSurface;
  label: string;
}[] = [
  { key: "interlock", label: "Interlock pavers" },
  { key: "paving", label: "Concrete pavers" },
  { key: "concrete", label: "Smooth concrete" },
];

export const TREE_OPTIONS: readonly {
  key: TreeStyle;
  label: string;
}[] = [
  { key: "round", label: "Broadleaf" },
  { key: "palm", label: "Palm" },
  { key: "cypress", label: "Cypress" },
];

export const CAR_COLOR_SWATCHES: readonly FinishSwatch[] = [
  { key: "obsidian", label: "Obsidian black", hex: 0x1a1d21 },
  { key: "pearl", label: "Pearl white", hex: 0xf2f2f0 },
  { key: "silver", label: "Metallic silver", hex: 0x9aa3ab },
  { key: "burgundy", label: "Burgundy red", hex: 0x7a1f24 },
  { key: "forest", label: "British green", hex: 0x2f4d3d },
  { key: "steel-blue", label: "Slate blue", hex: 0x45627c },
];

function decorationFromDesignStyle(
  style: DesignStyle,
): Omit<BuildingDecoration, "presetKey"> {
  const glass: GlassTintKey =
    style.key === "dark-luxe" || style.key === "modern-minimal"
      ? "solar-grey"
      : style.key === "tropical-contemporary"
        ? "smoked-bronze"
        : "clear-sky";
  const railing: RailingStyleKey =
    style.key === "modern-minimal" || style.key === "dark-luxe"
      ? "frameless-glass"
      : style.key === "nordic-timber"
        ? "timber-slat"
        : style.key === "brick-traditional"
          ? "white-iron"
          : "matte-black-steel";
  const railMeta = RAILING_STYLES.find((r) => r.key === railing)!;
  return {
    wallMaterial: style.wallMaterial,
    wallColor: style.wall ?? 0xf4f1ea,
    accentColor: style.accent,
    sillColor: style.key === "dark-luxe" ? 0x3a3e44 : 0xd9d4cb,
    plinthColor: style.key === "dark-luxe" ? 0x2e3136 : 0x8d8f91,
    plinthMaterial: style.wallMaterial === "stone" ? "stone" : "plaster",
    columnFinish:
      style.wallMaterial === "stone"
        ? "stone-clad"
        : style.key === "dark-luxe"
          ? "matte-steel"
          : "match-wall",
    columnColor: style.wall ?? 0xefebe4,
    roofMaterial:
      style.key === "nordic-timber" || style.key === "modern-minimal"
        ? "standing-seam"
        : style.key === "brick-traditional"
          ? "asphalt-shingle"
          : "clay-tile",
    roofColor: style.roof ?? 0xa44d35,
    ridgeCapColor: style.roof ?? 0x7c3420,
    fasciaColor: style.accent,
    gutterColor: style.key === "brick-traditional" ? 0x2f343b : 0x3a3f46,
    soffitColor:
      style.key === "tropical-contemporary"
        ? 0x9e6b3f
        : style.key === "dark-luxe"
          ? 0x35393e
          : 0xf6f4ef,
    frameColor: style.frame,
    glassTint: glass,
    doorColor: style.door ?? 0x6a4428,
    railingStyle: railing,
    railingColor: railMeta.color,
    stepColor: style.paving,
    livingFloorColor: style.key === "nordic-timber" ? 0xb5895e : 0xedeae4,
    wetFloorColor: 0xd7ccb8,
    fenceMaterial: style.fenceMaterial,
    fenceColor: style.fence,
    driveSurface: style.drive,
    pavingColor: style.paving,
    treeStyle: style.tree,
    carColor: style.car,
    exteriorLights:
      style.key === "dark-luxe" || style.key === "tropical-contemporary",
  };
}

const EXTRA_PRESETS: readonly DecoratorPreset[] = [
  {
    key: "nigerian-duplex",
    label: "Lagos contemporary",
    region: "Nigeria",
    summary:
      "Crisp white render, warm cedar wood soffit, stone accent piers, frameless glass balustrades, smoked glazing, and warm LED eaves.",
    decoration: {
      wallMaterial: "plaster",
      wallColor: 0xf5f3ee,
      accentColor: 0x36393e,
      sillColor: 0xd8d3ca,
      plinthColor: 0x454a50,
      plinthMaterial: "stone",
      columnFinish: "stone-clad",
      columnColor: 0xb2a796,
      roofMaterial: "long-span-aluminum",
      roofColor: 0x2b2f35,
      ridgeCapColor: 0x1f2226,
      fasciaColor: 0x2f3337,
      gutterColor: 0x1f2326,
      soffitColor: 0x9e6b3f,
      frameColor: 0x1f2326,
      glassTint: "smoked-bronze",
      doorColor: 0x5d3921,
      railingStyle: "frameless-glass",
      railingColor: 0xbdd7e6,
      stepColor: 0x575a5e,
      livingFloorColor: 0xedeae4,
      wetFloorColor: 0x9aa0a6,
      fenceMaterial: "plaster",
      fenceColor: 0xe9e6df,
      driveSurface: "interlock",
      pavingColor: 0x9a948a,
      treeStyle: "palm",
      carColor: 0x1a1d21,
      exteriorLights: true,
    },
  },
  {
    key: "abuja-stone-parapet",
    label: "Abuja stone villa",
    region: "Nigeria",
    summary:
      "Stacked natural stone facade, champagne bronze accents, concrete parapet deck feel, tinted glass rails, and warm travertine steps.",
    decoration: {
      wallMaterial: "stone",
      wallColor: 0xf7f2e8,
      accentColor: 0x9b7a4c,
      sillColor: 0xd8cbb4,
      plinthColor: 0x6f685f,
      plinthMaterial: "stone",
      columnFinish: "stone-clad",
      columnColor: 0xb8aa95,
      roofMaterial: "concrete-deck",
      roofColor: 0x5a5853,
      ridgeCapColor: 0x45433f,
      fasciaColor: 0x4b3a2c,
      gutterColor: 0x3b3027,
      soffitColor: 0x73492b,
      frameColor: 0x4b3a2c,
      glassTint: "smoked-bronze",
      doorColor: 0x613c22,
      railingStyle: "frameless-glass",
      railingColor: 0xb9cfd8,
      stepColor: 0xd4c3a5,
      livingFloorColor: 0xe9e1d4,
      wetFloorColor: 0xcabaa0,
      fenceMaterial: "stone",
      fenceColor: 0xede6d8,
      driveSurface: "interlock",
      pavingColor: 0xc2b298,
      treeStyle: "palm",
      carColor: 0xf2f2f0,
      exteriorLights: true,
    },
  },
  {
    key: "savannah-bungalow",
    label: "Savannah bungalow",
    region: "West Africa",
    summary:
      "Warm sand render, clay terracotta pitched roof, timber soffit, burnt-brick plinth, and interlocking courtyard pavers.",
    decoration: {
      wallMaterial: "plaster",
      wallColor: 0xe9dac2,
      accentColor: 0xa65f3c,
      sillColor: 0xd6c6ad,
      plinthColor: 0x8c523c,
      plinthMaterial: "brick",
      columnFinish: "warm-timber",
      columnColor: 0x8b5d38,
      roofMaterial: "clay-tile",
      roofColor: 0xa9573a,
      ridgeCapColor: 0x7c3923,
      fasciaColor: 0x7a4b2c,
      gutterColor: 0x4f3b2e,
      soffitColor: 0x9e6b3f,
      frameColor: 0x5b4636,
      glassTint: "clear-sky",
      doorColor: 0x6b3f23,
      railingStyle: "timber-slat",
      railingColor: 0x875834,
      stepColor: 0xa45d43,
      livingFloorColor: 0xcfa982,
      wetFloorColor: 0xc5b29a,
      fenceMaterial: "brick",
      fenceColor: 0xe3cfba,
      driveSurface: "interlock",
      pavingColor: 0xbfa98e,
      treeStyle: "round",
      carColor: 0x7a1f24,
      exteriorLights: false,
    },
  },
  {
    key: "coastal-white-villa",
    label: "Coastal white villa",
    region: "Mediterranean",
    summary:
      "Sun-washed chalk walls, blue reflective glazing, white balustrades, slate zinc roof, and swaying palms.",
    decoration: {
      wallMaterial: "plaster",
      wallColor: 0xf9f9f6,
      accentColor: 0xd7e0e6,
      sillColor: 0xf0eee9,
      plinthColor: 0xc9c6bf,
      plinthMaterial: "plaster",
      columnFinish: "fluted-white",
      columnColor: 0xf8f6f2,
      roofMaterial: "standing-seam",
      roofColor: 0x6c7c89,
      ridgeCapColor: 0x52616d,
      fasciaColor: 0xf2f4f5,
      gutterColor: 0x8a929a,
      soffitColor: 0xf6f4ef,
      frameColor: 0xf4f1ea,
      glassTint: "blue-reflective",
      doorColor: 0x45627c,
      railingStyle: "white-iron",
      railingColor: 0xf1efe9,
      stepColor: 0xdcd7ce,
      livingFloorColor: 0xf0ede6,
      wetFloorColor: 0xdbe3e8,
      fenceMaterial: "plaster",
      fenceColor: 0xf4f2ec,
      driveSurface: "paving",
      pavingColor: 0xd7d1c6,
      treeStyle: "palm",
      carColor: 0x45627c,
      exteriorLights: true,
    },
  },
  {
    key: "neoclassical-estate",
    label: "Neo-classical estate",
    region: "Global",
    summary:
      "Ivory facade, fluted white columns, dark slate shingle roof, heritage navy front door, and wrought-iron railings.",
    decoration: {
      wallMaterial: "plaster",
      wallColor: 0xf2ece0,
      accentColor: 0xd8cbb4,
      sillColor: 0xebe4d7,
      plinthColor: 0xa29a8d,
      plinthMaterial: "stone",
      columnFinish: "fluted-white",
      columnColor: 0xf8f6f2,
      roofMaterial: "asphalt-shingle",
      roofColor: 0x3b4046,
      ridgeCapColor: 0x2b2f35,
      fasciaColor: 0xefe9de,
      gutterColor: 0x2f343b,
      soffitColor: 0xf6f4ef,
      frameColor: 0xf4f1ea,
      glassTint: "clear-sky",
      doorColor: 0x24324a,
      railingStyle: "white-iron",
      railingColor: 0xf1efe9,
      stepColor: 0xd4c3a5,
      livingFloorColor: 0xedeae4,
      wetFloorColor: 0xd8d3ca,
      fenceMaterial: "plaster",
      fenceColor: 0xebe4d8,
      driveSurface: "paving",
      pavingColor: 0xc9c0b1,
      treeStyle: "cypress",
      carColor: 0x2f4d3d,
      exteriorLights: true,
    },
  },
  {
    key: "industrial-loft",
    label: "Industrial loft",
    region: "Modern",
    summary:
      "Deep graphite render, matte black steel columns & frames, standing-seam metal roof, solar glazing, and smooth concrete drive.",
    decoration: {
      wallMaterial: "plaster",
      wallColor: 0x52575e,
      accentColor: 0x181a1d,
      sillColor: 0x35393e,
      plinthColor: 0x2b2f34,
      plinthMaterial: "plaster",
      columnFinish: "matte-steel",
      columnColor: 0x22262b,
      roofMaterial: "standing-seam",
      roofColor: 0x222529,
      ridgeCapColor: 0x15171a,
      fasciaColor: 0x181a1d,
      gutterColor: 0x181a1d,
      soffitColor: 0x35393e,
      frameColor: 0x16181a,
      glassTint: "solar-grey",
      doorColor: 0x1d1f22,
      railingStyle: "matte-black-steel",
      railingColor: 0x1e2226,
      stepColor: 0x4f5256,
      livingFloorColor: 0xa5a7a9,
      wetFloorColor: 0x5c6066,
      fenceMaterial: "plaster",
      fenceColor: 0x42464d,
      driveSurface: "concrete",
      pavingColor: 0x73767a,
      treeStyle: "cypress",
      carColor: 0x9aa3ab,
      exteriorLights: true,
    },
  },
];

export const DECORATOR_PRESETS: readonly DecoratorPreset[] = [
  ...DESIGN_STYLES.map((style) => ({
    key: style.key as DecoratorPresetKey,
    label: style.label,
    region: "Classic",
    summary: style.summary,
    decoration: decorationFromDesignStyle(style),
  })),
  ...EXTRA_PRESETS,
];

export function defaultDecoration(
  presetKey: DecoratorPresetKey = "modern-minimal",
): BuildingDecoration {
  const preset =
    DECORATOR_PRESETS.find((item) => item.key === presetKey) ??
    DECORATOR_PRESETS.find((item) => item.key === "modern-minimal") ??
    DECORATOR_PRESETS[0];
  return {
    presetKey: preset.key,
    ...preset.decoration,
  };
}

export function applyPresetDecoration(
  presetKey: DecoratorPresetKey,
): BuildingDecoration {
  return defaultDecoration(presetKey);
}

/** Converts a hex number (e.g. 0xf5f5f2) into CSS "#f5f5f2". */
export function hexNumberToCss(hex: number): string {
  const safe = Math.max(0, Math.min(0xffffff, Math.round(hex)));
  return `#${safe.toString(16).padStart(6, "0")}`;
}

/** Parses CSS "#rrggbb" safely into a 24-bit integer, or returns null. */
export function cssHexToNumber(value: string): number | null {
  const trimmed = value.trim().replace(/^#/, "");
  if (!/^[0-9a-f]{6}$/i.test(trimmed)) return null;
  return parseInt(trimmed, 16);
}

/** Builds a compound-scene compatible DesignStyle from full BuildingDecoration. */
export function resolveEffectiveDesign(
  decoration: BuildingDecoration,
): DesignStyle {
  const base = designStyleOf(
    DESIGN_STYLES.some((s) => s.key === decoration.presetKey)
      ? decoration.presetKey
      : "modern-minimal",
  );
  return {
    ...base,
    wall: decoration.wallColor,
    accent: decoration.accentColor,
    door: decoration.doorColor,
    frame: decoration.frameColor,
    roof: decoration.roofColor,
    fence: decoration.fenceColor,
    paving: decoration.pavingColor,
    tree: decoration.treeStyle,
    wallMaterial: decoration.wallMaterial,
    fenceMaterial: decoration.fenceMaterial,
    drive: decoration.driveSurface,
    car: decoration.carColor,
  };
}

function optionLabel<K extends string>(
  options: readonly { key: K; label: string }[],
  key: K,
  translate: Translate,
): string {
  const found = options.find((option) => option.key === key);
  return found ? translate(found.label) : key;
}

/** Shown with every copied or displayed schedule: the finishes are visual only. */
export const FINISH_SCHEDULE_NOTE =
  "Visual finish selection only. It does not change takeoff quantities or prices. Confirm product names, colour codes and availability with your local supplier.";

export interface FinishScheduleLine {
  element: string;
  specification: string;
  hex?: string;
}

export type Translate = (key: string) => string;
const identity: Translate = (key) => key;

/** Swatch name for a colour, or its CSS hex code when it is a custom colour. */
export function labelForSwatch(
  swatches: readonly FinishSwatch[],
  hex: number,
  translate: Translate = identity,
): string {
  const found = swatches.find((s) => s.hex === hex);
  return found ? translate(found.label) : hexNumberToCss(hex).toUpperCase();
}

/** Human-readable Finish Schedule matching the user's 3D decorative design. */
export function decorationFinishSchedule(
  decoration: BuildingDecoration,
  translate: Translate = identity,
): FinishScheduleLine[] {
  const t = translate;
  const swatch = (swatches: readonly FinishSwatch[], hex: number) =>
    labelForSwatch(swatches, hex, t);
  const preset = DECORATOR_PRESETS.find((p) => p.key === decoration.presetKey);
  const claddingLabel = optionLabel(
    CLADDING_OPTIONS,
    decoration.wallMaterial,
    t,
  );
  const roofMat = optionLabel(
    ROOF_MATERIAL_OPTIONS,
    decoration.roofMaterial,
    t,
  );
  const glassLabel = optionLabel(GLASS_TINT_SWATCHES, decoration.glassTint, t);
  const railLabel = optionLabel(RAILING_STYLES, decoration.railingStyle, t);
  const colLabel = optionLabel(
    COLUMN_FINISH_OPTIONS,
    decoration.columnFinish,
    t,
  );
  const fenceMat = optionLabel(CLADDING_OPTIONS, decoration.fenceMaterial, t);
  const driveLabel = optionLabel(DRIVE_OPTIONS, decoration.driveSurface, t);
  const treeLabel = optionLabel(TREE_OPTIONS, decoration.treeStyle, t);

  return [
    {
      element: t("Design style"),
      specification: preset ? t(preset.label) : decoration.presetKey,
    },
    {
      element: t("Exterior walls"),
      specification: `${claddingLabel}, ${swatch(WALL_COLOR_SWATCHES, decoration.wallColor)}`,
      hex: hexNumberToCss(decoration.wallColor),
    },
    {
      element: t("Accent band & coping"),
      specification: swatch(ACCENT_COLOR_SWATCHES, decoration.accentColor),
      hex: hexNumberToCss(decoration.accentColor),
    },
    {
      element: t("Foundation plinth"),
      specification: `${optionLabel(CLADDING_OPTIONS, decoration.plinthMaterial, t)}, ${swatch(PLINTH_COLOR_SWATCHES, decoration.plinthColor)}`,
      hex: hexNumberToCss(decoration.plinthColor),
    },
    {
      element: t("Porch columns & piers"),
      specification: colLabel,
      hex: hexNumberToCss(decoration.columnColor),
    },
    {
      element: t("Roof finish"),
      specification: `${roofMat}, ${swatch(ROOF_COLOR_SWATCHES, decoration.roofColor)}`,
      hex: hexNumberToCss(decoration.roofColor),
    },
    {
      element: t("Ridge cap & fascia"),
      specification: `${t("Cap")} ${swatch(ROOF_COLOR_SWATCHES, decoration.ridgeCapColor)} / ${t("Fascia")} ${swatch(ACCENT_COLOR_SWATCHES, decoration.fasciaColor)}`,
      hex: hexNumberToCss(decoration.fasciaColor),
    },
    {
      element: t("Gutters & soffits"),
      specification: `${t("Gutter")} ${swatch(ACCENT_COLOR_SWATCHES, decoration.gutterColor)} / ${t("Soffit")} ${swatch(SOFFIT_COLOR_SWATCHES, decoration.soffitColor)}`,
      hex: hexNumberToCss(decoration.soffitColor),
    },
    {
      element: t("Window & door frames"),
      specification: swatch(FRAME_COLOR_SWATCHES, decoration.frameColor),
      hex: hexNumberToCss(decoration.frameColor),
    },
    {
      element: t("Window glazing"),
      specification: glassLabel,
      hex: hexNumberToCss(
        GLASS_TINT_SWATCHES.find((g) => g.key === decoration.glassTint)?.hex ??
          0xbfd9e8,
      ),
    },
    {
      element: t("Entry doors"),
      specification: swatch(DOOR_COLOR_SWATCHES, decoration.doorColor),
      hex: hexNumberToCss(decoration.doorColor),
    },
    {
      element: t("Balustrades & railings"),
      specification: railLabel,
      hex: hexNumberToCss(decoration.railingColor),
    },
    {
      element: t("Window sills & steps"),
      specification: `${t("Sills")} ${swatch(PLINTH_COLOR_SWATCHES, decoration.sillColor)} / ${t("Steps")} ${swatch(STEP_FINISH_SWATCHES, decoration.stepColor)}`,
      hex: hexNumberToCss(decoration.stepColor),
    },
    {
      element: t("Interior floors"),
      specification: `${t("Living")} ${swatch(INTERIOR_FLOOR_SWATCHES, decoration.livingFloorColor)} / ${t("Wet rooms")} ${swatch(INTERIOR_FLOOR_SWATCHES, decoration.wetFloorColor)}`,
      hex: hexNumberToCss(decoration.livingFloorColor),
    },
    {
      element: t("Boundary wall & driveway"),
      specification: `${t("Fence")} ${fenceMat} / ${driveLabel}`,
      hex: hexNumberToCss(decoration.pavingColor),
    },
    {
      element: t("Landscape & lighting"),
      specification: `${t("Trees")} ${treeLabel}, ${t("Exterior lights")} ${decoration.exteriorLights ? t("On") : t("Off")}`,
    },
  ];
}

export function formatFinishScheduleText(
  decoration: BuildingDecoration,
  translate: Translate = identity,
): string {
  const lines = decorationFinishSchedule(decoration, translate).map(
    (line) =>
      `${line.element}: ${line.specification}${line.hex ? ` (${line.hex.toUpperCase()})` : ""}`,
  );
  return [
    `${translate("Finish schedule")}`,
    ...lines,
    "",
    translate(FINISH_SCHEDULE_NOTE),
  ].join("\n");
}

const STORAGE_PREFIX = "frelux:3d-decoration:";

const PRESET_KEYS = new Set<string>(DECORATOR_PRESETS.map((p) => p.key));
const CLADDING_KEYS = new Set<string>(CLADDING_OPTIONS.map((o) => o.key));
const ROOF_KEYS = new Set<string>(ROOF_MATERIAL_OPTIONS.map((o) => o.key));
const GLASS_KEYS = new Set<string>(GLASS_TINT_SWATCHES.map((o) => o.key));
const RAILING_KEYS = new Set<string>(RAILING_STYLES.map((o) => o.key));
const COLUMN_KEYS = new Set<string>(COLUMN_FINISH_OPTIONS.map((o) => o.key));
const DRIVE_KEYS = new Set<string>(DRIVE_OPTIONS.map((o) => o.key));
const TREE_KEYS = new Set<string>(TREE_OPTIONS.map((o) => o.key));

const COLOR_FIELDS = [
  "wallColor",
  "accentColor",
  "sillColor",
  "plinthColor",
  "columnColor",
  "roofColor",
  "ridgeCapColor",
  "fasciaColor",
  "gutterColor",
  "soffitColor",
  "frameColor",
  "doorColor",
  "railingColor",
  "stepColor",
  "livingFloorColor",
  "wetFloorColor",
  "fenceColor",
  "pavingColor",
  "carColor",
] as const satisfies readonly (keyof BuildingDecoration)[];

const ENUM_FIELDS: readonly [keyof BuildingDecoration, Set<string>][] = [
  ["wallMaterial", CLADDING_KEYS],
  ["plinthMaterial", CLADDING_KEYS],
  ["fenceMaterial", CLADDING_KEYS],
  ["roofMaterial", ROOF_KEYS],
  ["glassTint", GLASS_KEYS],
  ["railingStyle", RAILING_KEYS],
  ["columnFinish", COLUMN_KEYS],
  ["driveSurface", DRIVE_KEYS],
  ["treeStyle", TREE_KEYS],
];

function isColor(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= 0 &&
    value <= 0xffffff
  );
}

/**
 * Rebuilds a decoration from untrusted data (old saves, other app versions,
 * hand-edited storage). Every field is checked on its own: a valid field is
 * kept, an invalid or missing one falls back to the preset's own value, so a
 * bad save can never reach the 3D renderer or crash the view.
 */
export function sanitizeDecoration(
  raw: unknown,
  fallbackPreset: DecoratorPresetKey = "modern-minimal",
): BuildingDecoration {
  const source =
    raw && typeof raw === "object" && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {};
  const presetKey =
    typeof source.presetKey === "string" && PRESET_KEYS.has(source.presetKey)
      ? (source.presetKey as DecoratorPresetKey)
      : fallbackPreset;
  const result: BuildingDecoration = defaultDecoration(presetKey);
  const writable = result as unknown as Record<string, unknown>;
  for (const field of COLOR_FIELDS) {
    if (isColor(source[field])) writable[field] = source[field];
  }
  for (const [field, allowed] of ENUM_FIELDS) {
    const value = source[field];
    if (typeof value === "string" && allowed.has(value))
      writable[field] = value;
  }
  if (typeof source.exteriorLights === "boolean") {
    result.exteriorLights = source.exteriorLights;
  }
  return result;
}

export function loadDecoration(
  planId: string | null | undefined,
  fallbackPreset: DecoratorPresetKey = "modern-minimal",
): BuildingDecoration {
  const base = defaultDecoration(fallbackPreset);
  if (!planId) return base;
  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${planId}`);
    if (!raw) return base;
    return sanitizeDecoration(JSON.parse(raw), fallbackPreset);
  } catch {
    return base;
  }
}

export function saveDecoration(
  planId: string | null | undefined,
  decoration: BuildingDecoration,
): void {
  if (!planId) return;
  try {
    window.localStorage.setItem(
      `${STORAGE_PREFIX}${planId}`,
      JSON.stringify(decoration),
    );
  } catch {
    // Ignore storage errors in private browsing.
  }
}
