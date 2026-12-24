import type { LucideIcon } from "lucide-react";
import { sortByBuildStage } from "./tool-stages";
import {
  Paintbrush,
  Square,
  Layers,
  Grid3x3,
  Building2,
  Footprints,
  Umbrella,
  Droplets,
  Landmark,
  BrickWall,
  Blinds,
  Cable,
  Zap,
  ShowerHead,
  Sun,
  Plug,
  Thermometer,
  DoorOpen,
  Ruler,
  Hammer,
  BarChart3,
  ListChecks,
  Users,
  Percent,
  Wallet,
  Globe,
  Globe2,
  LineChart,
  BookOpenCheck,
  CalendarDays,
  Wrench,
  ShieldCheck,
  BadgeCheck,
  Camera,
  Brain,
  MessageCircle,
  ScanLine,
  Palette,
  Eye,
  ClipboardCheck,
  RefreshCw,
  Box,
  CloudOff,
  Tags,
  FileText,
  Leaf,
  Recycle,
  Stethoscope,
  CloudRain,
  ArrowUpDown,
  Waves,
  Snowflake,
} from "lucide-react";

/**
 * FRELUX Construction Tools registry.
 *
 * The single authoritative catalogue of user-facing tools. The public
 * Construction Tools page, the navbar dropdown and FRELUX search all
 * read from this registry so there is exactly one place where a tool is
 * named, described and categorised.
 *
 * Copy rules (Part 3 of the IA restructure):
 * - "does" answers WHAT IT DOES in one plain sentence.
 * - "enters" answers WHAT YOU NEED TO ENTER.
 * - "gets" answers WHAT IT CALCULATES.
 * - No technical/engine wording for users. Internally these all run
 *   deterministic calculation engines; the calculator/estimator split is
 *   an implementation detail that must not leak into user-facing copy.
 */

export type ToolCategoryId =
  | "finishes"
  | "structure"
  | "services"
  | "components"
  | "interiors"
  | "project"
  | "ai"
  | "pro";

export interface ToolCategory {
  id: ToolCategoryId;
  label: string;
  blurb: string;
}

export const TOOL_CATEGORIES: ToolCategory[] = [
  {
    id: "finishes",
    label: "Materials & Finishes",
    blurb:
      "Paint, screeding, tiling, flooring, waterproofing and ceiling finishes.",
  },
  {
    id: "structure",
    label: "Building Structure",
    blurb:
      "Blockwork, concrete, foundations, reinforcement and the full build-to-roof scope.",
  },
  {
    id: "services",
    label: "Building Services",
    blurb: "Electrical, plumbing, solar, backup power and indoor comfort.",
  },
  {
    id: "components",
    label: "Building Components",
    blurb: "Doors, windows and other configurable components.",
  },
  {
    id: "interiors",
    label: "Home Decor",
    blurb:
      "Wallpaper, interior finishes, TV consoles, media units, window treatments and blinds.",
  },
  {
    id: "project",
    label: "Project & Cost",
    blurb: "Budgets, BOQs, labour, timelines and long-term cost planning.",
  },
  {
    id: "ai",
    label: "AI Assistants",
    // Only surfaces that call a model belong here. The conversational
    // estimator, surface assessment and estimate refresh parse or calculate
    // locally and sit with the work they do, because filing a dropdown with a
    // rule table under "AI Assistants" told visitors they were paying for a
    // model that never ran.
    blurb:
      "Assistants that read a photo, a plan or a description with a model, then hand the numbers to the same engines.",
  },
  {
    id: "pro",
    label: "Pro & Field",
    blurb: "Tools for professionals working on site with plans and projects.",
  },
];

/**
 * Who a tool is for. This is the primary way the catalogue is organised: the
 * library, the homepage and the tools menu group every tool under one of these
 * three audiences first, and inside each audience by build stage (see
 * src/config/tool-stages.ts). The trade category above stays as a secondary
 * filter and keeps the existing /tools/:category addresses working.
 *
 * Rule for every new tool: declare exactly one `audience` here and place the
 * slug in exactly one build stage. src/config/tool-audiences.test.ts and
 * src/config/tool-stages.test.ts fail when either is missing.
 */
export type ToolAudienceId = "builders" | "homeowners" | "engineers";

export interface ToolAudience {
  id: ToolAudienceId;
  /** Category name, e.g. "Builders & Contractors". */
  label: string;
  /** The small label above the sub heading, e.g. "For Builders & Contractors". */
  eyebrow: string;
  /** The sub heading every audience must carry. */
  subheading: string;
  blurb: string;
}

export const TOOL_AUDIENCES: ToolAudience[] = [
  {
    id: "builders",
    label: "Builders & Contractors",
    eyebrow: "For Builders & Contractors",
    subheading: "Quote Fast, Build Profitably",
    blurb:
      "Take off materials, price labour and margin, and run the site from clearance to handover.",
  },
  {
    id: "homeowners",
    label: "Home Owners",
    eyebrow: "For Home Owners",
    subheading: "Plan Your Home, Control Your Budget",
    blurb:
      "Budget a new build or renovation, choose finishes and power, and check every quote before you pay.",
  },
  {
    id: "engineers",
    label: "Civil Engineers & QS",
    eyebrow: "For Civil Engineers & QS",
    subheading: "Measure, Analyse and Bill with Confidence",
    blurb:
      "Plan takeoffs, structural checks, drainage sizing, bills of quantities and cost indices for professional work.",
  },
];

export interface Tool {
  slug: string;
  title: string;
  category: ToolCategoryId;
  /** Who the tool is for: the primary grouping. Required on every tool. */
  audience: ToolAudienceId;
  icon: LucideIcon;
  does: string;
  enters: string;
  gets: string;
  to: string;
  benefit?: string;
  featured?: boolean;
  /**
   * The page's own heading, where the navbar label has to stay short. The
   * navbar reads `title`; a tool page reads `heading` and falls back to it. A
   * crew estimator is labelled "Labour Cost" in a menu and named in full on its
   * own page, and both are true at once.
   */
  heading?: string;
  /** The line under the page heading, where `does` is written for a listing. */
  lede?: string;
  /** The small label above the heading, where the category label is too broad. */
  eyebrow?: string;
  /** Visible on the navbar mega-menu (popular tools only). */
  navVisible?: boolean;
  /**
   * Search listing copy, when the registry name is not what people type.
   * Both fields are optional: without them the listing is composed from `title`,
   * `benefit` and `does` (see scripts/lib/tool-seo.mjs). Only set them where a
   * real query term is missing from the name, never to stuff keywords.
   */
  seoTitle?: string;
  seoDescription?: string;
  /**
   * Markets where this tool's trade vocabulary is the local one.
   *
   * Absent means the tool is offered everywhere. Set it only where the method
   * itself is regional, such as POP ceiling or Tyrolene finishes, so a US or
   * German visitor is not handed a Nigerian trade term and left to guess what
   * it means. A blank or unknown market still sees the full catalogue: hiding
   * tools from a market we have no profile for would be the same region-locked
   * assumption in the other direction.
   */
  markets?: string[];
}

export const CONSTRUCTION_TOOLS: Tool[] = [
  {
    slug: "measurement-converter",
    title: "Measurement Converter",
    category: "pro",
    audience: "engineers",
    icon: Ruler,
    does: "Convert any unit a drawing, data sheet or supplier hands you: feet and inches, plots and acres, tonnes and bags, MPa and psi, kN and tonnes-force, kWh and BTU, kW and horsepower, L/min and gpm, and Celsius and Fahrenheit.",
    enters:
      "A number and the unit it arrived in, such as a tape reading in feet and inches, a mix strength in MPa, a pump rate in L/min, or a curing temperature in Celsius.",
    gets: "The same measurement in the unit you need, with the method, the exact ratio and any depth, density or bag weight the answer depends on stated above the result.",
    heading: "Construction Measurement Converter",
    lede: "Convert common metric and imperial measurements for construction, from feet and inches to square metres, cubic yards and tonnes. See the conversion method, and supply depth, density or bag weight when a result depends on it.",
    eyebrow: "Free construction tool",
    seoTitle: "Unit Converter: Feet, Metres, Tonnes, Bags | FRELUX",
    seoDescription:
      "Convert feet to metres, plots to square metres, tonnes and 50 kg bags, litres and buckets. Every conversion factor is exact and each assumption is stated.",
    to: "/unit-converter",
    benefit: "Plots · MPa · Tonnes · °C",
    navVisible: true,
  },
  // ---------------------------------------------------------------- finishes
  {
    slug: "german-floor",
    title: "German Floor Calculator",
    category: "structure",
    audience: "builders",
    icon: Layers,
    does: "Work out the hardcore, blinding, membrane and slab concrete for a ground floor.",
    enters:
      "The floor size or plot, the hardcore depth, the slab thickness and the concrete mix.",
    gets: "Bags of cement, sharp sand and granite in cubic metres and tipper trips, the hardcore and blinding volumes, and the membrane area.",
    heading: "German Floor Calculator",
    lede: "Hardcore, blinding, membrane and slab concrete for a ground floor. Quantities only, worked out from the layer thicknesses you set.",
    eyebrow: "Concrete",
    to: "/german-floor-calculator",
    benefit: "Cement · Granite · Hardcore",
    seoTitle:
      "German Floor Calculator: Cement, Sand and Granite Quantities | FRELUX",
    seoDescription:
      "Calculate cement bags, sharp sand, granite, hardcore and membrane for a German floor or ground slab. Pick the plot, slab thickness and mix and see every quantity with its assumptions.",
    navVisible: true,
  },
  {
    slug: "fence-block",
    title: "Fence Block Calculator",
    category: "structure",
    audience: "builders",
    icon: BrickWall,
    does: "Work out the blocks, cement and sand a perimeter fence needs from the plot size, the coaches high and the block size.",
    enters:
      "The plot or site size, how many coaches high the wall is, and whether you are building with a 9 inch or 6 inch block.",
    gets: "Blocks with a breakage allowance, 50 kg bags of cement, and sharp sand in cubic metres, tipper trips, barrows and head pans.",
    heading: "Fence and Coach Block Calculator",
    lede: "Enter the plot size, how many coaches high the wall is and the block you are using. Every quantity is calculated from the wall geometry and stated with its assumptions.",
    eyebrow: "Blockwork",
    to: "/fence-block-calculator",
    benefit: "Coaches · Trips · Blocks",
    seoTitle:
      "Fence Block Calculator: Coaches, Blocks, Cement and Sand | FRELUX",
    seoDescription:
      "Calculate blocks, cement bags and trips of sharp sand for a perimeter fence. Enter the plot size, the coaches high and the block size for a Nigeria aware quantity take off.",
    navVisible: true,
  },
  {
    slug: "window-blinds",
    title: "Window blind cost calculator",
    category: "interiors",
    audience: "homeowners",
    icon: Blinds,
    does: "Price window blinds from the measured opening, with waste, the minimum charge per window and fitting.",
    enters:
      "The measured width and drop of the opening, the blind type, and how many windows are the same size.",
    gets: "The price per window and the total before tax, with the waste allowance, minimum charge and fitting shown separately.",
    heading: "Window blind estimator",
    lede: "List every opening, pick the type and grade, and see the price per window and for the whole job before a shop quotes you.",
    eyebrow: "Home Decor",
    seoTitle:
      "Window Blind Calculator: Cost per Window and per Square Metre | FRELUX",
    seoDescription:
      "Price a whole schedule of roller, zebra, day and night, vertical, venetian, roman, faux wood and wooden blinds from the measured openings, with waste, minimum charge per window, grade and fitting.",
    to: "/window-blind-calculator",
    benefit: "Per window · Per m2 · Before tax",
    navVisible: true,
  },
  {
    slug: "tv-console-calculator",
    title: "TV Console & Media Unit Calculator",
    category: "interiors",
    audience: "homeowners",
    icon: Ruler,
    does: "Explore ten TV-console concepts, adjust dimensions and estimate a panel-by-panel preliminary material takeoff.",
    enters:
      "A concept, cabinet and panel dimensions, optional shelves, dividers, back and doors, sheet size, allowance, and a locally quoted sheet price.",
    gets: "A transparent rectangular-panel schedule and area-based sheet lower-bound, not a cut-optimized list or safety design.",
    heading: "TV Console & Media Unit Calculator",
    lede: "Choose a concept, set the carcass details, and see the panel arithmetic, the packed sheet count, edge banding, hardware and a full cost roll-up from your own rates. Planning estimate, not a cut list.",
    eyebrow: "Home decor · panel, sheet and cost takeoff",
    seoTitle: "TV Console Material Calculator: Panels, Sheets & Cost | FRELUX",
    seoDescription:
      "Calculate TV console and media unit panel areas, packed sheet counts, edge banding, hardware, workshop, finishing and installation cost, with a transparent panel-by-panel schedule.",
    to: "/tv-console-calculator",
    benefit:
      "10 editable concepts · panel-by-panel schedule · Pro image parsing",
    navVisible: true,
  },
  {
    slug: "wallpaper",
    title: "Wallpaper Calculator",
    category: "interiors",
    audience: "homeowners",
    icon: Blinds,
    does: "Estimate wallpaper rolls, adhesive packs and an optional installation budget from measured wall drops.",
    enters:
      "Wall dimensions, openings, roll size, pattern repeat and your local material and labour quotes.",
    gets: "Net wall area, a full-drop roll estimate, a wall-strip diagram and a clearly itemized planning budget.",
    heading: "Wallpaper Calculator",
    lede: "Plan wallpaper rolls from measured walls, real roll dimensions and pattern allowances. Add your local supplier and fitting quotes for a project budget.",
    eyebrow: "Wall finishes · Quantity & budget",
    seoTitle:
      "Wallpaper Calculator: Rolls, Materials & Installation Budget | FRELUX",
    seoDescription:
      "Estimate wallpaper rolls and mural panels from global product dimensions, measured walls, pattern matches and trimming allowance. Review an accessible wall diagram, materials, adhesive and local quotes.",
    to: "/wallpaper-calculator",
    benefit: "Rolls · Pattern · Budget",
    navVisible: true,
  },
  {
    slug: "paint",
    title: "Paint Calculator",
    category: "finishes",
    audience: "homeowners",
    icon: Paintbrush,
    does: "Calculate paint quantities, material cost and a full project estimate for any room, house, exterior or fence.",
    enters:
      "Room or wall dimensions, doors and windows, paint type, coats and surface condition.",
    gets: "Exact buckets to buy (walls and ceiling separately), material cost and a shareable estimate.",
    heading: "Painting Calculator",
    lede: "Calculate paint quantities, painting requirements, and estimated costs, all in one place.",
    eyebrow: "Calculator",
    seoTitle: "Paint Calculator: How Much Paint Do I Need? | FRELUX",
    seoDescription:
      "Work out paint quantities, coats, primer and cost from your measured wall and ceiling areas, with coverage and wastage stated for each coat, in the pack sizes the market sells.",
    to: "/paint-calculator",
    benefit: "Buckets · Cost · Project estimate",
    featured: true,
    navVisible: true,
  },
  {
    slug: "paint-comparison",
    title: "Paint Comparison",
    category: "finishes",
    audience: "homeowners",
    icon: Tags,
    does: "Compare paint products head-to-head on coverage, price and suitability for your project.",
    enters: "Your wall area and the products you want to compare.",
    gets: "Total cost per product so you can pick the best value paint.",
    heading: "Paint Comparison Tool",
    eyebrow: "Tools",
    seoTitle: "Paint Comparison Tool: Matt vs Satin vs Emulsion",
    seoDescription:
      "Compare paint types side by side. See differences in finish, durability, washability, recommended use, and price range to choose the right paint for your project.",
    to: "/paint-comparison",
    navVisible: true,
  },
  {
    slug: "screeding",
    title: "Wall Screeding",
    category: "finishes",
    audience: "builders",
    icon: Square,
    does: "Calculate screeding material quantities and cost for smooth wall finishes.",
    enters: "Wall area and thickness, or room dimensions.",
    gets: "Bags of screeding, putty and finishing materials with total cost.",
    heading: "Screeding Calculator",
    lede: "Calculate wall surface area for fine wall finishes and estimate materials and costs where market configuration is available.",
    to: "/screeding-calculator",
    benefit: "Quantity & cost",
    navVisible: true,
    seoTitle: "Wall Screeding Calculator: Screed Bags, Putty & Cost",
    seoDescription:
      "How much wall screed do you need? Enter the wall area to get screeding bags, putty and cost, with the method for screeding a wall. Free.",
  },
  {
    slug: "finish",
    title: "Finish Comparison",
    category: "finishes",
    audience: "homeowners",
    icon: Building2,
    does: "Compare painting, Tyrolene and Grafitex finishes side by side for the same walls.",
    enters: "Wall area and the finishes you are considering.",
    gets: "Material quantities and total cost per finish, so you can choose confidently.",
    heading: "Finishing Calculator",
    lede: "Compare wall finishes and calculate Tyrolene material quantities, all in one place.",
    eyebrow: "Calculator",
    seoTitle: "Finishing Calculator: Tyrolene, Grafitex & Paint Compared",
    seoDescription:
      "Free FRELUX finishing calculator. Compare Painting, Tyrolene, and Grafitex finishes. Detailed Tyrolene estimator with partition-based material calculations.",
    to: "/finish-estimator",
    benefit: "Tyrolene · Grafitex",
    // Tyrolene and Grafitex are Nigerian decorative finishes; outside the
    // region the same calculator is offered as plaster and paint.
    markets: ["NG", "GH"],
    navVisible: true,
  },
  {
    slug: "pop-ceiling",
    title: "POP Ceiling",
    category: "finishes",
    audience: "builders",
    icon: Layers,
    does: "Calculate POP cement, fibreglass mesh and cost for board, cornice or full designs.",
    enters: "Room dimensions and your POP design type.",
    gets: "Material breakdown (cement, mesh, boards) and total cost estimate.",
    heading: "POP Ceiling Calculator",
    eyebrow: "Calculator",
    seoTitle: "POP Ceiling Calculator: How Many Bags of POP Cement",
    seoDescription:
      "How many bags of POP cement does your room need? Get POP bags, mesh, boards and cost for flat, drop and curved POP ceiling types. Free.",
    to: "/pop-ceiling-calculator",
    benefit: "Materials & cost",
    // POP is the West African plasterboard ceiling trade. A US visitor calls
    // the same work drywall ceiling and buys sheets in square feet, so the
    // term would mislead rather than help.
    markets: ["NG", "GH", "KE"],
    navVisible: true,
  },
  {
    slug: "tile",
    title: "Tile Calculator",
    category: "finishes",
    audience: "builders",
    icon: Grid3x3,
    does: "Calculate tile quantity, boxes, adhesive and grout for any floor or wall.",
    enters: "Floor or wall area, tile size and pattern (including waste).",
    gets: "Exact tile boxes, adhesive and grout bags, plus total cost.",
    heading: "Tile Calculator",
    lede: "Calculate tile quantity, boxes, waste, adhesive, grout, and cost, all in one place.",
    eyebrow: "Calculator",
    seoTitle: "Tile Calculator: How Many Tiles, Boxes, Adhesive & Grout",
    seoDescription:
      "Enter the floor or wall size and tile dimensions to get tiles, boxes, adhesive and grout bags with wastage, plus the total cost. Free, no account needed.",
    to: "/tile-calculator",
    benefit: "Boxes · Adhesive · Cost",
    navVisible: true,
  },
  {
    slug: "increte-flooring-calculator",
    title: "Decorative Concrete Flooring",
    category: "finishes",
    audience: "builders",
    icon: Footprints,
    does: "Estimate decorative concrete flooring quantities and costs from product coverage, local prices and project measurements.",
    enters:
      "Market, floor dimensions, decorative system, product coverage, coats, waste and local prices.",
    gets: "Surface area, optional concrete volume, package counts, itemized costs and missing-data warnings.",
    heading: "Increte Flooring Calculator & Estimator",
    lede: "Build a transparent quantity and cost estimate for decorative concrete systems. Market presence is not a claim that products, rates or standards are verified.",
    seoTitle: "Increte Flooring Calculator & Estimator | FRELUX",
    seoDescription:
      "Estimate decorative concrete flooring quantities using explicit product coverage, coats, waste, local prices and installation inputs. Missing market data is clearly identified.",
    to: "/increte-flooring-calculator",
    benefit: "Stamped · Overlay · Sealer",
    navVisible: true,
  },
  {
    slug: "flooring",
    title: "Flooring",
    category: "finishes",
    audience: "homeowners",
    icon: Footprints,
    does: "Compare and calculate laminate, vinyl and other flooring options.",
    enters: "Room area and flooring type.",
    gets: "Material packs, underlay and installation cost.",
    heading: "Flooring Estimator",
    lede: "Enter your measured floor area and skirting run. The engine sizes laminate packs, vinyl or parquet m², underlay, adhesive and skirting with the visible coverage, pack-size and waste rules. Estimation only: not a flooring specification.",
    seoTitle:
      "Flooring Calculator: Laminate, Vinyl, Parquet & Underlay",
    seoDescription:
      "Deterministic flooring material estimation: enter your floor area and skirting run and get laminate packs, vinyl or parquet m², underlay, adhesive and skirting quantities with pack coverage and waste shown in the breakdown. Estimation only: not a flooring specification.",
    to: "/flooring",
    navVisible: true,
  },
  {
    slug: "waterproofing",
    title: "Waterproofing",
    category: "finishes",
    audience: "builders",
    icon: Umbrella,
    does: "Calculate waterproofing membranes and coatings for roofs, bathrooms and tanks.",
    enters: "Area to waterproof and the waterproofing system.",
    gets: "Membrane rolls, coating litres and total cost.",
    heading: "Waterproofing Estimator",
    lede: "Enter your measured DPC run, DPM area, wet-area surfaces and terrace area. The engine sizes DPC, DPM, coating, membrane and tape from your measurements with the visible coats, coverage, waste and overlap rules. Estimation only: not waterproofing design.",
    eyebrow: "Waterproofing",
    seoTitle: "Waterproofing Estimator: DPC, DPM, Membrane and Tape | FRELUX",
    seoDescription:
      "Size DPC, DPM, liquid coating, membrane and tape from your measured run, wet areas and terrace, with coats, coverage and overlap stated.",
    to: "/waterproofing",
    navVisible: true,
  },
  {
    slug: "wall-finish-estimator",
    title: "Wall Finish Estimator",
    category: "finishes",
    audience: "homeowners",
    icon: Paintbrush,
    does: "Plan walls from structure to the final coat, worldwide: render, plaster, putty, primer and paint in your country's standard sequence.",
    enters: "Country, rooms with dimensions, doors and windows.",
    gets: "Layer-by-layer material quantities, labour and total cost with full calculation transparency.",
    heading: "Wall Finish Estimator",
    seoTitle:
      "Wall Finish Calculator: Render, Plaster, Primer & Paint",
    seoDescription:
      "Plan walls from structure to finish anywhere in the world: pick your country's construction method, add rooms and openings, and get layer-by-layer material quantities, labour and costs with full calculation transparency.",
    to: "/wall-finish-estimator",
    navVisible: true,
  },

  // New standalone quantity tools
  {
    slug: "masonry-calculator",
    title: "Masonry & Blockwork",
    category: "structure",
    audience: "builders",
    icon: Building2,
    does: "Estimate bricks, blocks, mortar and related quantities from wall dimensions.",
    enters: "Market, wall dimensions, openings and masonry unit.",
    gets: "Net wall area, unit count, mortar, cement and sand quantities. Includes a step by step animated blockwork sequence.",
    heading: "Masonry Calculator",
    to: "/masonry-calculator",
    navVisible: true,
    seoTitle: "Block Calculator: Bricks, Blocks, Mortar & Cost | FRELUX",
    seoDescription:
      "Calculate blocks, mortar and cost for a wall. Enter wall length, height and block size to get block quantity, mortar bags and a local cost estimate.",
  },
  {
    slug: "plastering-calculator",
    title: "Plastering & Rendering",
    category: "finishes",
    audience: "builders",
    icon: Paintbrush,
    does: "Estimate cement, sand and water quantities for plaster and render areas.",
    enters: "Market, surface area, thickness, mix and allowance.",
    gets: "Wet and dry mortar volume, cement bags, sand and indicative labour.",
    heading: "Plastering Calculator",
    to: "/plastering-calculator",
    navVisible: true,
    seoTitle: "Plastering Calculator: Cement & Sand Bags for Walls | FRELUX",
    seoDescription:
      "How many bags of cement for plastering? Enter wall area, coat thickness and mix to get cement bags, sand and water for internal plaster or external render.",
  },
  {
    slug: "drywall-calculator",
    title: "Drywall & Partitions",
    category: "structure",
    audience: "builders",
    icon: Square,
    does: "Estimate board, framing, fixings and jointing quantities for partitions.",
    enters: "Market, partition dimensions, openings and framing spacing.",
    gets: "Boards, studs, tracks, screws, tape and compound quantities.",
    heading: "Drywall Calculator",
    to: "/drywall-calculator",
    navVisible: true,
    seoTitle: "Drywall Calculator – Boards, Studs & Screws | FRELUX",
    seoDescription:
      "Estimate drywall boards, studs, track, screws and jointing compound. Enter wall or ceiling area to get partition materials and a cost estimate.",
  },
  {
    slug: "paving-calculator",
    title: "Paving & External Works",
    category: "structure",
    audience: "builders",
    icon: Grid3x3,
    does: "Estimate pavers, bedding sand, sub-base and edge units for paved areas.",
    enters: "Area, paver size, bedding and sub-base assumptions.",
    gets: "Paver count, sand and aggregate quantities, and edge units. Includes a step by step animated paving layer sequence.",
    heading: "Paving Calculator",
    to: "/paving-calculator",
    navVisible: true,
    seoTitle: "Paving Calculator – Pavers, Sand & Base | FRELUX",
    seoDescription:
      "Calculate paving quantity, sand bedding and base material. Enter paved area and paver size to get paver counts, jointing sand and a cost estimate.",
  },
  {
    slug: "drainage-calculator",
    title: "External Drainage Takeoff",
    category: "services",
    audience: "engineers",
    icon: Umbrella,
    does: "Estimate gravity pipe, trench, bedding and access chamber quantities.",
    enters: "Pipe runs, diameter, fall and trench assumptions.",
    gets: "Pipe lengths, fall, bedding, excavation and indicative chambers.",
    heading: "Drainage Calculator",
    to: "/drainage-calculator",
    navVisible: true,
    seoTitle: "Drainage Calculator – Pipe, Falls & Trench | FRELUX",
    seoDescription:
      "Calculate external drainage pipe lengths, gradients and trench excavation. Enter run length and fall to get pipe, fittings and excavation quantities.",
  },
  {
    slug: "septic-sizing-calculator",
    seoDescription:
      "Work out preliminary septic tank working and total volumes, plus an indicative soakaway absorption area, from explicit local design inputs.",
    seoTitle: "Septic Tank Size Calculator & Soakaway Area | FRELUX",
    title: "Septic & Soakaway Worksheet",
    category: "services",
    audience: "engineers",
    icon: Droplets,
    does: "Calculate preliminary tank volumes and soakaway area from explicit local design inputs.",
    enters:
      "Occupants, locally approved flow and retention criteria, and soil-loading rate when known.",
    gets: "Working and total tank volumes, plus a conditional indicative absorption area.",
    heading: "Septic and Soakaway Calculator",
    to: "/septic-sizing-calculator",
    navVisible: true,
  },
  {
    slug: "borehole-water-system-estimator",
    title: "Autonomous Borehole & Water Supply",
    category: "services",
    audience: "homeowners",
    icon: Droplets,
    does: "Calculate drilling strata, casing, gravel pack, sanitary grout seal, submersible pump hydraulics, check valves, multi-barrier filtration, overhead rush buffering, and gravity reticulation.",
    enters:
      "Drilling depth, static water level, safe yield, aquifer hydrogeology, occupants, water quality assay, and tower elevation.",
    gets: "Total Dynamic Head (TDH), submersible motor HP, check valve schedule, 4-stage water treatment train, peak rush buffer volume, overhead tank sizing, tap hydrostatic pressure, and complete Bill of Quantities.",
    heading: "Autonomous Borehole & Water Supply System Estimator",
    lede: "Drilling strata, submersible pump hydraulics, multi-barrier filtration, overhead peak rush buffering, and gravity reticulation.",
    eyebrow: "Hydraulic & Civil Infrastructure Engineering",
    seoTitle: "Borehole Cost Calculator: Pump HP, Casing & Tank Stand | FRELUX",
    seoDescription:
      "Estimate a borehole end to end: drilling depth by soil type, casing pipe lengths, submersible pump horsepower (HP) for your well depth, overhead tank size and tank stand cost, filtration, and the gravity pressure left at your taps.",
    to: "/borehole-water-system-estimator",
    navVisible: true,
  },
  {
    slug: "renovation-estimator",
    navVisible: true,
    title: "Renovation Cost Estimator",
    category: "project",
    audience: "homeowners",
    icon: Hammer,
    does: "Measure a refurbishment room by room: strip out and its arisings, plaster, screed, tiling, flooring, ceilings, paint, power points and plumbing points, then price the takeoff at your own supplier rates.",
    enters:
      "The rooms and their length, width and height in metres or feet, the existing wall and floor finish in each room, the work to be done there, the point counts, whether the property is occupied and the year it was completed.",
    gets: "Net quantities with the waste allowance stated beside them, container loads for the arisings, every line unpriced until you enter a price, and tax left as not determined rather than assumed.",
    heading: "Renovation Estimator",
    lede: "Measure a refurbishment room by room, then price it at your own supplier rates. Every quantity states its arithmetic and what is left out.",
    seoTitle: "Renovation Cost Estimator: Room by Room Quantities | FRELUX",
    seoDescription:
      "Measure a renovation room by room in metres or feet: strip out, plaster, screed, tiling, ceilings, paint, power and plumbing points. Load a property template or build a custom room list, then price the takeoff at your own rates.",
    to: "/renovation-estimator",
    benefit: "Room by room · Strip out · Repaint",
  },
  {
    slug: "temporary-works-calculator",
    seoDescription:
      "Estimate formwork contact area, plywood sheet allowance and a simplified scaffold grid from your element dimensions.",
    seoTitle: "Formwork Calculator: Contact Area & Plywood Sheets | FRELUX",
    title: "Formwork & Temporary Works",
    category: "structure",
    audience: "builders",
    icon: Layers,
    does: "Estimate geometric form-contact areas and simplified scaffold quantities.",
    enters: "Element dimensions, scaffold run and working height.",
    gets: "Form-contact area, sheet allowance and a simplified scaffold grid.",
    heading: "Temporary Works Calculator",
    to: "/temporary-works-calculator",
    navVisible: true,
  },
  {
    slug: "insulation-calculator",
    title: "Insulation Takeoff",
    category: "finishes",
    audience: "builders",
    icon: Thermometer,
    does: "Estimate insulation volume and product packs from area and thickness.",
    enters: "Area, product coverage, thickness, layers and cutting allowance.",
    gets: "Gross area, installed volume and pack quantity where entered.",
    heading: "Insulation Calculator",
    to: "/insulation-calculator",
    navVisible: true,
    seoTitle: "Insulation Calculator – Rolls, Batts & Packs | FRELUX",
    seoDescription:
      "Estimate insulation rolls, batts and packs from area and thickness. Enter area, product coverage and cutting allowance to get the quantity to buy.",
  },
  {
    slug: "demolition-calculator",
    title: "Demolition & Debris Takeoff",
    category: "structure",
    audience: "builders",
    icon: Recycle,
    does: "Estimate in-place material volume, loose debris and optional skip loads.",
    enters: "Element dimensions, bulking factor and skip capacity.",
    gets: "In-place volume, loose debris volume and indicative skip loads.",
    heading: "Demolition Calculator",
    to: "/demolition-calculator",
    navVisible: true,
    seoTitle: "Demolition Takeoff – Debris Volume & Skip Loads | FRELUX",
    seoDescription:
      "Estimate demolition debris volume and skip loads before hiring. Enter element dimensions, bulking factor and skip capacity to get in-place and loose volumes.",
  },
  {
    slug: "blueprint-takeoff",
    title: "Blueprint & PDF Plan Takeoff",
    category: "pro",
    audience: "engineers",
    icon: Ruler,
    does: "Measure linear, area and counted quantities from calibrated plan drawings.",
    enters:
      "A PDF or image plan and one known drawing dimension for scale calibration.",
    gets: "A measured takeoff schedule that can be exported as CSV.",
    heading: "Blueprint & PDF Plan Takeoff",
    lede: "Calibrate a drawing, trace linear and area quantities, count items, and export an editable takeoff schedule.",
    eyebrow: "Construction quantity tools",
    seoTitle: "Blueprint Takeoff: Measure Areas & Lengths from PDF Plans",
    seoDescription:
      "Calibrate a construction drawing, trace linear and area quantities, count items, and export an editable takeoff schedule.",
    to: "/blueprint-takeoff",
    navVisible: true,
  },

  // ---------------------------------------------------------------- structure
  {
    slug: "mathematical-plan-elevation",
    title: "Mathematical Plan Elevation",
    category: "structure",
    audience: "engineers",
    icon: Ruler,
    does: "Explore a building elevation from entered dimensions or from a plan it reads and you confirm, with roof geometry and a quantity schedule.",
    enters:
      "Building dimensions, roof pitch, or an uploaded plan to read, plus optional assumed site inputs.",
    gets: "A parametric elevation, preliminary quantities, and costs only for supplier rates you enter.",
    heading: "Mathematical Plan Elevation Engine",
    lede: "Upload the plan or type four measurements. You confirm what the drawing states, the engine does the arithmetic, and the height, roof area, blockwork and concrete follow immediately.",
    eyebrow: "Plan reading with confirmed values · deterministic calculation",
    seoTitle: "Plan Elevation and Material Takeoff Calculator | FRELUX",
    seoDescription:
      "Upload a floor plan or type four measurements to get building height, roof area, blockwork, concrete volumes and a phased material schedule. You confirm every extracted value; the engine does the arithmetic and hands the areas to the painting, screeding, tiling, POP and build-to-roof estimators.",
    to: "/mathematical-plan-elevation",
    benefit: "Reads your plan, then calculates it with its own maths",
    navVisible: true,
  },
  {
    slug: "build-to-roof",
    title: "Build-to-Roof Estimator",
    category: "structure",
    audience: "homeowners",
    icon: Landmark,
    does: "Calculate every major material from foundation through roof in one run: blocks, concrete, steel, roofing and more.",
    enters: "Building size, number of floors and finishing level.",
    gets: "A complete material schedule and cost for the whole structure.",
    eyebrow: "Foundation to roof",
    lede: "Foundation, block walls, structural frame and roof in one estimate, with engineer-ready material schedules and a verified price book behind every rate.",
    seoTitle: "House Construction Cost Calculator: Foundation to Roof",
    seoDescription:
      "Estimate what it costs to build a house or bungalow: blocks, concrete, steel and roofing from foundation to roof, at local rates.",
    to: "/build-to-roof-estimator",
    benefit: "Foundation to roof",
    featured: true,
    navVisible: true,
  },
  {
    slug: "concrete",
    title: "Concrete & Structural",
    category: "structure",
    audience: "builders",
    icon: Hammer,
    does: "Calculate concrete volumes, mix ratios, and quantities for slabs, beams, columns and lintels.",
    enters: "Element dimensions (slab, beam, column) and concrete grade.",
    gets: "Cement bags, sand, granite and required reinforcement.",
    heading: "Structural Engineering Calculator",
    lede: "Size a beam, column or slab from its span and load, see the formula behind every number, and check the section you land on. Preliminary sizing only: a licensed structural engineer must verify anything that gets built.",
    eyebrow: "Engineering Tool",
    seoTitle: "Concrete & Cement Calculator: Bags, Sand & Granite",
    seoDescription:
      "Calculate concrete volume, mix ratio, cement bags, sand, granite and reinforcement for slabs, beams, columns and lintels. Preliminary, not certified design.",
    to: "/structural-calculator",
    navVisible: true,
  },
  {
    slug: "steel-weight",
    title: "Steel Weight & Units",
    category: "structure",
    audience: "engineers",
    icon: Ruler,
    does: "Weigh a steel plate, flat bar, round bar, square bar, equal angle or pipe from its dimensions, and convert lengths and masses on their exact definitions.",
    enters:
      "Shape and dimensions, length, and the steel density, which defaults to 7,850 kg/m3 for carbon steel.",
    gets: "Cross section, volume, mass and mass per metre, the expression behind each figure, and inch, foot and pound conversions.",
    heading: "Steel Weight",
    to: "/steel-weight",
    navVisible: true,
    lede: "What the piece weighs, so it can be priced, lifted and shipped, with mass per metre for the whole schedule.",
    seoTitle: "Steel Weight Calculator: Plate, Bar, Angle and Pipe",
    seoDescription:
      "Weight of a steel plate, bar, angle or pipe from its dimensions at 7,850 kg/m3, with mass per metre and exact inch, foot and pound conversions.",
  },
  {
    slug: "bolt-torque",
    title: "Bolt Torque",
    category: "structure",
    audience: "engineers",
    icon: Ruler,
    does: "Turn a bolt property class into the preload it carries and the torque that produces it, on the ISO 898 stress area.",
    enters:
      "Nominal diameter, an optional pitch, the property class and the nut factor, which defaults to 0.20 for as-received steel.",
    gets: "Stress area, proof stress, preload in kilonewtons and torque in newton metres, with the expression behind each and the friction assumption stated.",
    heading: "Bolt Torque",
    to: "/bolt-torque",
    navVisible: true,
    lede: "The torque a bolt actually takes, derived from its thread and class rather than copied from a chart.",
    seoTitle: "Bolt Torque Calculator: Preload from ISO 898 Stress Area",
    seoDescription:
      "Torque and preload for metric bolts from the ISO 898 stress area, property class proof stress and nut factor, with the expression printed.",
  },
  {
    slug: "cladding",
    title: "Cladding Sheets",
    category: "finishes",
    audience: "builders",
    icon: Layers,
    does: "Count the sheets a wall needs from its cover width, sheet length, end lap and waste, instead of dividing areas and hoping.",
    enters:
      "Wall length and height, the sheet cover width after side lap, the sheet length as bought, the end lap and a waste allowance.",
    gets: "Wall area, sheets across, rows, sheets before and after waste, and the effective sheet length each row is divided by.",
    heading: "Cladding Sheets",
    to: "/cladding",
    navVisible: true,
    lede: "How many cladding sheets to order for a wall, counted sheet by sheet.",
    seoTitle: "Cladding Sheet Calculator: Sheets, Rows and Waste",
    seoDescription:
      "Count cladding sheets for a wall from cover width, sheet length, end lap and waste, with sheets across, rows and the order quantity.",
  },
  {
    slug: "decking",
    title: "Decking Takeoff",
    category: "finishes",
    audience: "builders",
    icon: Square,
    does: "Count decking boards, joists, joist timber and screws from the deck size, board face width, gap and joist centres.",
    enters:
      "Deck length and width, board face width, the gap between boards, board length as bought, joist centres and waste.",
    gets: "Deck area, rows and boards per row, boards to buy, joist count, joist timber length and the screw count, with each expression.",
    heading: "Decking Takeoff",
    to: "/decking",
    navVisible: true,
    lede: "Boards, joists and fixings for a timber deck, counted from the deck itself.",
    seoTitle: "Decking Calculator: Boards, Joists and Screws",
    seoDescription:
      "Decking material takeoff from deck size, board width, gap and joist centres: boards to buy, joist count, joist timber and screws.",
  },
  {
    slug: "water-tank",
    title: "Water Tank Sizing",
    category: "services",
    audience: "homeowners",
    icon: Droplets,
    does: "Size a water tank against demand: what a rectangular or cylindrical tank holds, and how many days it covers for the household.",
    enters:
      "Tank internal dimensions, occupants, litres per person per day and the days of storage the tank has to cover.",
    gets: "Capacity in litres, the requirement, the surplus or shortfall, days covered and whether the tank is sufficient.",
    heading: "Water Tank Sizing",
    to: "/water-tank",
    navVisible: true,
    lede: "Whether a tank is the right size for the household, in litres and days.",
    seoTitle: "Water Tank Size Calculator: Capacity and Days of Storage",
    seoDescription:
      "Size a water tank from its internal dimensions and household demand in litres per person per day, with days of storage covered.",
  },
  {
    slug: "steel-unit-converter",
    title: "Steel Unit Converter",
    category: "structure",
    audience: "engineers",
    icon: Ruler,
    does: "Convert steel between the units a schedule mixes: mass per metre and per foot, plate mass per square metre and per square foot, lengths and masses.",
    enters:
      "Plate thickness, mass per metre, mass per foot, a length in metres or feet and a mass in kilograms or pounds.",
    gets: "Every conversion on its exact definition, with the plate figure at 7,850 kg/m3 and the expression beside it.",
    heading: "Steel Unit Converter",
    to: "/steel-unit-converter",
    navVisible: true,
    lede: "Metres, feet, kilograms and pounds, on the definitions rather than an approximation.",
    seoTitle: "Steel Unit Converter: kg/m, lb/ft, Plate Weight",
    seoDescription:
      "Convert steel mass and length units exactly: kg/m to lb/ft, plate mass per square metre and foot, metres to feet and kilograms to pounds.",
  },
  {
    slug: "rate-analysis",
    title: "Rate Analysis",
    category: "pro",
    audience: "builders",
    icon: Percent,
    does: "Build a unit rate from material, labour and plant, then apply overheads and profit in the order a bill of quantities expects.",
    enters:
      "Material, labour and plant per unit, overhead and profit percentages, and the quantity to price.",
    gets: "Direct cost, overheads, profit, the unit rate, the total for the quantity and the build-up line by line.",
    heading: "Rate Analysis",
    to: "/rate-analysis",
    navVisible: true,
    lede: "A unit rate that shows its parts, so a client can audit it.",
    seoTitle: "Rate Analysis Calculator: Material, Labour, Overheads, Profit",
    seoDescription:
      "Build a construction unit rate from material, labour and plant, apply overheads and profit, and price the quantity, with every step shown.",
  },
  {
    slug: "us-framing-drywall",
    title: "US Framing & Drywall Takeoff",
    category: "structure",
    audience: "builders",
    icon: Ruler,
    does: "Count the material a US wood-frame job needs: studs at 16 or 24 in on centre, plates, 4x8 board with tape, compound and screws, and asphalt shingles by the square, bundle and roll.",
    enters:
      "Wall length and height in feet, stud spacing, waste, extra studs for corners and openings, roof area on the slope, and ridge length.",
    gets: "Studs, plates, sheets, tape, compound and screws, roof squares, bundles, underlayment rolls, nails and ridge cap, each with the expression behind it, plus a labour rate at the national baseline with an optional ZIP.",
    heading: "US Framing and Drywall",
    lede: "The American version of the question: how many studs, sheets and squares, in feet and inches, at US coverage rates.",
    seoTitle: "US Framing, Drywall and Shingle Takeoff",
    seoDescription:
      "US wood-frame takeoff: studs at 16 or 24 in o.c., 4x8 drywall with tape and compound, and asphalt shingles by the square, bundle and roll, with every coverage rate printed.",
    to: "/us-framing-drywall",
    navVisible: true,
    // The assemblies are North American: studs on centre, 4 by 8 board,
    // shingles by the square. Offering it in Lagos or Manchester would put a
    // method those markets do not build beside tools that describe the ones they
    // do. The page stays reachable by its URL for anyone bidding a US job from
    // elsewhere.
    markets: ["US", "CA"],
  },
  {
    slug: "stormwater-soakaway",
    title: "Stormwater & Soakaway Calculator",
    category: "services",
    audience: "engineers",
    icon: CloudRain,
    does: "Size the surface water drain for a roof and yard from your local design rainfall, count gullies, chambers, pipe and trench volumes, and balance a soakaway against a measured infiltration rate.",
    enters:
      "Each surface with its plan area and runoff coefficient, the design rainfall intensity from local data, pipe gradient and roughness, run length, trench sizes, and for a soakaway the infiltration rate, storm depth and pit depth.",
    gets: "Peak runoff by the rational method, the smallest pipe bore that carries it full bore with its velocity checked, gullies, chambers, pipe lengths, excavation, bedding and backfill, and a square soakaway with its half emptying time.",
    heading: "Stormwater and Soakaway",
    lede: "Where the rain off a roof and a yard goes: the pipe that carries it, the pit that takes it into the ground, and the quantities for both.",
    seoTitle: "Stormwater Drain and Soakaway Calculator",
    seoDescription:
      "Rational method runoff from your own local rainfall, Manning pipe sizing with a self-cleansing check, and a BRE 365 soakaway balance, with gullies, chambers and trench volumes for the bill.",
    to: "/stormwater-soakaway",
    navVisible: true,
  },
  {
    slug: "soil-bearing-pile-capacity",
    title: "Soil Bearing and Pile Capacity",
    category: "structure",
    audience: "engineers",
    icon: Layers,
    does: "Turn the values in a soil report into a footing's allowable bearing pressure and a bored pile's shaft, base and allowable capacity.",
    enters: "Footing size and depth with c', φ', unit weight and water table, and for a pile its diameter, length and the borehole layers with cu and α for clay or φ' and β for sand, plus the factors of safety your code sets.",
    gets: "Vesić bearing factors, ultimate and allowable net bearing, a check against the column load, shaft friction layer by layer, base resistance, allowable pile load, and site investigation and piling lines for the BOQ.",
    heading: "Soil Bearing and Pile Capacity",
    lede: "Work the bearing and pile capacity from your soil report, with every step shown for the geotechnical engineer to check.",
    seoTitle: "Soil Bearing Capacity and Pile Capacity Calculator",
    seoDescription: "Footing bearing capacity by the general equation with Vesić, De Beer and Hansen factors, and bored pile shaft and base capacity from borehole layers, using the soil values and factors of safety you enter.",
    to: "/soil-bearing-pile-capacity",
    navVisible: true,
  },
  {
    slug: "lift-traffic",
    title: "Lift Traffic Calculator",
    category: "services",
    audience: "engineers",
    icon: ArrowUpDown,
    does: "Check how many passenger lifts a building needs for the morning peak, by the round trip time method used in CIBSE Guide D.",
    enters:
      "Floors above the entrance, floor height, population per floor, the arrival rate and interval your design guide sets, and the lifts' number, car size, speed, acceleration and door times.",
    gets: "Passengers per trip, probable stops, highest floor reached, round trip time, interval, five minute handling capacity, average wait, the number of lifts that meets both targets, and landing entrances and travel for the BOQ.",
    heading: "Lift Traffic",
    lede: "Find out whether the lifts you have drawn will move the morning rush, before the shafts are fixed.",
    seoTitle:
      "Lift Traffic Calculator: Round Trip Time & Lifts Needed",
    seoDescription:
      "Up-peak lift traffic analysis by the round trip time method: probable stops, highest reversal floor, round trip time, interval, five minute handling capacity, average waiting time and the number of lifts needed.",
    to: "/lift-traffic-calculator",
    navVisible: true,
  },
  {
    slug: "swimming-pool",
    title: "Swimming Pool Calculator",
    category: "structure",
    audience: "builders",
    icon: Waves,
    does: "Measure a rectangular in-ground pool: water, dig, concrete shell, steel, waterproofing, tiles and coping, then size the pump, sand filter and pipes.",
    enters:
      "Length, width, shallow and deep water depths, wall and floor thickness, steel ratio, tile waste and coping, and the turnover time, filtration rate and velocity limits from your pool standard.",
    gets: "Water volume, excavation, blinding, shell concrete, reinforcement, formwork, waterproofing, tiles, waterline band, coping and backfill, plus pump flow, filter area and suction and return bores.",
    heading: "Swimming Pool",
    lede: "Everything a rectangular pool takes, from the hole in the ground to the pump that keeps the water clean.",
    seoTitle: "Swimming Pool Calculator: Volume, Concrete, Tiles and Pump",
    seoDescription:
      "Pool volume, excavation, concrete shell, steel, waterproofing, tiles and coping for a sloping floor pool, with pump flow from turnover time, sand filter area and pipe bores checked for velocity.",
    to: "/swimming-pool-calculator",
    navVisible: true,
  },
  {
    slug: "air-conditioning-load",
    title: "Air Conditioning Load Calculator",
    category: "services",
    audience: "homeowners",
    icon: Snowflake,
    does: "Work out the cooling load of each room from its walls, roof, windows, people and equipment, and pick the split unit size that covers it.",
    enters:
      "Your local design outdoor temperature and moisture, then each room's floor area, ceiling height, outside wall length, window area and direction, shading, roof exposure, occupants and equipment.",
    gets: "Watts and BTU/h per room with the heat broken down by source, the unit size to buy for each room, total tons of refrigeration, pipe sets and the electrical input at peak.",
    heading: "Air Conditioning Load",
    lede: "What size air conditioner each room needs, worked out from the heat that actually comes in: sun on the walls and glass, outside air, people and appliances.",
    seoTitle: "AC BTU Calculator: Air Conditioner Size per Room",
    seoDescription:
      "Room by room cooling load from your own climate data: walls, roof, glass, sun, fresh air, people and equipment, rounded up to the split unit size on sale, with tons and electrical input.",
    to: "/air-conditioning-load-calculator",
    navVisible: true,
  },
  {
    slug: "section-properties",
    title: "Section Properties & Buckling",
    category: "structure",
    audience: "engineers",
    icon: Ruler,
    does: "Get area, second moment of area, section modulus and radius of gyration for a section, then the Euler buckling load and slenderness for the column length.",
    enters:
      "Section type and dimensions, column length, end condition, elastic modulus and yield strength.",
    gets: "Area, I, Z and r, then the effective length factor, KL, slenderness, Euler critical load and whether the column yields before it buckles.",
    heading: "Section Properties and Column Buckling",
    to: "/section-properties",
    navVisible: true,
    lede: "Section properties and the buckling check belong together: the radius of gyration that comes out of the section is the one the column check needs.",
    seoTitle: "Section Properties & Column Buckling Calculator",
    seoDescription:
      "Area, second moment of area, section modulus and radius of gyration, then the Euler buckling load and slenderness for the column length and end condition.",
  },
  {
    slug: "beam-analysis",
    title: "Beam Analysis",
    category: "structure",
    audience: "engineers",
    icon: Ruler,
    does: "Work out the reactions, shear force, bending moment and deflection of a single span under a uniform and a point load.",
    enters:
      "Span, support type, uniform load, point load and position, and the section's E, width and depth.",
    gets: "Both reactions or the fixed-end moment, the largest shear, moment and deflection with their positions, a span/250 or span/180 guide, and shear, moment and deflection diagrams.",
    heading: "Beam Analysis",
    lede: "Enter a span and its loads to see the reactions, the shear and moment diagrams and how far the beam sags, with the closed-form expression printed beside each figure.",
    eyebrow: "Structural analysis",
    seoTitle: "Beam Calculator: Shear, Moment & Deflection | FRELUX",
    seoDescription:
      "Free beam analysis for simply supported and cantilever spans: reactions, shear force, bending moment and deflection diagrams from the closed-form expressions.",
    to: "/beam-analysis",
    navVisible: true,
  },
  {
    slug: "concrete-slab-takeoff",
    title: "Concrete Slab Takeoff",
    category: "structure",
    audience: "builders",
    icon: Hammer,
    does: "Estimate measured slab concrete volume and material quantities from a specified mix and optional engineer-provided rebar schedule.",
    enters:
      "Slab dimensions, specified mix ratio, additional allowance and optional bar schedule.",
    gets: "Wet concrete volume, whole cement-bag procurement count, sand, coarse aggregate and scheduled rebar weight. Includes a step by step animated build sequence for the element.",
    to: "/concrete-takeoff-calculator",
    benefit: "Free quantity takeoff",
    seoTitle:
      "Concrete Slab Calculator: Volume, Cement Bags & Aggregate",
    seoDescription:
      "Estimate measured slab concrete volume, cement bags, sand, coarse aggregate and scheduled rebar weight from your own dimensions and mix, with a step by step animated build sequence for slabs, beams, columns and footings.",
    navVisible: true,
  },
  {
    slug: "earthworks-cut-fill",
    title: "Earthworks Cut & Fill",
    category: "structure",
    audience: "engineers",
    icon: Ruler,
    does: "Calculate cut, fill and haul quantities from surveyed or designed cross-sections.",
    enters:
      "Station chainages, cut/fill areas and project-specific bulking/shrinkage factors.",
    gets: "Average-end-area cut, compacted fill, loose haul and a qualified reuse balance.",
    heading: "Earthworks: Cut & Fill",
    lede: "Enter cross-section areas from a survey or design and site-specific material factors. FRELUX calculates interval volumes with the average end-area method, without guessing soil behavior.",
    eyebrow: "Measured survey takeoff",
    seoTitle: "Earthworks Cut & Fill Estimator | FRELUX",
    seoDescription:
      "Calculate surveyed cut and fill quantities from cross-section areas, chainages and project-specific bulking and shrinkage factors.",
    to: "/earthworks-cut-fill",
    navVisible: true,
  },
  {
    slug: "roof-framing",
    title: "Roof Framing & Board Feet",
    category: "structure",
    audience: "builders",
    icon: Umbrella,
    does: "Lay out timber quantities for regular rectangular gable or equal-pitch hip roofs, with a step by step animated framing and bracing sequence.",
    enters:
      "Measured building dimensions, pitch, rafter spacing and timber sections.",
    gets: "Common, jack, hip and ridge member counts, lengths, linear metres and board feet. Includes a step by step animated framing and bracing sequence.",
    heading: "Roof Framing & Board Feet",
    lede: "Plan member quantities from a measured rectangular roof, requested rafter spacing, and your selected timber sections. Geometry and board feet stay visible, while complex valleys remain tied to your verified drawing or schedule.",
    eyebrow: "Roof structure takeoff",
    seoTitle: "Roof Framing & Board-Foot Calculator | FRELUX",
    seoDescription:
      "Calculate common, jack, hip and ridge member layouts, lengths, linear metres and board feet for a measured gable or hip roof, with a step by step animated roof build sequence.",
    to: "/roof-framing-calculator",
    navVisible: true,
  },
  {
    slug: "roof-covering",
    title: "Roof Covering Calculator",
    category: "structure",
    audience: "builders",
    icon: Umbrella,
    does: "Count the roofing sheets for a gable, hip, mono-pitch or flat roof in long-span aluminium, stone-coated tiles, GI sheets or shingles, with the ridge caps, hip caps, screws and fascia that go with them.",
    enters:
      "Building length and width, eave overhang, roof type, pitch, roofing material and sheet waste.",
    gets: "Roof area plane by plane, sheets or pieces to order, long-span linear metres cut to the slope, ridge and hip lengths with trim allowance, roofing screws and fascia board, with a 3D view of the roof.",
    heading: "Roof Covering",
    lede: "The sheets, trims and fixings for the roof you are covering, counted by the same rules as the whole-building estimate.",
    eyebrow: "Roof covering takeoff",
    seoTitle:
      "Roofing Calculator: Sheets, Long-Span & Stone-Coated Tiles",
    seoDescription:
      "Calculate roofing sheets, long-span aluminium linear metres, ridge caps, hip caps, roofing screws and fascia for gable, hip and mono-pitch roofs from the plan size and pitch.",
    to: "/roof-covering-calculator",
    navVisible: true,
  },
  {
    slug: "roof-geometry-editor",
    title: "3D Roof Geometry Editor",
    category: "structure",
    audience: "engineers",
    icon: Box,
    does: "Shape a roof in 3D and measure its planes, eaves, verges, ridge, hips and rafter length, then trace irregular wings and porches section by section, each with its own pitch.",
    enters:
      "Building length, width, overhang, eave height, roof type and pitch, and optionally a traced outline on the canvas with its scale and a pitch for each section.",
    gets: "A rotatable 3D model, sloped and plan area of every plane, edge lengths, rise and common rafter, and the plan and sloped area of each traced section checked against the model.",
    heading: "3D Roof Geometry",
    lede: "See the roof before it is built, and measure the parts a rectangle cannot describe.",
    eyebrow: "Roof geometry and tracing",
    seoTitle: "3D Roof Geometry Editor and Roof Area Tracer",
    seoDescription:
      "Model gable, hip and mono-pitch roofs in 3D, measure roof planes, ridges, hips, eaves and rafters, and trace irregular roof sections with their own pitch to get sloped areas.",
    to: "/roof-geometry-editor",
    navVisible: true,
  },
  {
    slug: "suspended-slab-stair",
    title: "Suspended Slab & Stair Takeoff",
    category: "structure",
    audience: "engineers",
    icon: Layers,
    does: "Design and measure an upper-floor slab and its dog-leg stair: thickness, bars, steps and half landing to your market's codes, then the concrete, steel, formwork and props.",
    enters:
      "Floor length and width, number of suspended floors, floor-to-floor height, panel span, stair width, concrete grade, cover and waste.",
    gets: "Slab thickness and stair waist with their deflection checks, risers and goings checked against the stair code, concrete and mix materials, bars by diameter in stock lengths, binding wire, formwork, props and labour measures.",
    heading: "Suspended Slab and Stair",
    lede: "The upper floor and the stair that reaches it, designed to your market's codes and measured for the bill.",
    eyebrow: "Upper-floor concrete takeoff",
    seoTitle:
      "Suspended Slab & Staircase Calculator: Concrete & Rebar",
    seoDescription:
      "Calculate suspended slab thickness, stair risers, goings and waist, then concrete, cement, reinforcement by bar size, formwork and props for upper floors and dog-leg stairs.",
    to: "/suspended-slab-stair-takeoff",
    navVisible: true,
  },
  {
    slug: "building-typology-comparison",
    title: "Building Typology Comparison",
    category: "structure",
    audience: "homeowners",
    icon: Building2,
    does: "Compare the walls of one house built four ways: RC frame with block infill, light timber frame, light-gauge steel and insulated cavity wall, side by side.",
    enters:
      "Building length and width, floor height, number of floors, internal wall length, door and window area, and the systems to compare.",
    gets: "Every wall material for each system with its quantity, wall thickness and the floor area it takes, whether the wall is insulated, combustible or needs wet trades, and the standards each system follows.",
    heading: "Building Typology Comparison",
    lede: "Block, timber, steel or brick cavity: the same house, measured in each, before you choose.",
    eyebrow: "Building system comparison",
    seoTitle:
      "Building System Comparison: Block vs Timber Frame vs Steel Frame vs Cavity Wall",
    seoDescription:
      "Compare wall materials for an RC frame with block infill, light timber frame, light-gauge steel and insulated cavity wall on the same house, with wall thickness and floor area for each.",
    to: "/building-typology-comparison",
    navVisible: true,
  },
  {
    slug: "joinery-metalwork",
    title: "Joinery, Glass & Metalwork Estimator",
    category: "finishes",
    audience: "builders",
    icon: Hammer,
    does: "Count kitchen cabinets, wardrobe doors, balustrades, burglary proof, security doors and aluminium windows the way a fabricator quotes them, priced from your own rates.",
    enters:
      "Kitchen base and worktop runs, wall unit count, wardrobe run and height, railing run and height, burglary and window openings, security door count, and your fabricator rates.",
    gets: "Cabinet and door counts, worktop and rail runs, post and bar counts, burglary and glazed areas, and a priced total for the lines you rate.",
    heading: "Joinery, Glass & Metalwork Estimator",
    lede: "Fabricated work is quoted, not listed, so this tool returns the quantities a fabricator prices against: cabinets at the 600 mm trade module, wardrobe doors and bays, balustrade posts at the 1.8 m spacing with bars at 110 mm centres, burglary bars at 100 mm and 300 mm, and window area by opening. Enter your own rates and the priced lines add up; leave them blank and each line stays a quantity.",
    eyebrow: "Fabricated fittings",
    seoTitle: "Joinery, Glass & Metalwork Estimator | FRELUX",
    seoDescription:
      "Count kitchen cabinets, wardrobe doors, balustrades, burglary proof, security doors and aluminium windows from your runs and openings, then price them from your own fabricator rates.",
    to: "/joinery-metalwork",
    navVisible: true,
  },
  {
    slug: "timber-frame",
    title: "Timber Frame & Carpentry Takeoff",
    category: "structure",
    audience: "builders",
    icon: Hammer,
    does: "Count studs, plates, noggings, lintels, sheathing and fixings from measured wall runs, priced from your market's own timber rate.",
    enters:
      "Wall run lengths and heights, openings, stud section, centres, plates, noggings, sheathing and waste.",
    gets: "Stud, plate, nogging and lintel lengths, sheathing area and sheets, fixing weight, and a priced total where the market has a timber rate.",
    heading: "Timber Frame & Carpentry Takeoff",
    lede: "Type each wall run, set the section and centres, and the takeoff follows: studs at your spacing with one at each end, plates the full length, noggings between them, lintels cut at opening width plus bearing, sheathing to the net face. Heights and spans that need an engineer are flagged with the ratio that raised them, never assumed.",
    eyebrow: "Carpentry and framing",
    seoTitle: "Timber Frame & Carpentry Takeoff Calculator | FRELUX",
    seoDescription:
      "Count studs, plates, noggings, lintels, sheathing and fixings from your wall runs, with the quantity behind every line and a price from your market's own timber rate.",
    to: "/timber-frame",
    navVisible: true,
  },
  {
    slug: "steel-framing",
    title: "Steel Framing Calculator",
    category: "structure",
    audience: "builders",
    icon: Building2,
    does: "Count cold-formed steel studs, tracks, headers, cripples, bridging, joists, rafters, screws, anchors and boards from your wall runs, with cut lengths and steel mass.",
    enters:
      "Wall runs with their heights and openings, the stud, track and header sections, the centres, and optionally a floor and a gable roof.",
    gets: "A member schedule with cut lengths, mass by section, stock bars or roll-formed lengths, screws, anchors, boards and a price only at the rates you enter.",
    heading: "Steel Framing Calculator",
    lede: "Light gauge steel walls, floor joists and gable rafters counted the way a framer lays them out: studs at your centres, kings and jacks at openings, headers, cripples, bridging rows and anchors. Every line shows how it was counted. Section sizes and spans stay an engineer's decision.",
    eyebrow: "Light gauge steel",
    seoTitle: "Steel Framing Calculator: Metal Studs, Track and Weight | FRELUX",
    seoDescription:
      "Free light gauge steel framing calculator. Count metal studs, track, headers, bridging, joists, rafters, screws and anchors from your walls, with cut lengths, steel weight and stock lengths.",
    to: "/steel-framing-calculator",
    benefit: "Studs · Track · Weight",
    featured: true,
    navVisible: true,
  },
  {
    slug: "foundation-designer",
    title: "Foundation Designer",
    category: "structure",
    audience: "engineers",
    icon: Ruler,
    does: "Size and cost a foundation: strip, pad or raft for your building.",
    enters: "Building dimensions, floors and soil condition.",
    gets: "Foundation dimensions, excavation, concrete and cost.",
    heading: "Foundation Design Calculator",
    lede: "Preliminary strip, pad, and raft sizing estimates using assumed or user-entered soil bearing capacity. Not a certified geotechnical or structural design or code-compliance check.",
    eyebrow: "Engineering Tool",
    seoTitle: "Foundation Calculator: Strip, Pad & Raft Sizing and Cost",
    seoDescription:
      "Size a strip, pad or raft foundation and get dimensions, excavation, concrete and cost. A preliminary estimate, not a certified geotechnical design.",
    to: "/foundation-calculator",
    navVisible: true,
  },
  {
    slug: "slab-prop-formwork",
    title: "Slab Props & Acrow Formwork",
    category: "structure",
    audience: "builders",
    icon: Ruler,
    does: "Work out the Acrow props, bearers, deck and column restraint for slabs, beams and columns, bought or rented, before you pour.",
    enters:
      "Slab, beam and column sizes, headroom, prop grid, deck and bearer system, and whether you buy or rent.",
    gets: "Prop size and count, a wet concrete load check, deck pieces, bearers, push-pull props and clamps, release oil, buy vs rent and bamboo comparisons.",
    heading: "Slab Props & Acrow Steel Formwork Calculator",
    lede: "Propping and formwork takeoff for slabs, beams and columns: Acrow prop size for your headroom, props counted where an erector sets them, a load check per prop, and purchase or hire pricing side by side.",
    benefit: "Props · Deck · Buy or rent",
    eyebrow: "Temporary Works",
    seoTitle: "Acrow Prop & Formwork Calculator | FRELUX",
    seoDescription:
      "Acrow prop and formwork calculator for slabs, beams and columns: prop size for your headroom, prop count, wet concrete load check, deck boards or steel panels, clamps, and buy or rent pricing at your rates.",
    to: "/slab-prop-formwork-calculator",
    navVisible: true,
  },
  {
    slug: "external-scaffolding",
    title: "External Scaffolding",
    category: "structure",
    audience: "builders",
    icon: Layers,
    does: "Size the external access scaffold for an elevation, in steel tube or bamboo.",
    enters:
      "The elevation length and height, bay and lift spacing, deck width, ties and netting.",
    gets: "Standards, ledgers, transoms, boards, couplers or bamboo poles and lashings, wall ties, and cost at your rates.",
    heading: "External Scaffolding Estimator",
    lede: "Access scaffold takeoff for one elevation: steel tube and fitting or lashed bamboo, with the frame, the deck, the ties and the cost at your own rates.",
    benefit: "Tube · Bamboo · Ties",
    eyebrow: "Temporary Works",
    seoTitle: "External Scaffolding Estimator: Tube or Bamboo | FRELUX",
    seoDescription:
      "Estimate external scaffold materials for an elevation: standards, ledgers, transoms, boards, couplers or bamboo poles and lashings, wall ties and netting, with cost at your rates.",
    to: "/external-scaffolding-calculator",
    navVisible: true,
  },
  {
    slug: "retaining-wall",
    title: "Retaining Wall Calculator",
    category: "structure",
    audience: "engineers",
    icon: BrickWall,
    does: "Size a retaining wall footing, stem, reinforcement and drainage.",
    enters: "Wall length and height, soil type and stem construction.",
    gets: "Footing concrete, blocks, rebar and weep holes with the rule behind each quantity.",
    heading: "Retaining Wall Material Calculator",
    lede: "Size the footing, stem, reinforcement and drainage for a retaining wall, then cost the materials at your own prices.",
    seoTitle: "Retaining Wall Calculator: Materials & Cost Estimator",
    seoDescription:
      "Work out footing concrete, blocks, reinforcement and weep holes for a retaining wall from wall length, height and soil type. Soil type widens the recommended footing, and every quantity shows the rule behind it.",
    to: "/retaining-wall-calculator",
    navVisible: true,
  },
  {
    slug: "parapet-fascia",
    title: "Parapet & Concrete Fascia",
    category: "structure",
    audience: "builders",
    icon: BrickWall,
    does: "Take off blocks, concrete, steel, formwork and coping for a roof or balcony parapet, with the fascia at the slab edge.",
    enters:
      "The parapet run and height, how it is built (blockwork, cast in place or precast), the coping and render, and the fascia depth.",
    gets: "Blocks or concrete volume, cement in your market's bag size, sand, aggregate, 12 mm bar lengths, formwork, damp proof course and the standard cited for your market.",
    heading: "Parapet & Concrete Fascia Calculator",
    lede: "Measure a parapet run and the fascia below it, then buy the blocks, concrete, steel and formwork it needs, priced at your own supplier rates.",
    seoTitle:
      "Parapet Wall Calculator: Blocks, Concrete, Steel & Fascia",
    seoDescription:
      "Work out blocks, concrete, cement, sand, aggregate, reinforcement, formwork and coping for a parapet, plus the concrete fascia at the slab edge. Choose blockwork, cast in place or precast and see every quantity with its rule.",
    to: "/parapet-fascia-calculator",
    navVisible: true,
  },
  {
    slug: "icf-wall-estimator",
    title: "ICF Wall Estimator",
    category: "structure",
    audience: "builders",
    icon: Building2,
    does: "Work out form blocks, concrete core, rebar grids, alignment bracing, and envelope ratings for Insulated Concrete Form walls.",
    enters:
      "Wall dimensions, core cavity width, corner counts, window/door openings, and rebar spacing.",
    gets: "Straight and corner blocks, ready-mix concrete m³, rebar schedules, turnbuckle bracing, rough bucking, and continuous R-value scorecard.",
    heading: "ICF Wall Estimator & Takeoff",
    lede: "Deterministic takeoff for Insulated Concrete Form (ICF) construction: form blocks, concrete pump volume, reinforcement schedules, alignment bracing, and envelope ratings calculated from the foam, core and lining you enter.",
    benefit: "Blocks · Core m³ · Rebar",
    eyebrow: "Structural Engineering",
    seoTitle: "ICF Block Calculator: Insulated Concrete Form Walls",
    seoDescription:
      "How many ICF blocks do you need? Get insulated concrete form blocks, core concrete, rebar and bracing for ICF walls, foundations and basements.",
    to: "/icf-wall-estimator",
    navVisible: true,
  },
  {
    slug: "eifs-wall-estimator",
    title: "EIFS / ETICS Wall Estimator",
    category: "finishes",
    audience: "builders",
    icon: Layers,
    does: "Calculate fluid WRB, continuous insulation boards, fiberglass mesh, base coat, synthetic acrylic finish, and accessories for EIFS and ETICS facades.",
    enters:
      "Wall perimeter, height, outside corners, substrate type, insulation chemistry, thickness, finish texture, and window/door openings.",
    gets: "Itemized physical takeoff: WRB pails, rigid insulation boards and bundles, dual adhesive and mechanical fixings, standard and high-impact armor mesh, base coat and acrylic finish pails, weep screeds, corner beads, and continuous R-value scorecard.",
    heading: "EIFS / ETICS Wall Estimator & Takeoff",
    lede: "Deterministic material takeoff and building envelope scorecard for Exterior Insulation and Finish Systems (EIFS) and External Thermal Insulation Composite Systems (ETICS): weather barriers, continuous insulation, dual fixings, reinforcing mesh, textured finish coats, and thermal performance.",
    eyebrow: "Exterior Envelopes",
    seoTitle: "EIFS Calculator: EIFS & ETICS Material Estimator",
    seoDescription:
      "Estimate EIFS and ETICS materials: WRB, foam insulation boards, mesh, base coat, finish coat and trims, with the wall R-value.",
    to: "/eifs-wall-estimator",
    navVisible: true,
  },
  {
    slug: "defs-calculator",
    title: "DEFS Calculator",
    category: "finishes",
    audience: "builders",
    icon: Layers,
    does: "Calculate cement board, corrosion-resistant screws, alkali-resistant seam tape, weep screed, reinforcing mesh, polymer-modified base coat, primer and textured finish for Direct-Applied Exterior Finish Systems.",
    enters:
      "Facade length and height, the substrate (cement board, exterior gypsum or masonry), finish texture, opening sizes and counts, and the cutting allowance.",
    gets: "Boards, screws and seam tape (omitted over masonry), track and bead pieces, mesh with its overlap, base coat, primer and finish in kg with pack counts, and an itemised BOQ priced from your own market where a rate exists.",
    heading: "DEFS (Direct-Applied Exterior Finish System) Calculator",
    lede: "The EIFS finish build-up without the foam: mesh and polymer-modified base coat applied directly to cement board, exterior gypsum or masonry, with board joints taped and a textured acrylic or silicone coat on top.",
    eyebrow: "Exterior Finish Systems",
    seoTitle:
      "DEFS Calculator: Direct-Applied Exterior Finish System Estimator (2026)",
    seoDescription:
      "Calculate cement board, fiberglass mesh, base coat, and finish quantities for Direct-Applied Exterior Finish Systems (DEFS). Free, instant BOQ with local market prices.",
    to: "/defs-calculator",
    navVisible: true,
  },
  {
    slug: "plaster-render-calculator",
    title: "Plaster & Render Systems Calculator",
    category: "finishes",
    audience: "builders",
    icon: Layers,
    does: "Calculates gypsum plaster (Gipsputz), exterior render (Außenputz) and Tyrolene as layered systems: primer, plaster or topcoat, fibreglass mesh, beads, sealer, with regional bag and pail packaging.",
    enters:
      "System, net wall area or length x height, substrate (AAC, clay brick, sandcrete, concrete, EPS, mineral wool), thickness or topcoat grain, corners and reveal perimeters, waste and wet-zone status.",
    gets: "Layer-by-layer quantities in kg, litres, m² and linear metres, pack counts in the market's own bag, pail and bead sizes, primer requirement with its reason, and explicit warnings where a system is unsuitable or a rate is product-specific.",
    heading: "Plaster and Facade Render Calculator",
    lede: "Three plaster systems, calculated the way they are actually built: gypsum interior plaster to EN 13279, exterior render to EN 15824 with mesh and grain-based topcoat, and Tyrolene over a sand-cement backing, each packaged for the market you buy in.",
    eyebrow: "Plaster & Render",
    seoTitle:
      "German Plaster & Render Calculator: Gipsputz, Außenputz",
    seoDescription:
      "Calculate gypsum plaster, exterior render and Tyrolene material quantities by layer: primer, plaster, mesh, beads and topcoat, with 25 kg bags, 50 lb bags and 5-gallon pails by market.",
    to: "/plaster-render-calculator",
    navVisible: true,
  },
  {
    slug: "soffit-gutter",
    title: "Soffit, Fascia & Gutter",
    category: "structure",
    audience: "builders",
    icon: Droplets,
    does: "Turn the eaves perimeter into fascia, gutter and soffit quantities.",
    enters:
      "Roof perimeter or building footprint, eaves overhang and soffit material.",
    gets: "Fascia and gutter runs, soffit area, downpipes and brackets.",
    heading: "Soffit, Fascia & Gutter Estimator",
    lede: "Turn the eaves perimeter into fascia, gutter, soffit area, downpipes and brackets, ready to price.",
    seoTitle: "Soffit, Fascia and Rainwater Gutter Cost Estimator | FRELUX",
    seoDescription:
      "Estimate fascia board, rainwater gutter, soffit panels, downpipes and brackets from the roof perimeter and eaves overhang, with a 5% cutting allowance and downpipes every 12 m.",
    to: "/rainwater-gutter-soffit-cost-estimator",
    navVisible: true,
  },
  {
    slug: "water-tower-staging",
    title: "Overhead Water Tank Staging",
    category: "structure",
    audience: "engineers",
    icon: Droplets,
    does: "Calculate dead load, wind overturning safety, pad footing sizes and a preliminary steel or concrete bill of quantities for overhead water towers, with a step by step animated build sequence.",
    enters:
      "Tank capacity, staging elevation height, tower material, and leg spread.",
    gets: "Dead load in kN, wind overturning factor, pad footing size, leg section and utilisation, steel or concrete quantities, and a step by step animated build sequence.",
    heading: "Borehole & Overhead Water Tank Staging Estimator",
    lede: "Structural physics dead load estimation, wind safety cross-bracing, and material Bill of Materials for elevated water towers.",
    eyebrow: "Structural & Plumbing Engineering",
    seoTitle: "Overhead Water Tank Staging & Tower Estimator | FRELUX",
    seoDescription:
      "Dead load, wind overturning factor, pad footing sizes and leg sections for elevated steel or concrete water tank towers, with a material bill of quantities and a step by step animated build sequence of the eight site steps.",
    to: "/water-tower-staging-estimator",
    navVisible: true,
  },
  {
    slug: "diaspora-budget-tracker",
    title: "Diaspora Budget & Inflation Tracker",
    category: "project",
    audience: "homeowners",
    icon: Globe2,
    does: "Track overseas construction funds against local currency inflation, parallel exchange rates, and on-site material deviations.",
    enters:
      "Foreign sponsor budget, parallel and official exchange rates, annual inflation %, timeline, and milestone costs.",
    gets: "Exchange rate gap spread, compound inflation multiplier, forward projected target budget, and variance health.",
    heading: "Diaspora Construction Budget & Inflation Tracker",
    lede: "Protect cross-border remittances against local currency volatility, black market exchange spreads, and compounding material inflation.",
    eyebrow: "Diaspora Escrow Finance",
    seoTitle: "Diaspora Construction Budget & Inflation Tracker | FRELUX",
    seoDescription:
      "Track overseas construction funds against local currency inflation, parallel exchange rates, and on-site material cost deviations.",
    to: "/diaspora-budget-tracker",
    navVisible: true,
  },
  {
    slug: "conduit-wiring",
    title: "Conduit & Wiring Loops",
    category: "services",
    audience: "builders",
    icon: Cable,
    does: "Convert floor area and point counts into conduit, cable and accessory quantities.",
    enters: "Floor area, lighting points and socket points.",
    gets: "Conduit lengths, 1.5 mm and 2.5 mm cable coils, boxes, switches and sockets.",
    heading: "Electrical Conduit & Wiring Estimator",
    lede: "Convert floor area or Manhattan wall-routed device layouts into conduit lengths, cable coils, boxes, switches and sockets.",
    seoTitle: "Electrical Conduit and Wiring Material Estimator | FRELUX",
    seoDescription:
      "Estimate PVC conduit, 1.5 mm and 2.5 mm cable coils, junction boxes, switch plates and sockets from floor area and your lighting and socket point counts.",
    to: "/electrical-conduit-wiring-estimator",
    navVisible: true,
  },
  {
    slug: "steel-beam-weight",
    title: "Steel I-Beam Weight",
    category: "structure",
    audience: "engineers",
    icon: Ruler,
    does: "Convert span and profile into kilograms, tonnes and cost.",
    enters:
      "Profile, span length, number of beams and your merchant rate per tonne.",
    gets: "Total mass in kg and tonnes with a cost at your own rate.",
    heading: "Structural Steel I-Beam Weight & Cost Calculator",
    lede: "Convert span and profile into kilograms, then tonnes, then a cost at your own merchant rate.",
    seoTitle: "Structural Steel I-Beam Weight and Cost Calculator | FRELUX",
    seoDescription:
      "Calculate the mass of IPE and universal beam sections from span length and nominal weight per metre, and cost them at your steel merchant's rate per tonne.",
    to: "/structural-steel-i-beam-calculator",
    navVisible: true,
  },
  {
    slug: "foundation-estimate",
    title: "Foundation Cost Estimate",
    category: "structure",
    audience: "homeowners",
    icon: Landmark,
    does: "Estimate the full cost of completing your foundation stage.",
    enters: "Plot size and foundation type.",
    gets: "Line-by-line foundation cost breakdown with current prices.",
    heading: "Foundation Estimator",
    lede: "Enter your measured concrete volume, wall area, hardcore and formwork. The engine splits concrete into cement, sand and granite with the visible mix ratio and every constant shown, sizes blocks from the blocks-per-m² rule, and prices from the shared material database. Estimation only: not foundation design.",
    seoTitle:
      "Foundation Cost Estimator: Concrete, Blocks & Hardcore",
    seoDescription:
      "Deterministic foundation material estimation: enter your measured concrete volume, wall area, hardcore and formwork and get cement, sand, granite, blocks and formwork quantities with the mix ratio, dry factor and every step shown. Estimation only: not foundation design.",
    to: "/foundation",
    navVisible: true,
  },
  {
    slug: "reinforcement",
    seoDescription:
      "Calculate rebar lengths, steel weight in tonnes and binding wire for structural elements, with the cost of the steel at your market's rates.",
    seoTitle: "Rebar Calculator: Steel Tonnage & Binding Wire | FRELUX",
    title: "Reinforcement / Steel",
    category: "structure",
    audience: "builders",
    icon: BarChart3,
    does: "Calculate rebar quantities, weights and binding wire for structural elements.",
    enters: "Element type and dimensions, bar spacing.",
    gets: "Lengths and tonnage of steel needed, with cost. Includes a step by step animated cage build sequence.",
    to: "/reinforcement",
    navVisible: true,
  },

  {
    slug: "tall-building-structure",
    title: "Tall Building Structure",
    category: "structure",
    audience: "engineers",
    icon: Building2,
    does: "Screen a high rise from entered geometry: the lateral system the height calls for, ASCE 7 wind base shear and drift, seismic base shear, raft and pile foundation sizing, quantities and a build programme.",
    enters:
      "Floors above ground, typical and ground floor heights, plan length and width, concrete fck, the soil type, the mapped accelerations SDS and SD1, and the occupancy category.",
    gets: "The lateral system for the height, wind and seismic base shear with drift, raft thickness and the pile schedule, the concrete and reinforcement quantities, and a programme, with the method and every assumption shown. It is a deterministic screening check, not a structural design.",
    heading: "Skyscraper Structure and Foundation Calculator",
    lede: "Size the lateral system, foundation and programme of a high rise from the geometry you enter. Wind and seismic demand are computed with published relationships, then checked against drift, stability and pile capacity limits. This is a screening calculation, not a structural design.",
    eyebrow: "Deterministic engineering · codes cited · no AI estimates",
    seoTitle: "Skyscraper Structure and Foundation Calculator | FRELUX",
    seoDescription:
      "Screen a high rise from entered geometry: lateral system by height, ASCE 7 wind base shear and drift, seismic base shear, raft and pile foundation sizing, quantities and a build programme. Deterministic engineering arithmetic, not a structural design.",
    to: "/tall-building-structure",
    benefit: "Wind , Seismic , Piles",
    navVisible: true,
  },

  // ---------------------------------------------------------------- services
  {
    slug: "electrical",
    title: "Electrical Wiring",
    category: "services",
    audience: "builders",
    icon: Zap,
    does: "Calculate wiring, conduits, sockets, switches and lighting points for a building.",
    enters: "Number of rooms and points per room.",
    gets: "Full electrical material list and cost.",
    heading: "Electrical Wiring Estimator",
    lede: "Enter your point counts and estimated average cable runs. The engine sizes each cable category separately, counts circuits and accessories from your inputs, and shows every step of the calculation. Estimation only: not professional electrical design.",
    seoTitle:
      "Electrical Wiring Calculator: Cable, Conduit & Breakers",
    seoDescription:
      "Deterministic electrical material estimation: enter your lighting points, socket points and average cable runs and get separate cable, conduit, junction box, breaker and accessory quantities with a full calculation breakdown. Estimation only: not electrical design.",
    to: "/electrical",
    navVisible: true,
  },
  {
    slug: "plumbing",
    title: "Plumbing",
    category: "services",
    audience: "builders",
    icon: ShowerHead,
    does: "Calculate pipes, fittings and sanitary ware for a complete plumbing installation.",
    enters: "Number of bathrooms, kitchens and water points.",
    gets: "Complete plumbing material list and cost.",
    heading: "Plumbing Estimator",
    lede: "Enter your fixture counts and the total pipe run you measured for each category. The engine sizes each pipe category separately, applies the visible waste and fitting allowances, and shows every step. Estimation only: not professional plumbing design.",
    seoTitle:
      "Plumbing Calculator: Rough-In Pipes, Fittings & Valves",
    seoDescription:
      "Deterministic plumbing material estimation: enter fixture counts and your measured pipe runs and get separate pipe, fitting, valve and connection-kit quantities with a full calculation breakdown. Estimation only: not plumbing design.",
    to: "/plumbing",
    navVisible: true,
  },
  {
    slug: "solar",
    title: "Solar PV Estimator",
    category: "services",
    audience: "homeowners",
    icon: Sun,
    does: "Size a solar system and calculate panels, batteries and inverter cost.",
    enters: "Your appliances, daily usage hours and location.",
    gets: "Panel count, battery bank, inverter size and total cost.",
    heading: "Solar/PV Roofing Estimator",
    lede: "A complete solar installation estimate from sourced data: fit panels to your roof or size the array for your daily energy target, then get every material quantity: rails, clamps, connectors, DC/AC cabling, breakers, surge protection, earthing, batteries: with configured prices. Nothing is guessed, and unpriced components are reported honestly.",
    seoTitle: "Solar Panel Calculator: Panels, Inverter & Battery | FRELUX",
    seoDescription:
      "Plan a complete solar installation: panels that fit your roof or sized for your energy target, daily energy yield, inverter and strings, and every material quantity: rails, clamps, connectors, cabling, breakers, surge protection, earthing, batteries: with sourced prices. Nothing is guessed.",
    to: "/solar-pv-estimator",
    benefit: "Panels · Batteries · Cost",
    featured: true,
    navVisible: true,
  },
  {
    slug: "generator",
    title: "Backup Power / Generator",
    category: "services",
    audience: "homeowners",
    icon: Plug,
    does: "Find the right generator size and running cost for your home or site.",
    enters: "Appliances you need to power and usage hours.",
    gets: "Recommended generator size, fuel consumption and cost.",
    heading: "Generator & Power Backup Estimator",
    lede: "Choose your generator bracket from your own load assessment and give the measured cable run. The engine lists generator units, ATS, battery and cable with waste visible, and prices from the shared material database. It never sizes the generator: estimation only, not an installation design.",
    seoTitle:
      "Backup Power Estimator: Generator, ATS, Batteries & Cable",
    seoDescription:
      "Deterministic backup power material estimation: choose your generator bracket from your own load assessment, give the measured cable run, and get generator, ATS, battery and cable quantities with waste shown. The engine never sizes the generator: estimation only, not an installation design.",
    to: "/generator",
    navVisible: true,
  },
  {
    slug: "heat-comfort",
    title: "Heat & Comfort",
    category: "services",
    audience: "homeowners",
    icon: Thermometer,
    does: "Analyse how hot your building will get and what improves comfort.",
    enters: "Roof, wall and orientation details.",
    gets: "Comfort score and practical cooling recommendations.",
    heading: "Heat Comfort: Finish Choice & Indoor Heat",
    lede: "Brighter finishes reflect more solar energy and keep a space cooler. Compare two finishes on a roof or wall and see the honest difference in absorbed heat: computed only from sourced reflectance factors, never a guess.",
    seoTitle: "Heat Comfort Calculator: Compare Finishes by Reflectance",
    seoDescription:
      "Compare how two finishes affect indoor heat comfort using configured solar reflectance data. Every number comes from a sourced factor: never a guess.",
    to: "/heat-comfort",
    navVisible: true,
  },
  {
    slug: "material-price-index",
    title: "Live Material Price Index",
    category: "services",
    audience: "builders",
    icon: LineChart,
    does: "Shows verified and reported construction material prices across Nigerian cities, with sample size, source and last verification date for every figure.",
    enters: "A city, a material category, and a search term.",
    gets: "Median, range and price basis per material, city-by-city comparison, recorded price history, and movement where the evidence supports one.",
    heading: "Live Material Price Index",
    lede: "Construction material prices across Nigerian cities, with the evidence behind every number: sample size, source, price basis and last verification date.",
    seoTitle: "Live Material Price Index | FRELUX",
    seoDescription:
      "Verified and reported construction material prices across Nigerian cities: cement, reinforcement bars, aggregates, blocks, roofing, tiles, paint and more, with sample sizes and last verification dates shown.",
    to: "/material-price-index",
    navVisible: true,
  },
  {
    slug: "code-reference",
    title: "International Code Reference",
    category: "services",
    audience: "engineers",
    icon: BookOpenCheck,
    does: "See which building code, edition and technical standards govern a project in any supported country.",
    enters:
      "Country, location, building type, structural system and code edition.",
    gets: "The applicable code family and edition, references for concrete, reinforcement, loads, wind, snow, foundations, durability and materials, plus every unsupported or locally-verifiable point stated plainly.",
    heading: "International Building Code Reference",
    lede: "Configure your project and see which building code, edition and technical standards govern it, with every unsupported or locally-verifiable point stated plainly. This engine names documents; it never substitutes one country's design values for another's.",
    eyebrow: "Regulatory reference",
    seoTitle:
      "International Building Code Reference: Standards by Country | FRELUX",
    seoDescription:
      "Select your project country, building type and structural system to see the building code, edition and standards that govern concrete, reinforcement, loads, wind, snow, foundations, durability and materials, with unsupported regulations identified, never filled from another country.",
    to: "/code-reference",
    navVisible: true,
  },
  {
    slug: "material-advisor",
    title: "Climate Material Advisor",
    category: "services",
    audience: "homeowners",
    icon: Globe2,
    does: "Match construction materials to your site's real climate: rain, humidity, UV, salt air and frost.",
    enters: "Project location (search, map pick or coordinates).",
    gets: "Material guidance for paints, waterproofing, roofing, tiles, concrete exposure, steel, insulation and drainage — with the reasoning and standards shown.",
    heading: "Climate-Responsive Material Advisor",
    lede: "Choose your project location. FRELUX reads measured climate normals for that coordinate — rainfall, humidity, UV, frost, salt air — and explains which material properties belong on that site, and why.",
    eyebrow: "Climate intelligence",
    seoTitle:
      "Building Materials by Climate: Rain, UV, Salt & Frost",
    seoDescription:
      "Pick your project location and get construction material guidance for its real climate: rainfall, humidity, UV, coastal exposure and frost. Exterior paints, waterproofing, roofing, tiles, concrete exposure classes, steel protection, insulation and drainage.",
    to: "/material-advisor",
    navVisible: true,
    featured: true,
  },

  // ---------------------------------------------------------------- components
  {
    slug: "doors-windows",
    title: "Doors & Windows",
    category: "components",
    audience: "homeowners",
    icon: DoorOpen,
    does: "Calculate quantities and cost for doors, windows and their frames.",
    enters: "Count and sizes of doors and windows per type.",
    gets: "Frame, leaf and fitting quantities with total cost.",
    heading: "Doors & Windows Estimator",
    lede: "Enter your door and window counts per type. The engine lists leaves, frames, hinges, locksets and window units, labelling every derived count, and prices from the shared material database. Estimation only: confirm unit sizes on site.",
    seoTitle:
      "Doors & Windows Estimator: Leaves, Frames, Hinges, Locksets & Units | FRELUX",
    seoDescription:
      "Deterministic doors and windows material estimation: enter your counts per type and get door leaves, frames, hinges, locksets and window units with every derived count labelled. Estimation only: confirm unit sizes on site.",
    to: "/doors-windows",
    navVisible: true,
  },

  // ---------------------------------------------------------------- project
  {
    slug: "boq",
    title: "BOQ Generator",
    category: "project",
    audience: "engineers",
    icon: ListChecks,
    does: "Turn your material list into a formal Bill of Quantities.",
    enters: "Your project scope or an existing estimate.",
    gets: "A professional BOQ document ready to share or export.",
    heading: "BOQ / Quote Generator",
    lede: "Assemble your saved FRELUX estimates into one professional, client-ready Bill of Quantities. VAT and contingency come from database-configured rates: every line stays traceable to its source.",
    seoTitle: "BOQ Generator: Bill of Quantities & Quote Maker | FRELUX",
    seoDescription:
      "Turn saved FRELUX estimates into a professional, client-ready Bill of Quantities with database-configured VAT and contingency rates.",
    to: "/boq-generator",
    navVisible: true,
  },
  {
    slug: "labour",
    title: "Labour Cost",
    category: "project",
    audience: "builders",
    icon: Users,
    does: "Calculate labour costs for every trade on your project.",
    enters: "Project scope and region.",
    gets: "Crew sizes, days and total labour cost per trade.",
    to: "/labour-estimator",
    heading: "Labour & Crew Estimator",
    lede: "Worker-days and crew duration for a quantity of work, from verified productivity rates with verifiable sources. The site-efficiency loss is shown as a separate line: never folded into the base rate: and calendar days are always whole days.",
    seoTitle: "Labour Cost Calculator: Crew Size, Days & Cost | FRELUX",
    seoDescription:
      "Estimate worker-days and crew duration for any finishing task from verified, verifiable productivity rates.",
    navVisible: true,
  },
  {
    slug: "margin",
    title: "Margin Calculator",
    category: "project",
    audience: "builders",
    icon: Percent,
    does: "Price a job correctly: add margin, VAT and profit to any cost figure.",
    enters: "Your cost figure and target margin.",
    gets: "Correct selling price and the profit you will make.",
    heading: "Profit Margin Calculator",
    lede: "Build a complete bid cost from direct costs, labor hours and weekly overhead, or enter one base cost. Apply a configured profit preset and distinguish markup on cost from margin on price. VAT is added only from a configured rate, never guessed.",
    seoTitle: "Profit Margin & Markup Calculator for Contractors | FRELUX",
    seoDescription:
      "Price any base cost deterministically from verified margin presets, with the markup-on-cost vs margin-on-price distinction made explicit.",
    to: "/margin-calculator",
    navVisible: true,
  },
  {
    slug: "quote-check",
    title: "Quote Check",
    category: "project",
    audience: "homeowners",
    icon: ClipboardCheck,
    does: "Check a contractor or supplier quote line by line against the market price book.",
    enters:
      "Each quoted item, the quantity, the unit and the rate you were given.",
    gets: "The lines that sit above market, by how much, and the lines that cannot be judged for lack of a reference price.",
    heading: "Quote Check",
    lede: "Compare a contractor or supplier quote against the FRELUX price book. Every line is judged on the market rate for its own unit, and lines with no reference price are marked instead of guessed.",
    eyebrow: "Project and cost",
    seoTitle: "Contractor Quote Check Against Market Prices | FRELUX",
    seoDescription:
      "Check a contractor quote against the market price book line by line. See which lines sit above market and which have no reference price.",
    to: "/quote-check",
    navVisible: true,
  },
  {
    slug: "cash-flow",
    title: "Cash-Flow Timeline",
    category: "project",
    audience: "builders",
    icon: Wallet,
    does: "Plan when money comes in and goes out across construction stages.",
    enters: "Project cost, stage schedule and payment terms.",
    gets: "A monthly cash-flow timeline so you never run dry mid-project.",
    heading: "Cash-Flow Timeline",
    lede: "Phased payment schedule for an estimate total, from verified milestone templates. Milestone percentages must sum to exactly 100%: FRELUX refuses anything else rather than silently adjusting your payment plan.",
    seoTitle: "Construction Cash Flow Calculator: Payment Schedule",
    seoDescription:
      "Generate a deterministic phased payment schedule for any estimate total from verified milestone templates.",
    to: "/cash-flow-timeline",
    navVisible: true,
  },
  {
    slug: "regional-index",
    title: "Regional Cost Index",
    category: "project",
    audience: "engineers",
    icon: Globe,
    does: "See how construction costs differ across Nigerian states using available regional index data.",
    enters: "Your state and project type.",
    gets: "Local price index to adjust any estimate to your region.",
    heading: "Regional Cost Index",
    lede: "State-by-state labour and material cost factors, verified from verifiable sources. Apply them to any base cost to see location-accurate totals. When a state has no configured index the engine falls back to the national baseline and tells you: it never guesses a multiplier.",
    seoTitle: "Regional Construction Cost Index by State | FRELUX",
    seoDescription:
      "Location-adjusted costing using Nigerian state and regional labour and material cost factors. Coverage is specific to available index data.",
    to: "/regional-cost-index",
    navVisible: true,
  },
  {
    slug: "timeline",
    title: "Project Timeline",
    category: "project",
    audience: "builders",
    icon: CalendarDays,
    does: "Build a realistic construction schedule from foundation to finishing.",
    enters: "Project scope and start date.",
    gets: "Stage-by-stage timeline with durations and milestones.",
    heading: "Construction Timeline Estimator",
    lede: "How long will your project take? Stage-by-stage estimates based on practical construction benchmarks.",
    eyebrow: "Planning Tool",
    seoTitle: "Construction Timeline Estimator | FRELUX",
    seoDescription:
      "Estimate how long your construction project will take. Stage-by-stage breakdown based on practical construction benchmarks.",
    to: "/project-timeline",
    navVisible: true,
  },
  {
    slug: "sequence",
    title: "Construction Sequence",
    category: "project",
    audience: "homeowners",
    icon: ListChecks,
    does: "See the correct order of construction activities for your project type.",
    enters: "Project type and scope.",
    gets: "A step-by-step build sequence guide.",
    heading: "Construction Sequence & DAG Execution",
    lede: "Directed Acyclic Graph (DAG) task network, Critical Path Method (CPM), and multi-trade parallel execution waves conforming to ISO 21502 and PMI PMBOK® standards.",
    eyebrow: "Orchestration & Planning",
    seoTitle: "Construction Sequence Planner: Order of Works | FRELUX",
    seoDescription:
      "Interactive DAG network graph, Critical Path Method (CPM), and parallel execution waves conforming to ISO 21502 and PMI PMBOK 7th Ed. Optimize build duration, trade concurrency, and critical path.",
    to: "/construction-sequence",
    navVisible: true,
  },
  {
    slug: "maintenance",
    title: "Maintenance Planner",
    category: "project",
    audience: "homeowners",
    icon: Wrench,
    does: "Plan and cost long-term building maintenance before problems start.",
    enters: "Building components and their ages.",
    gets: "A maintenance schedule with expected annual cost.",
    heading: "Maintenance Planner",
    lede: "Plan the full life of your finish from database-verified data: inspections, re-coat cycles and full redecoration, with cost projections at years 3, 5 and 10.",
    seoTitle: "Building Maintenance Planner: Repaint Schedule & Cost",
    seoDescription:
      "Deterministic maintenance schedules from database-verified data: when your finish needs re-coating and full redecoration, with cost projections at years 3, 5 and 10.",
    to: "/maintenance-planner",
    navVisible: true,
  },
  {
    slug: "global-site-safety-estimator",
    title: "Global Site Safety & PPE Estimator",
    category: "pro",
    audience: "builders",
    icon: ShieldCheck,
    does: "Plan site PPE, warning signs and safety-control quantities with explicit, editable assumptions.",
    enters:
      "Site perimeter, crew size, identified hazards and planning quantities.",
    gets: "A transparent inventory with OSHA, UK HSE/CDM and ISO 7010 references, plus a CSV export.",
    heading: "Global Site Safety & PPE Estimator",
    lede: "Build a transparent planning inventory for PPE, warning signs and site controls. Choose a framework reference, then set the assumptions that fit your worksite.",
    eyebrow: "Site Planning & Safety",
    seoTitle: "Global Construction Site Safety & PPE Estimator | FRELUX",
    seoDescription:
      "Plan construction-site PPE, warning signs, excavation barriers, first-aid kit and fire-extinguisher quantities with editable assumptions and OSHA, UK HSE/CDM or ISO 7010 references. Not a compliance certification.",
    to: "/global-site-safety-estimator",
    navVisible: true,
  },
  {
    slug: "warranty",
    title: "Warranty Certificate",
    category: "project",
    audience: "builders",
    icon: ShieldCheck,
    does: "Issue professional warranty certificates for completed work.",
    enters: "Project details, scope and warranty period.",
    gets: "A verifiable warranty certificate for your client.",
    heading: "Warranty Certificate & Dispute Verification",
    lede: "Issue a hash-verified warranty certificate for a saved estimate. The exact configuration behind your quote is frozen and replayable: if a claim or dispute ever arises, both sides verify against the same frozen record, never a reconstruction.",
    seoTitle: "Warranty Certificate & Dispute Verification | FRELUX",
    seoDescription:
      "Issue a hash-verified warranty certificate for your saved estimate. Claims and disputes replay the exact frozen configuration: mismatches are flagged, never guessed.",
    to: "/warranty-certificate",
    navVisible: true,
  },
  {
    slug: "contractor-credit",
    title: "Contractor Credit",
    category: "project",
    audience: "builders",
    icon: BadgeCheck,
    does: "Check and build your contractor credit profile with FRELUX.",
    enters: "Your project history and trade references.",
    gets: "A credit rating you can share with clients and suppliers.",
    heading: "Contractor Credit Score",
    lede: "Before you commit money to a contractor, check the record: on-time delivery, estimate accuracy, verified job volume and disputes: scored deterministically from FRELUX-verified job history. Unverified history is refused, never scored zero.",
    seoTitle: "Contractor Credit Score: Verified Job History | FRELUX",
    seoDescription:
      "Check a contractor's trust signal before you commit: a deterministic 0–100 score from verified job history: on-time delivery, estimate accuracy, verified volume, dispute penalty. Unverified history is refused, never scored zero.",
    to: "/contractor-credit",
    navVisible: true,
  },

  {
    slug: "carbon-footprint",
    title: "Embodied Carbon Estimator",
    category: "project",
    audience: "engineers",
    icon: Leaf,
    does: "Estimate the embodied carbon of your build from verifiable emission factors.",
    enters: "Your material quantities from a saved estimate.",
    gets: "kgCO2e per material line and a total, with unmeasured lines flagged: never guessed.",
    heading: "Embodied Carbon Estimator",
    lede: "kgCO2e per line from verified, verifiable emission factors (EPDs, ICE database). Lines without a configured factor are excluded with a warning: FRELUX never guesses an emission.",
    seoTitle: "Embodied Carbon Calculator: kgCO2e per Material | FRELUX",
    seoDescription:
      "Estimate the embodied carbon (kgCO2e) of construction and finishing works from verifiable emission factors, line by line, with unmeasured lines flagged.",
    to: "/carbon-footprint",
    navVisible: true,
  },
  {
    slug: "circular-reuse",
    title: "Demolition Recovery",
    category: "project",
    audience: "engineers",
    icon: Recycle,
    does: "Plan a demolition or strip-out: how much material can be recovered, reused or recycled.",
    enters: "The materials being removed and their condition.",
    gets: "Recoverable, reusable and recyclable quantities from sourced recovery factors.",
    heading: "Circular & Reuse: Demolition Recovery",
    lede: "Circular-economy mandates are coming to construction. Plan a demolition or strip-out honestly: how much material is recoverable, reusable, recyclable, and what lands in a dump: computed only from sourced recovery factors, never a guess.",
    seoTitle: "Circular & Reuse: Demolition Recovery Quantities | FRELUX",
    seoDescription:
      "Plan material recovery from a demolition or strip-out: recovered, reused, recycled and landfilled quantities, landfill-diversion rate against a circular-economy target, and reclaimed-material value. Every number comes from a sourced factor: never a guess.",
    to: "/circular-reuse",
    navVisible: true,
  },

  // ---------------------------------------------------------------- ai
  {
    slug: "photo-estimator",
    title: "AI Photo Estimator",
    category: "ai",
    audience: "homeowners",
    icon: Camera,
    does: "Upload a photo of any building and get an instant AI-assisted cost estimate. Premium feature.",
    enters: "A photo of the building or project.",
    gets: "An estimate of quantities and costs, reviewed against FRELUX rules.",
    heading: "Building Photo Estimator",
    eyebrow: "Photo takeoff",
    lede: "Upload site photos, extract the measurements, then let the deterministic engine price the work.",
    seoTitle: "AI Construction Cost Estimator from a Photo | FRELUX",
    seoDescription:
      "Upload a photo of any building for AI-assisted preliminary construction estimation. AI analyzes visible features to suggest dimensions and materials. Results are preliminary, verify with actual drawings and a qualified professional.",
    to: "/image-estimator",
    benefit: "AI-powered · Premium",
    featured: true,
    navVisible: true,
  },
  {
    slug: "smart-calculator",
    title: "Smart Calculator",
    category: "ai",
    audience: "homeowners",
    icon: Brain,
    does: "Describe a construction project in plain words and get an estimate, with the reading done on your device and an optional model breakdown.",
    enters:
      "A sentence like: 3-bedroom bungalow in Abuja, tiling and painting.",
    gets: "Material quantities, line items and cost from the FRELUX engines.",
    eyebrow: "Describe a project",
    lede: "Say what you are building in plain words. The reading happens on your device: it names the work type, the measurements and the right calculator, and every quantity comes from the FRELUX engines. A model breakdown is available above the results and is not needed to get a figure.",
    seoTitle:
      "Smart Calculator: Construction Estimator in Plain Language | FRELUX",
    seoDescription:
      "Describe a construction project in plain language and get a cost estimate with material quantities and line items, calculated by the FRELUX engines. Reading runs on your device. Free to use.",
    to: "/smart-calculator",
    benefit: "AI-powered · Free",
    featured: true,
    navVisible: true,
  },
  {
    slug: "conversational",
    title: "Conversational Estimator",
    category: "project",
    audience: "homeowners",
    icon: MessageCircle,
    does: "Build an estimate step by step by chatting, like WhatsApp.",
    enters: "Your project details, one message at a time.",
    gets: "A full estimate assembled from your answers.",
    heading: "WhatsApp Estimator",
    lede: "Paste the chat, or the voice-note transcript, in English. You get the same honest FRELUX estimate, plus every fact the engine picked up and where it found it.",
    seoTitle: "WhatsApp Estimator: Chat Your Estimate in English | FRELUX",
    seoDescription:
      "Paste a WhatsApp chat or voice-note transcript and get the same honest FRELUX paint estimate instantly. Nothing is guessed: the engine shows exactly what it heard and asks when something is missing.",
    to: "/conversational-estimator",
    navVisible: true,
  },
  {
    slug: "count-vision",
    title: "Counter-Vision",
    category: "ai",
    audience: "builders",
    icon: ScanLine,
    does: "Count materials in a photo: cement bags, blocks, tiles and more.",
    enters: "A clear photo of the stacked materials.",
    gets: "The counted quantity with confidence and a permanent log.",
    heading: "Counter-Vision",
    lede: "Photograph your stacked materials and the engine counts what is visible. It tells you honestly when it cannot count: it never guesses a number.",
    seoTitle:
      "Photo Counter: Count Cement Bags, Blocks & Tiles | FRELUX",
    seoDescription:
      "Photograph a stack of cement bags, tiles, blocks or paint buckets and Counter-Vision counts what is visible. Honest verdicts only: if the photo can't be counted reliably, it says so: it never guesses.",
    to: "/count-vision",
    navVisible: true,
  },
  {
    slug: "color-assistant",
    title: "Smart Color Assistant",
    category: "ai",
    audience: "homeowners",
    icon: Palette,
    does: "Get colour scheme advice for your rooms and surfaces.",
    enters: "Your room type, natural light, mood, or room photo.",
    gets: "Recommended FRELUX colour combinations with hex codes and palette roles.",
    lede: "Describe your space or share a photo and get personalized color ideas tailored to your room.",
    seoTitle: "Smart Color Assistant: Get Personalized Paint Color Ideas",
    seoDescription:
      "Describe your room or upload a photo and get AI color recommendations tailored to your space, lighting, and furniture. Practical, specific paint color suggestions.",
    to: "/ai-color-assistant",
    navVisible: true,
  },
  {
    slug: "color-preview",
    title: "AI Color Preview",
    category: "ai",
    audience: "homeowners",
    icon: Eye,
    does: "See your chosen colours applied to a room before you buy.",
    enters: "A room photo or room description, with selected paint colours.",
    gets: "A realistic preview of the room with the chosen colours applied.",
    // The menu calls this a preview; the page is a before and after tool, and
    // its own heading says so.
    heading: "AI Before & After Preview",
    seoTitle: "Paint Color Visualizer: Preview Colors in a Room | FRELUX",
    lede: "Upload a photo of your room and see how different paint colors would transform it.",
    to: "/color-preview",
    navVisible: true,
  },
  {
    slug: "surface-assessment",
    title: "Surface Assessment",
    category: "finishes",
    audience: "homeowners",
    icon: ClipboardCheck,
    does: "Assess a surface condition before painting or screeding so you buy the right prep materials.",
    enters: "The surface condition, with an optional room name and notes.",
    gets: "Preparation steps for that condition, each with a priority, saved with the project.",
    heading: "Surface Condition Assessment",
    seoTitle: "Surface Condition Assessment: Wall Preparation Guide",
    seoDescription:
      "Assess your wall condition before painting. Get recommendations for surface preparation based on new, painted, rough, dirty, damp, or cracked surfaces.",
    to: "/surface-assessment",
    navVisible: true,
  },
  {
    slug: "estimate-refresh",
    title: "Estimate Refresh",
    category: "project",
    audience: "engineers",
    icon: RefreshCw,
    does: "Bring an old estimate up to today's prices.",
    enters: "A saved FRELUX estimate.",
    gets: "The same estimate recalculated with current prices.",
    heading: "Estimate Refresh: Current Cost Today",
    lede: "Inflation-proof estimating: your saved estimates snapshot the prices they were quoted at. Pick one and see what it would cost today: line by line, with every missing price flagged, never guessed.",
    seoTitle: "Estimate Refresh: Update Old Estimates to Today's Prices",
    seoDescription:
      "Refresh a saved estimate against today's prices. Old quotes stay honest: see exactly what changed and what has no current price, never a guess.",
    to: "/estimate-refresh",
    navVisible: true,
  },

  // ---------------------------------------------------------------- pro
  {
    slug: "defect-diagnosis",
    title: "Defect Diagnosis",
    category: "pro",
    audience: "homeowners",
    icon: Stethoscope,
    does: "Pick the symptom you are seeing and get its root causes with fixes and quantities.",
    enters: "The symptom and the affected area.",
    gets: "Ranked root causes, recommended fixes and exact fix quantities.",
    heading: "Defect Diagnosis",
    lede: "Pick the symptom you're seeing and get its root causes with fixes: ranked by our configured likelihood order, never an algorithm's guess. Causes with a configured consumption rate also show the exact fix quantity for your affected area.",
    seoTitle: "Paint Defect Diagnosis: Causes, Fixes & Quantities | FRELUX",
    seoDescription:
      "Map a paint or finish defect to its root cause and get the fix, with quantities: from a deterministic, verified knowledge base.",
    to: "/defect-diagnosis",
    navVisible: true,
  },

  {
    slug: "bim-ifc",
    title: "BIM / IFC Import",
    category: "pro",
    audience: "engineers",
    icon: Box,
    does: "Import architectural models and extract quantities automatically.",
    enters: "An IFC model file from your architect.",
    gets: "Room areas, wall lengths and material take-offs.",
    // The menu abbreviates; the page and the search listing say it in full.
    heading: "BIM/IFC Import",
    lede: "Upload an architect's .ifc (BIM) export and get an instant material takeoff: walls, slabs, roofs, doors and windows with the areas and volumes the file itself declares. Parsed entirely in your browser: the file never leaves your device, no AI is involved, and if the export contains no quantities you get honest element counts with a warning, never invented areas.",
    seoTitle: "BIM/IFC Import: Instant Takeoff from Architect Files | FRELUX",
    seoDescription:
      "Upload an architect's .ifc (BIM) export and instantly get a material takeoff: walls, slabs, doors, windows and their declared quantities. Parsed entirely in your browser: nothing is uploaded, nothing is guessed.",
    to: "/bim-ifc-import",
    navVisible: true,
  },
  {
    slug: "four-view-envelope",
    title: "4-View Envelope & Plan Generator",
    category: "pro",
    audience: "engineers",
    icon: Ruler,
    does: "Turn four phone photos of a building into reconciled dimensions, net wall areas and a roof takeoff.",
    enters:
      "Front, back, left and right photographs, plus one length you know.",
    gets: "Footprint, perimeter, net wall area, true roof area and a DXF plan.",
    heading: "4-View Envelope & Plan Generator",
    lede: "Photograph the four elevations, drag the corners onto each wall, and state one length you know. A homography flattens each photo, one ratio sets the scale, and trigonometry reconciles the shell: every dimension carries its working, so the takeoff is auditable rather than guessed.",
    seoTitle:
      "4-View Envelope & Plan Generator: Elevations to Takeoff | FRELUX",
    seoDescription:
      "Measure a building from four elevation photos: drag the wall corners, state one known length, and get reconciled dimensions, net wall areas, roof pitch, true roof area and a DXF plan. All maths runs in your browser.",
    to: "/four-view-envelope",
    navVisible: true,
  },
  {
    slug: "field-sync",
    title: "Field Sync",
    category: "pro",
    audience: "builders",
    icon: CloudOff,
    does: "Capture measurements and site data on site, with or without network.",
    enters: "Measurements, photos and notes captured on site.",
    gets: "Site records that sync to your FRELUX projects when back online.",
    heading: "Field Sync",
    lede: "Record site work with no network. Your captures queue on this device and sync when connectivity returns: honestly, one by one.",
    seoTitle: "Offline Site Data Capture: Measurements & Notes | FRELUX",
    seoDescription:
      "Record measurements, materials and progress notes on site with no network. They queue on your device and sync when you're back online: nothing is lost, nothing is invented.",
    to: "/field-sync",
    navVisible: true,
  },
  {
    slug: "material-prices",
    title: "Material Prices",
    category: "pro",
    audience: "builders",
    icon: FileText,
    does: "Browse current FRELUX material prices for your region.",
    enters: "A material name or category.",
    gets: "Up-to-date prices you can use in your own budgets.",
    heading: "Material Price Tracker",
    lede: "Monitor material costs, update prices, and track changes over time.",
    seoTitle: "Material Price Tracker: Building Prices Today | FRELUX",
    seoDescription:
      "Track cement, sand, blocks, paint and steel prices by market, with the date each price was verified and the source behind the number.",
    to: "/material-prices",
    navVisible: true,
  },
  {
    slug: "excavation",
    title: "Excavation & Cart Away",
    category: "project",
    audience: "builders",
    icon: Box,
    does: "Work out the volume dug for a trench or pit including the working space each side, the spoil once it bulks, the backfill and the tipper loads to cart the rest away.",
    enters:
      "Length, width and depth, the number of pits, the working space each side, the soil type and the share of the dig that goes back as backfill.",
    gets: "Dug width, bank volume, bulked spoil, backfill volume, disposal volume in cubic metres and cubic yards, and whole tipper loads.",
    heading: "Excavation Volumes",
    lede: "The hole is not the quantity you pay for. Working space widens it, bulking swells the spoil and only what is not backfilled leaves site.",
    eyebrow: "Site works",
    seoTitle: "Excavation Volume Calculator: Trench, Spoil and Cart Away",
    seoDescription:
      "Excavation volume for a trench or pit with working space, the bulked spoil volume, backfill and the tipper loads to cart away, in cubic metres and cubic yards.",
    to: "/excavation",
    navVisible: true,
  },
  {
    slug: "site-clearance",
    title: "Site Clearance",
    category: "project",
    audience: "builders",
    icon: Box,
    does: "Clear a site on paper before clearing it for real: the machine days the vegetation class implies, the topsoil stripped at your depth, the bulked spoil and the loads to move it.",
    enters:
      "Area to clear, vegetation class, topsoil strip depth, productivity and tipper capacity.",
    gets: "Cleared area in square metres and square feet, topsoil volume, bulked spoil, tipper loads and machine days.",
    heading: "Site Clearance",
    lede: "Vegetation sets the days, the strip depth sets the spoil. Both are inputs, because neither is the same on two sites.",
    eyebrow: "Site works",
    seoTitle: "Site Clearance Calculator: Topsoil Strip and Cart Away",
    seoDescription:
      "Site clearance quantities from the area and vegetation: machine days to clear, topsoil volume stripped at your depth, bulked spoil and tipper loads to cart away.",
    to: "/site-clearance",
    navVisible: true,
  },
  {
    slug: "scaffolding",
    title: "Scaffolding",
    category: "project",
    audience: "builders",
    icon: Box,
    does: "Quantify a scaffold from the face it covers: the area the hire rate applies to, then lifts, bays, standards, ledgers, boards and ties on the lift and bay you actually use.",
    enters:
      "Perimeter and height, lift height, bay length, boards per bay, tie spacing, and optionally the hire rate and period.",
    gets: "Face area in square metres and square feet, lifts, bays, standards, ledgers, boards, ties and the hire cost for the period.",
    heading: "Scaffolding Quantities",
    lede: "Hire is charged on the face area; the erector is paid per piece. Both come out of the same two numbers, the perimeter and the height.",
    eyebrow: "Site works",
    seoTitle: "Scaffolding Calculator: Face Area, Lifts, Bays and Ties",
    seoDescription:
      "Scaffold quantities from the perimeter and height: face area for the hire rate, lifts, bays, standards, ledgers, boards and ties, with hire cost for your rate and period.",
    to: "/scaffolding",
    navVisible: true,
  },
  {
    slug: "mobilisation",
    title: "Mobilisation Cost",
    category: "project",
    audience: "builders",
    icon: Box,
    does: "Price getting onto site: the haulage from distance and trips, plus a site establishment allowance as a share of the contract sum with a floor under it.",
    enters:
      "Contract sum, distance one way, round trips, cost per kilometre, establishment percentage and minimum fee.",
    gets: "Transport cost, establishment allowance, total mobilisation and what share of the contract it represents.",
    heading: "Mobilisation Cost",
    lede: "Transport is arithmetic; establishment is a judgement. The two are kept apart so the estimator can defend each.",
    eyebrow: "Preliminaries",
    seoTitle: "Mobilisation Cost Calculator: Haulage & Site Setup",
    seoDescription:
      "Mobilisation cost from haulage distance, trips and cost per kilometre, plus a site establishment allowance as a percentage of the contract sum with a floor.",
    to: "/mobilisation",
    navVisible: true,
  },
  {
    slug: "preliminaries",
    title: "Preliminaries",
    category: "project",
    audience: "engineers",
    icon: Box,
    does: "Build preliminaries up from a programme instead of a lump percentage: site staff and facilities by the week, plant standing, insurance and bonds as a share of the works, and a handover allowance.",
    enters:
      "Measured works total, programme weeks, staff and their weekly cost, weekly facilities and plant standing, insurance and bond percentages, handover allowance.",
    gets: "Every item with the basis it was costed on, grouped into time-related, fixed and percentage, the total and its share of the measured works.",
    heading: "Preliminaries Build-Up",
    lede: "Only the time-related items move when the programme moves. Costing them separately is what makes a preliminaries figure defensible.",
    eyebrow: "Preliminaries",
    seoTitle:
      "Preliminaries Calculator: Site Staff, Facilities & Bonds",
    seoDescription:
      "Build up preliminaries from a programme instead of a lump percentage: site staff and facilities by the week, plant standing, insurance and bond as a share of the works, and a handover allowance.",
    to: "/preliminaries",
    navVisible: true,
  },
];

/**
 * Tools ordered for the navbar dropdown: only navVisible tools, grouped by
 * category, and inside each category in the order a project needs them.
 */
export function navToolsByCategory() {
  return TOOL_CATEGORIES.map((cat) => ({
    category: cat,
    tools: sortByBuildStage(
      CONSTRUCTION_TOOLS.filter((t) => t.category === cat.id && t.navVisible),
    ),
  })).filter((g) => g.tools.length > 0);
}

export function findTool(slug: string) {
  return CONSTRUCTION_TOOLS.find((t) => t.slug === slug);
}

/**
 * Catalogue entry for a route. The tool shell resolves a page's own entry this
 * way so a page carries no copy of its title, description or address, and the
 * catalogue stays the one list of calculators.
 */
export function findToolByRoute(route: string): Tool | undefined {
  const clean = route.replace(/\/+$/, "") || "/";
  return CONSTRUCTION_TOOLS.find((t) => t.to === clean);
}

/** True when the tool is offered in this market (blank/unknown: offered). */
export function toolOfferedInMarket(
  tool: Pick<Tool, "markets">,
  marketCode: string | null | undefined,
): boolean {
  const markets = tool.markets;
  if (!markets || markets.length === 0) return true;
  const code = (marketCode ?? "").trim().toUpperCase();
  if (!code) return true;
  return markets.some((market) => market.toUpperCase() === code);
}

/** The catalogue a visitor in this market should be shown. */
export function toolsOfferedInMarket<T extends Pick<Tool, "markets">>(
  tools: T[],
  marketCode: string | null | undefined,
): T[] {
  return tools.filter((tool) => toolOfferedInMarket(tool, marketCode));
}
