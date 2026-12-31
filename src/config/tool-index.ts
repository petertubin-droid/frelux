/**
 * GENERATED FILE. Regenerate with: npm run tools:index
 *
 * The two answers the page frame needs from the tool catalogue before anything
 * paints: which addresses are calculators, and what the tools menu lists. The
 * catalogue itself carries body copy, entry prose and search descriptions that a
 * frame does not need, so importing it here cost every visitor those bytes on
 * the first request. Nothing in this file is written by hand; the test beside it
 * fails when it drifts from src/config/construction-tools.ts.
 */
export interface NavTool {
  to: string;
  label: string;
  benefit: string;
}

export interface NavToolGroup {
  id: string;
  label: string;
  tools: NavTool[];
}

export const TOOL_ROUTES: ReadonlySet<string> = new Set([
  "/ai-color-assistant",
  "/air-conditioning-load-calculator",
  "/beam-analysis",
  "/bim-ifc-import",
  "/blueprint-takeoff",
  "/bolt-torque",
  "/boq-generator",
  "/borehole-water-system-estimator",
  "/build-to-roof-estimator",
  "/building-typology-comparison",
  "/carbon-footprint",
  "/cash-flow-timeline",
  "/circular-reuse",
  "/cladding",
  "/code-reference",
  "/color-preview",
  "/concrete-takeoff-calculator",
  "/construction-sequence",
  "/contractor-credit",
  "/conversational-estimator",
  "/count-vision",
  "/decking",
  "/defect-diagnosis",
  "/defs-calculator",
  "/demolition-calculator",
  "/diaspora-budget-tracker",
  "/doors-windows",
  "/drainage-calculator",
  "/drywall-calculator",
  "/earthworks-cut-fill",
  "/eifs-wall-estimator",
  "/electrical",
  "/electrical-conduit-wiring-estimator",
  "/estimate-refresh",
  "/excavation",
  "/external-scaffolding-calculator",
  "/fence-block-calculator",
  "/field-sync",
  "/finish-estimator",
  "/flooring",
  "/foundation",
  "/foundation-calculator",
  "/four-view-envelope",
  "/generator",
  "/german-floor-calculator",
  "/global-site-safety-estimator",
  "/heat-comfort",
  "/icf-wall-estimator",
  "/image-estimator",
  "/increte-flooring-calculator",
  "/insulation-calculator",
  "/joinery-metalwork",
  "/labour-estimator",
  "/lift-traffic-calculator",
  "/maintenance-planner",
  "/margin-calculator",
  "/masonry-calculator",
  "/material-advisor",
  "/material-price-index",
  "/material-prices",
  "/mathematical-plan-elevation",
  "/mobilisation",
  "/paint-calculator",
  "/paint-comparison",
  "/parapet-fascia-calculator",
  "/paving-calculator",
  "/plaster-render-calculator",
  "/plastering-calculator",
  "/plumbing",
  "/pop-ceiling-calculator",
  "/preliminaries",
  "/project-timeline",
  "/quote-check",
  "/rainwater-gutter-soffit-cost-estimator",
  "/rate-analysis",
  "/regional-cost-index",
  "/reinforcement",
  "/renovation-estimator",
  "/retaining-wall-calculator",
  "/roof-covering-calculator",
  "/roof-framing-calculator",
  "/roof-geometry-editor",
  "/scaffolding",
  "/screeding-calculator",
  "/section-properties",
  "/septic-sizing-calculator",
  "/site-clearance",
  "/slab-prop-formwork-calculator",
  "/smart-calculator",
  "/soil-bearing-pile-capacity",
  "/solar-pv-estimator",
  "/stair-calculator",
  "/steel-framing-calculator",
  "/steel-unit-converter",
  "/steel-weight",
  "/stormwater-soakaway",
  "/structural-calculator",
  "/structural-steel-i-beam-calculator",
  "/surface-assessment",
  "/suspended-slab-stair-takeoff",
  "/swimming-pool-calculator",
  "/tall-building-structure",
  "/temporary-works-calculator",
  "/tile-calculator",
  "/timber-frame",
  "/track-my-build",
  "/tv-console-calculator",
  "/unit-converter",
  "/us-framing-drywall",
  "/wall-finish-estimator",
  "/wallpaper-calculator",
  "/warranty-certificate",
  "/water-tank",
  "/water-tower-staging-estimator",
  "/waterproofing",
  "/window-blind-calculator",
]);

export const NAV_TOOL_GROUPS: readonly NavToolGroup[] = [
  {
    id: "builders",
    label: "Builders & Contractors",
    tools: [
      {
        to: "/count-vision",
        label: "Counter-Vision",
        benefit: "",
      },
      {
        to: "/temporary-works-calculator",
        label: "Formwork & Temporary Works",
        benefit: "",
      },
      {
        to: "/demolition-calculator",
        label: "Demolition & Debris Takeoff",
        benefit: "",
      },
      {
        to: "/excavation",
        label: "Excavation & Cart Away",
        benefit: "",
      },
      {
        to: "/site-clearance",
        label: "Site Clearance",
        benefit: "",
      },
      {
        to: "/scaffolding",
        label: "Scaffolding",
        benefit: "",
      },
      {
        to: "/global-site-safety-estimator",
        label: "Global Site Safety & PPE Estimator",
        benefit: "",
      },
      {
        to: "/mobilisation",
        label: "Mobilisation Cost",
        benefit: "",
      },
      {
        to: "/field-sync",
        label: "Field Sync",
        benefit: "",
      },
      {
        to: "/german-floor-calculator",
        label: "German Floor Calculator",
        benefit: "Cement · Granite · Hardcore",
      },
      {
        to: "/structural-calculator",
        label: "Concrete & Structural",
        benefit: "",
      },
      {
        to: "/reinforcement",
        label: "Reinforcement / Steel",
        benefit: "",
      },
      {
        to: "/masonry-calculator",
        label: "Masonry & Blockwork",
        benefit: "",
      },
      {
        to: "/us-framing-drywall",
        label: "US Framing & Drywall Takeoff",
        benefit: "",
      },
      {
        to: "/concrete-takeoff-calculator",
        label: "Concrete Slab Takeoff",
        benefit: "Free quantity takeoff",
      },
      {
        to: "/steel-framing-calculator",
        label: "Steel Framing Calculator",
        benefit: "Studs · Track · Weight",
      },
      {
        to: "/slab-prop-formwork-calculator",
        label: "Slab Props & Acrow Formwork",
        benefit: "Props · Deck · Buy or rent",
      },
      {
        to: "/icf-wall-estimator",
        label: "ICF Wall Estimator",
        benefit: "Blocks · Core m³ · Rebar",
      },
      {
        to: "/waterproofing",
        label: "Waterproofing",
        benefit: "",
      },
      {
        to: "/plastering-calculator",
        label: "Plastering & Rendering",
        benefit: "",
      },
      {
        to: "/insulation-calculator",
        label: "Insulation Takeoff",
        benefit: "",
      },
      {
        to: "/cladding",
        label: "Cladding Sheets",
        benefit: "",
      },
      {
        to: "/roof-framing-calculator",
        label: "Roof Framing & Board Feet",
        benefit: "",
      },
      {
        to: "/roof-covering-calculator",
        label: "Roof Covering Calculator",
        benefit: "",
      },
      {
        to: "/joinery-metalwork",
        label: "Joinery, Glass & Metalwork Estimator",
        benefit: "",
      },
      {
        to: "/timber-frame",
        label: "Timber Frame & Carpentry Takeoff",
        benefit: "",
      },
      {
        to: "/external-scaffolding-calculator",
        label: "External Scaffolding",
        benefit: "Tube · Bamboo · Ties",
      },
      {
        to: "/parapet-fascia-calculator",
        label: "Parapet & Concrete Fascia",
        benefit: "",
      },
      {
        to: "/eifs-wall-estimator",
        label: "EIFS / ETICS Wall Estimator",
        benefit: "",
      },
      {
        to: "/defs-calculator",
        label: "DEFS Calculator",
        benefit: "",
      },
      {
        to: "/plaster-render-calculator",
        label: "Plaster & Render Systems Calculator",
        benefit: "",
      },
      {
        to: "/rainwater-gutter-soffit-cost-estimator",
        label: "Soffit, Fascia & Gutter",
        benefit: "",
      },
      {
        to: "/electrical-conduit-wiring-estimator",
        label: "Conduit & Wiring Loops",
        benefit: "",
      },
      {
        to: "/electrical",
        label: "Electrical Wiring",
        benefit: "",
      },
      {
        to: "/plumbing",
        label: "Plumbing",
        benefit: "",
      },
      {
        to: "/screeding-calculator",
        label: "Wall Screeding",
        benefit: "Quantity & cost",
      },
      {
        to: "/pop-ceiling-calculator",
        label: "POP Ceiling",
        benefit: "Materials & cost",
      },
      {
        to: "/tile-calculator",
        label: "Tile Calculator",
        benefit: "Boxes · Adhesive · Cost",
      },
      {
        to: "/increte-flooring-calculator",
        label: "Decorative Concrete Flooring",
        benefit: "Stamped · Overlay · Sealer",
      },
      {
        to: "/drywall-calculator",
        label: "Drywall & Partitions",
        benefit: "",
      },
      {
        to: "/fence-block-calculator",
        label: "Fence Block Calculator",
        benefit: "Coaches · Trips · Blocks",
      },
      {
        to: "/paving-calculator",
        label: "Paving & External Works",
        benefit: "",
      },
      {
        to: "/decking",
        label: "Decking Takeoff",
        benefit: "",
      },
      {
        to: "/swimming-pool-calculator",
        label: "Swimming Pool Calculator",
        benefit: "",
      },
      {
        to: "/warranty-certificate",
        label: "Warranty Certificate",
        benefit: "",
      },
      {
        to: "/material-price-index",
        label: "Live Material Price Index",
        benefit: "",
      },
      {
        to: "/material-prices",
        label: "Material Prices",
        benefit: "",
      },
      {
        to: "/rate-analysis",
        label: "Rate Analysis",
        benefit: "",
      },
      {
        to: "/labour-estimator",
        label: "Labour Cost",
        benefit: "",
      },
      {
        to: "/margin-calculator",
        label: "Margin Calculator",
        benefit: "",
      },
      {
        to: "/contractor-credit",
        label: "Contractor Credit",
        benefit: "",
      },
      {
        to: "/cash-flow-timeline",
        label: "Cash-Flow Timeline",
        benefit: "",
      },
      {
        to: "/project-timeline",
        label: "Project Timeline",
        benefit: "",
      },
    ],
  },
  {
    id: "homeowners",
    label: "Home Owners",
    tools: [
      {
        to: "/building-typology-comparison",
        label: "Building Typology Comparison",
        benefit: "",
      },
      {
        to: "/image-estimator",
        label: "AI Photo Estimator",
        benefit: "AI-powered · Premium",
      },
      {
        to: "/smart-calculator",
        label: "Smart Calculator",
        benefit: "AI-powered · Free",
      },
      {
        to: "/renovation-estimator",
        label: "Renovation Cost Estimator",
        benefit: "Room by room · Strip out · Repaint",
      },
      {
        to: "/build-to-roof-estimator",
        label: "Build-to-Roof Estimator",
        benefit: "Foundation to roof",
      },
      {
        to: "/conversational-estimator",
        label: "Conversational Estimator",
        benefit: "",
      },
      {
        to: "/material-advisor",
        label: "Climate Material Advisor",
        benefit: "",
      },
      {
        to: "/foundation",
        label: "Foundation Cost Estimate",
        benefit: "",
      },
      {
        to: "/stair-calculator",
        label: "Staircase Calculator",
        benefit: "",
      },
      {
        to: "/doors-windows",
        label: "Doors & Windows",
        benefit: "",
      },
      {
        to: "/borehole-water-system-estimator",
        label: "Autonomous Borehole & Water Supply",
        benefit: "",
      },
      {
        to: "/water-tank",
        label: "Water Tank Sizing",
        benefit: "",
      },
      {
        to: "/air-conditioning-load-calculator",
        label: "Air Conditioning Load Calculator",
        benefit: "",
      },
      {
        to: "/solar-pv-estimator",
        label: "Solar PV Estimator",
        benefit: "Panels · Batteries · Cost",
      },
      {
        to: "/generator",
        label: "Backup Power / Generator",
        benefit: "",
      },
      {
        to: "/heat-comfort",
        label: "Heat & Comfort",
        benefit: "",
      },
      {
        to: "/window-blind-calculator",
        label: "Window blind cost calculator",
        benefit: "Per window · Per m2 · Before tax",
      },
      {
        to: "/tv-console-calculator",
        label: "TV Console & Media Unit Calculator",
        benefit:
          "10 editable concepts · panel-by-panel schedule · Pro image parsing",
      },
      {
        to: "/wallpaper-calculator",
        label: "Wallpaper Calculator",
        benefit: "Rolls · Pattern · Budget",
      },
      {
        to: "/paint-calculator",
        label: "Paint Calculator",
        benefit: "Buckets · Cost · Project estimate",
      },
      {
        to: "/paint-comparison",
        label: "Paint Comparison",
        benefit: "",
      },
      {
        to: "/finish-estimator",
        label: "Finish Comparison",
        benefit: "Tyrolene · Grafitex",
      },
      {
        to: "/flooring",
        label: "Flooring",
        benefit: "",
      },
      {
        to: "/ai-color-assistant",
        label: "Smart Color Assistant",
        benefit: "",
      },
      {
        to: "/color-preview",
        label: "AI Color Preview",
        benefit: "",
      },
      {
        to: "/surface-assessment",
        label: "Surface Assessment",
        benefit: "",
      },
      {
        to: "/wall-finish-estimator",
        label: "Wall Finish Estimator",
        benefit: "",
      },
      {
        to: "/defect-diagnosis",
        label: "Defect Diagnosis",
        benefit: "",
      },
      {
        to: "/maintenance-planner",
        label: "Maintenance Planner",
        benefit: "",
      },
      {
        to: "/quote-check",
        label: "Quote Check",
        benefit: "",
      },
      {
        to: "/diaspora-budget-tracker",
        label: "Diaspora Budget & Inflation Tracker",
        benefit: "",
      },
      {
        to: "/track-my-build",
        label: "Track My Build",
        benefit: "",
      },
      {
        to: "/construction-sequence",
        label: "Construction Sequence",
        benefit: "",
      },
    ],
  },
  {
    id: "engineers",
    label: "Civil Engineers & QS",
    tools: [
      {
        to: "/unit-converter",
        label: "Measurement Converter",
        benefit: "Plots · MPa · Tonnes · °C",
      },
      {
        to: "/blueprint-takeoff",
        label: "Blueprint & PDF Plan Takeoff",
        benefit: "",
      },
      {
        to: "/mathematical-plan-elevation",
        label: "Mathematical Plan Elevation",
        benefit: "Reads your plan, then calculates it with its own maths",
      },
      {
        to: "/bim-ifc-import",
        label: "BIM / IFC Import",
        benefit: "",
      },
      {
        to: "/four-view-envelope",
        label: "4-View Envelope & Plan Generator",
        benefit: "",
      },
      {
        to: "/carbon-footprint",
        label: "Embodied Carbon Estimator",
        benefit: "",
      },
      {
        to: "/code-reference",
        label: "International Code Reference",
        benefit: "",
      },
      {
        to: "/earthworks-cut-fill",
        label: "Earthworks Cut & Fill",
        benefit: "",
      },
      {
        to: "/soil-bearing-pile-capacity",
        label: "Soil Bearing and Pile Capacity",
        benefit: "",
      },
      {
        to: "/foundation-calculator",
        label: "Foundation Designer",
        benefit: "",
      },
      {
        to: "/retaining-wall-calculator",
        label: "Retaining Wall Calculator",
        benefit: "",
      },
      {
        to: "/water-tower-staging-estimator",
        label: "Overhead Water Tank Staging",
        benefit: "",
      },
      {
        to: "/steel-weight",
        label: "Steel Weight & Units",
        benefit: "",
      },
      {
        to: "/bolt-torque",
        label: "Bolt Torque",
        benefit: "",
      },
      {
        to: "/section-properties",
        label: "Section Properties & Buckling",
        benefit: "",
      },
      {
        to: "/beam-analysis",
        label: "Beam Analysis",
        benefit: "",
      },
      {
        to: "/suspended-slab-stair-takeoff",
        label: "Suspended Slab & Stair Takeoff",
        benefit: "",
      },
      {
        to: "/structural-steel-i-beam-calculator",
        label: "Steel I-Beam Weight",
        benefit: "",
      },
      {
        to: "/tall-building-structure",
        label: "Tall Building Structure",
        benefit: "Wind , Seismic , Piles",
      },
      {
        to: "/steel-unit-converter",
        label: "Steel Unit Converter",
        benefit: "",
      },
      {
        to: "/roof-geometry-editor",
        label: "3D Roof Geometry Editor",
        benefit: "",
      },
      {
        to: "/drainage-calculator",
        label: "External Drainage Takeoff",
        benefit: "",
      },
      {
        to: "/septic-sizing-calculator",
        label: "Septic & Soakaway Worksheet",
        benefit: "",
      },
      {
        to: "/lift-traffic-calculator",
        label: "Lift Traffic Calculator",
        benefit: "",
      },
      {
        to: "/stormwater-soakaway",
        label: "Stormwater & Soakaway Calculator",
        benefit: "",
      },
      {
        to: "/circular-reuse",
        label: "Demolition Recovery",
        benefit: "",
      },
      {
        to: "/regional-cost-index",
        label: "Regional Cost Index",
        benefit: "",
      },
      {
        to: "/preliminaries",
        label: "Preliminaries",
        benefit: "",
      },
      {
        to: "/boq-generator",
        label: "BOQ Generator",
        benefit: "",
      },
      {
        to: "/estimate-refresh",
        label: "Estimate Refresh",
        benefit: "",
      },
    ],
  },
];

/** Whether a pathname is a catalogued calculator, ignoring a trailing slash. */
export function isToolRoute(pathname: string): boolean {
  return TOOL_ROUTES.has(pathname.replace(/\/+$/, "") || "/");
}
