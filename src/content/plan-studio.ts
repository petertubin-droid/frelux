/**
 * The words the Plan Studio page and its prerendered HTML share.
 *
 * The page renders these, and the static HTML a crawler reads carries the same
 * title, description, about copy, questions and structured data. A test holds
 * the two copies together, so a search result cannot promise what the page does
 * not say. Nothing here names one country's currency or plot sizes: the studio
 * is used in every market the calculators cover, and prices only where a market
 * has its own price book.
 */

import type { AboutThisToolConfig } from "@/config/about-this-tool";
import type { RelatedLink } from "@/components/seo/SeoSections";
import { FLOOR_PLAN_OCR_PATH } from "@/content/floor-plan-ocr";

export const PLAN_STUDIO_PATH = "/plan-studio";

/** 52 characters: fits desktop and mobile search results without truncation. */
export const PLAN_STUDIO_TITLE =
  "Plan Studio: Free 2D & 3D Floor Plan Editor | FRELUX";

/** 152 characters: under the 160-character snippet cut with a clear CTA. */
export const PLAN_STUDIO_DESCRIPTION =
  "Draw 2D & 3D floor plans free online. Add rooms, curved walls, doors, windows, furniture & roofs, check plot setbacks, export PDF & price live. Try now.";

export const PLAN_STUDIO_KEYWORDS =
  "free online floor plan maker, 2D and 3D floor plan creator, draw floor plan online free, blueprint to 3D floor plan, interactive floor plan creator, free floor plan maker, draw floor plan online, 2D floor plan editor, 3D house plan viewer, architectural floor plan creator, house plan designer free, building plan drawing software, floor plan with dimensions, floor plan cost calculator, floor plan to BOQ, plot setback checker, curved wall floor plan editor, multi-storey duplex floor plan maker, room schedule generator, door and window schedule, floor plan PDF export, printable architectural drawing sheet, floor plan OCR photo to drawing, floor plan furniture layout, roof plan gable hip flat, masonry block count from floor plan, metric and imperial floor plan, mobile touch floor plan app, angled room floor plan, 45 degree room layout, one-click curved wall tool, bay and bow window floor plan, plan studio";

export const PLAN_STUDIO_LANGUAGES = [
  "en",
  "ar",
  "de",
  "es",
  "fr",
  "hi",
  "id",
  "ja",
  "nl",
  "pt",
  "ru",
  "sw",
  "zh",
] as const;

export const PLAN_STUDIO_FEATURE_LIST: readonly string[] = [
  "Interactive 2D floor plan drafting board with 50 mm metric and 1 inch imperial grid snapping",
  "Start from a blank board, published building plan, OCR floor plan photo, browser library, account library or JSON import",
  "Multi-storey building editor with floor tabs, copy-from-floor-below and staircase checks",
  "Room, angled room (45° one-click), staircase and outdoor space palettes (balconies, sit-outs and exterior spaces) with exact dimensions and angle presets (0°, 15°, 30°, 45°, 60°, -45°)",
  "Direct curved wall drawing mode with live bow depth and Flip bow controls, one-click Curve whole wall, plus straight, bent, shifted and partition walls with edge-sliding and room joining",
  "Six door styles (single, double, sliding, pocket, bifold, archway) and fourteen window styles (casement, sliding, fixed, louvre, frameless glass, tall frameless glass, awning, hopper, tilt and turn, pivot, sash, clerestory, bay and bow) with configurable panes",
  "Furniture and fixture library (bedroom, living, kitchen, bathroom, office) with overlap and door-blocking checks",
  "Realistic 3D building view with procedural plaster, roof tile, timber, tile, concrete and walnut textures, lighting moods (Morning, Noon, Golden hour, Studio), foundation plinth, cutaway, 6 camera angles and PNG export",
  "Realistic movable 2D elevation views (Front, Rear, Right and Left) with projected doors, windows, roof shading, datum dimensions, pan and zoom controls, and SVG export",
  "Automatic browser draft save and restore as you draw so refreshes or accidental tab exits never lose work, alongside named browser saves, cloud library and JSON export",
  "Plot size and front/side/rear setback checker with scaled site plan preview",
  "Live area, wall run, opening schedule, masonry block count and local Build-to-Roof cost panel",
  "Live geometric and buildability checks highlighting overlapping rooms, minimum sizes, misplaced openings and setback overflows",
  "Printable 200 DPI PNG and PDF architectural drawing sheets (A4, A3, Letter) at standard scales with title block and schedules",
  "Full undo/redo history, magnet snapping, keyboard shortcuts, touch pinch-zoom, magnified loupe, landscape and full-screen modes",
  "Direct handoff to FRELUX trade calculators for blockwork, roofing, plastering, tiling, painting, electrical and plumbing",
  "Available in English plus 12 translated interface languages across global markets",
];

export const PLAN_STUDIO_ABOUT: AboutThisToolConfig = {
  slug: "plan-studio",
  route: PLAN_STUDIO_PATH,
  name: "Plan Studio",
  category: "design",
  scope:
    "Plan Studio is a free browser-based 2D drafting board, realistic 3D building viewer and movable 2D elevation studio for residential and light building plans. Start from a blank board, a published building plan, a photograph read with OCR, or a saved JSON file. Your active drawing automatically saves in your browser as you work so a refresh or exit will not lose progress. Draw rooms, staircases and outdoor spaces across multiple floors; reshape straight, shifted, bent or curved walls; place and edit six door styles and fourteen window styles, bay and bow windows included (including promoting counted living room openings directly onto walls); lay out furniture with clearance checks; inspect a textured 3D building model with lighting presets, roof styles and PNG export; pan and zoom all four realistic 2D elevations; check the footprint against your plot and setbacks; and measure areas, block counts and live costs as you draw.",
  inputs:
    "Starting source (blank board, published plan, OCR drawing photo, saved preset or JSON file), room names, uses, sizes and angles, floor count, wall thicknesses and shapes (straight, shift, bend or curve), door and window types, styles, widths, heights and positions, roof style and pitch, optional furniture items, plot width/depth and front/side/rear setbacks, and your selected market.",
  result:
    "Measured gross floor area, external and partition wall runs, opening and room schedules, estimated masonry block count, live Build-to-Roof cost (where your market has reference prices), buildability and setback checks, a realistic rotatable 3D building preview with PNG export, movable 2D cardinal elevations with SVG export, automatic browser draft recovery, printable A4/A3/Letter PNG and PDF drawing sheets at 200 DPI with standard architectural scales, downloadable JSON project files, and direct handoff to all FRELUX trade calculators.",
  methodologyHeading: "How the drawing is measured, checked and priced",
  methodology:
    "Every room, wall and opening snaps to a 50 mm metric grid (1 inch in imperial markets) so drawn sizes map to buildable dimensions. Floor area sums the drawn rooms on each storey, and multi-storey totals add every floor together. A new drawing starts with the selected market's usual walls and roof: for example a 203 mm block or stud wall and an asphalt-shingle gable in the United States, a 275 mm brick-and-block cavity wall and a tiled gable in the United Kingdom, and a 225 mm block wall with a longspan hip roof in Nigeria (markets without a verified wall profile start at 225 mm external and 150 mm partition). Opening areas are deducted from wall runs to estimate masonry block counts. Geometric checks run after each edit to flag overlapping rooms, rooms narrower than their selected use allows, openings that exceed their wall, upper floors without a staircase, furniture blocking a door or leaving its room, and footprints that cross a plot setback. Where your selected market has a local price book, the drawing feeds the Build-to-Roof engine directly for live pricing in that market's currency; elsewhere it reports measured quantities only rather than inventing prices.",
  verifiedAssumptions: [
    "Drafting grid snaps to 50 mm in metric markets and 1 inch in imperial markets, with magnet alignment to neighbouring edges and wall centres.",
    "Default walls and roof follow the selected market (225 mm external and 150 mm partition where no verified local wall profile exists); every thickness, roof style, pitch, eave and covering can be changed, a saved plan keeps its own, and masonry block counts assume hollow/solid blockwork.",
    "Setback validation is strictly geometric against the front, side and rear distances you enter; it does not replace statutory planning approval.",
    "Furniture and fixtures use market-aware standard sizes (such as Twin, Full, Queen and King beds in North America) and are never priced or added to material quantities.",
    "The realistic 3D building view uses procedural surface textures, daylight presets (Morning, Noon, Golden hour, Studio), foundation plinth grounding and the exact drawn plan and roof style (gable, hip, flat with parapet, or none at 10 to 45 degrees pitch) as a read-only preview.",
    "The 2D elevation views project doors, windows, floor levels, roof silhouettes and heights from the same model as the 3D view across all four cardinal facades (front, rear, right and left), with pan, zoom and SVG export.",
    "Automatic draft save stores your active drawing inside this browser's local storage as you draw and restores it on reload; clearing the board or starting a blank preset clears the draft.",
    "Exported PNG and PDF drawing sheets render at 200 DPI on A4, A3 or Letter paper using standard architectural scales and local market paper defaults.",
  ],
};

export interface PlanStudioFaq {
  question: string;
  answer: string;
}

export const PLAN_STUDIO_FAQS: PlanStudioFaq[] = [
  {
    question: "What is Plan Studio?",
    answer:
      "Plan Studio is a free drafting board for building plans. Start from a published plan, a photo of a drawing or a blank board, then add, size, move and rename rooms, reshape the outer wall, draw each floor, and place doors and windows on a chosen wall. The floor area, wall runs and schedules are measured from the drawing as it changes.",
  },
  {
    question: "Is Plan Studio free to use without signing up?",
    answer:
      "Yes. Drawing, 3D previewing, setback checking, live quantity measurement, browser saving, JSON import/export, and PNG or PDF drawing sheet export all work free in your browser without creating an account. Signing in is optional and only needed if you want to store presets in your own cloud library across devices.",
  },
  {
    question: "Can I draw more than one floor?",
    answer:
      "Yes. Each floor is its own drawing with its own rooms and openings, and the building total is the sum of the floors. A new floor starts as a copy of the one below, so a duplex or storey building can be edited floor by floor.",
  },
  {
    question: "Can I preview my floor plan in realistic 3D and add a roof?",
    answer:
      "Yes. Open the 3D model view to inspect your drawn plan as a textured 3D building with stucco walls, roof tiles, timber/tile/concrete/paving floors, walnut doors, reflective glass, a grounded foundation plinth and sky horizon. Switch between Render, White model and Lines finishes, choose Morning, Noon, Golden hour or Studio lighting, inspect 3D, Top, Front, Back, Side or Left camera views, toggle Cutaway, add gable, hip, flat parapet or open roofs (10 to 45 degrees pitch), and download a PNG image. Nothing you rotate in 3D alters the 2D drawing.",
  },
  {
    question: "Are the 2D elevations realistic and movable?",
    answer:
      "Yes. Switch to 2D elevations inside the preview panel to inspect all four facades (Front south, Rear north, Right east and Left west) with real doors, windows, glass reflections, frames, sills, roof tile courses, floor datum ticks and dimension strings. Drag to pan, scroll or use plus and minus buttons to zoom, double-click or press 0 to reset, view all four together or focus on one facade, and export crisp SVG files.",
  },
  {
    question: "Does Plan Studio support curved, bent and partition walls?",
    answer:
      "Yes. You can draw new walls square to the grid or hold Shift for free angles, slide or delete shared walls to join two rooms into one, and reshape wall sections with shift (recess or bay), bend (chamfer) or curve geometry. External and internal partition walls can each be edited without losing connected openings.",
  },
  {
    question: "What door and window styles can I place?",
    answer:
      "Plan Studio supports six door styles (single leaf, double, sliding, pocket, bifold and archway) and fourteen window styles (casement, sliding, fixed, louvre, frameless glass, tall floor-to-ceiling frameless glass, awning, hopper, tilt and turn, pivot, sash, clerestory, and bay and bow windows that stand out from the wall) with configurable pane counts. Drag any opening along its wall with magnet snapping to corners or centres.",
  },
  {
    question: "Can I add furniture and check room clearances?",
    answer:
      "Yes. Place standard bedroom, living, kitchen, bathroom and office furniture inside any room at market-aware sizes (including Twin, Full, Queen and King beds in North America). Drag to reposition, press R to rotate 90 degrees and Delete to remove. Checks warn if a piece leaves its room, overlaps another item or blocks a door. Furniture is never priced or counted in material quantities.",
  },
  {
    question: "Does the plan have to fit a plot?",
    answer:
      "You can check it. Choose a common plot size in feet or metres, or enter your own, then set the front, side and rear setbacks your planning authority requires. The site plan shows the buildable area and whether the building fits, and a plan that runs past a setback is refused, so it cannot be priced as if it were buildable.",
  },
  {
    question: "Does the drawing show what the building costs?",
    answer:
      "Where your market has its own price book, yes: the live cost panel prices the drawing with the Build-to-Roof engine as it changes, in your market's currency. Everywhere else the panel still measures the floor area, wall area, openings and block count, and says plainly that no local prices are available rather than showing another country's prices in your currency.",
  },
  {
    question: "Which units and wall thicknesses does it use?",
    answer:
      "Rooms are drawn in metres on a 50 mm grid, and plot sizes can be chosen in feet or metres with both shown. New drawings start with your market's usual wall thickness (for example 203 mm in the United States, 275 mm in the United Kingdom, 225 mm in Nigeria), the common block sizes stay selectable, and the block count follows the thickness you choose. The count assumes a masonry building.",
  },
  {
    question: "Can I turn a photo of a floor plan into an editable drawing?",
    answer:
      "Yes. Use Read a plan photo inside Plan Studio, or open the dedicated Floor plan OCR page and send the result straight into the editor. The reader pulls room names and dimensions from printed or hand-drawn plans in your browser so you can snap, verify and edit every room on the grid.",
  },
  {
    question: "Can I export my plan as PDF, PNG or JSON?",
    answer:
      "Yes. Export PNG and Export PDF generate 200 DPI architectural drawing sheets with a title block, scale bar, north arrow and room totals on A4, A3 or Letter paper (defaulting to Letter in North America and A4 elsewhere) at standard scales. Export JSON saves the complete editable drawing so you can share it or reopen it anytime with Import JSON.",
  },
  {
    question: "Can I add staircases, balconies and outdoor spaces?",
    answer:
      "Yes. Use Add staircase to place flights connecting storeys, and use the outdoor space buttons to add balconies, sit-outs and exterior areas outside the main walls. Checks also warn if an upper floor is missing a staircase connecting it to the level below.",
  },
  {
    question: "Do the plans feed the calculators?",
    answer:
      "Yes. Use in the calculators makes the drafted plan the shared building, so blockwork, roofing, plastering, tiling, painting, electrical and plumbing all measure the same rooms and openings.",
  },
  {
    question: "Does Plan Studio work on a phone or tablet?",
    answer:
      "Yes. On touch screens it adapts with one-finger dragging, a magnified loupe while moving or resizing grips, double-tap rotation, two-finger pinch zoom that never shifts rooms, room chips to pick tiny spaces by name, and Landscape or Full screen modes. For intensive multi-room drafting you can export JSON and continue on a computer.",
  },
  {
    question: "Which languages and markets are supported?",
    answer:
      "Plan Studio supports English alongside 12 translated interface languages (Arabic, German, Spanish, French, Hindi, Indonesian, Japanese, Dutch, Portuguese, Russian, Swahili and Chinese). Paper defaults, bed sizes, units and live price books follow the market you select.",
  },
  {
    question: "How do live Checks catch drawing mistakes?",
    answer:
      "After every change, Checks scans the drawing and marks each finding with an icon and clear label: Error items block handoff (such as overlapping rooms, rooms narrower than their use allows, openings too wide for their wall or buildings crossing a plot setback), while Check warnings highlight items to review before building.",
  },
  {
    question: "Is my drawing saved automatically if I refresh or leave?",
    answer:
      "Yes. Plan Studio automatically saves your active drawing in this browser as you draw and flushes changes when you refresh or close the tab, then restores your work when you return. You can also click Save to keep named plans in your browser library, Export JSON to download a shareable file, or sign in to save presets to your account cloud library. Starting a blank preset or clearing the board removes the autosaved draft, and nothing is ever published publicly unless you publish it.",
  },
  {
    question: "Can I draw angled rooms and curved walls?",
    answer:
      "Yes. Use the one-click Angled room button to place a 45 degree room or set any room to 0, 15, 30, 45, 60 or -45 degrees with the quick angle presets. For arcs, pick the Curved wall tool (or click Curve whole wall on an existing edge) and tune bow depth or tap Flip bow with a live arc preview.",
  },
];

export const PLAN_STUDIO_RELATED_LINKS: RelatedLink[] = [
  {
    label: "Floor plan OCR",
    path: FLOOR_PLAN_OCR_PATH,
    description: "Read rooms and sizes off a photo of a drawing",
  },
  {
    label: "Build-to-Roof Estimator",
    path: "/build-to-roof-estimator",
    description: "Foundation to roof materials and cost",
  },
  {
    label: "Mathematical Plan Elevation",
    path: "/mathematical-plan-elevation",
    description: "Heights, roof area and quantities from dimensions",
  },
  {
    label: "Design plans",
    path: "/design-plans",
    description: "Published plans with room and opening schedules",
  },
  {
    label: "Building types",
    path: "/building-types",
    description: "Room schedules for every building type",
  },
  {
    label: "BOQ Generator",
    path: "/boq-generator",
    description: "Structured bill of quantities from your building",
  },
];
