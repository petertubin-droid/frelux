/**
 * Long copy for the DEFS exterior finish takeoff and the four view envelope.
 *
 * Both pages measure a wall that is already standing, one from dimensions and
 * one from photographs, so the prose carries the same job: what the tool
 * measures, where the arithmetic comes from, and which decisions stay with the
 * person holding the tape.
 */

import type { LongFormArticle } from "@/config/faq-longform";

export const DEFS_FOURVIEW_LONGFORM: Record<string, LongFormArticle> = {
  "defs-calculator": {
    description:
      "A direct applied exterior finish is the quiet version of a rendered wall. There is no insulation board, no adhesive bed and no mechanical fixing grid, just a substrate, a reinforcing mesh bedded into a base coat, a primer and a texture coat on top. Because the layers are thin, the cost sits in the number of passes and the amount of mesh rather than in the thickness of anything.\n\nThat makes it easy to quote badly. A wall with three windows has returns at every opening, and those returns are the same area whether the opening is deep or shallow, so a plain length by height figure undercounts the work. The estimator measures the wall, deducts the openings, then adds the reveal area back, because the mesh and base coat wrap into the opening.\n\nEvery figure the page returns is a quantity first and a price second. In a market with a recorded price the layer is costed; where no price exists the layer keeps its quantity and the page says so.",
    functions: [
      "Measures the wall from the length and height you enter, so the starting figure is your dimension and not a default.",
      "Deducts each opening you list and adds its reveal returns back, which is the area a plain rectangle calculation always loses.",
      "Applies your wastage allowance to the net area before any layer is derived, so cutting loss is visible as its own number.",
      "Converts the net area into backing board, reinforcing mesh, base coat, primer and finish quantities using the published consumption for each layer.",
      "Prices each layer through its own material role, so a missing price in one layer does not hide the rest of the takeoff.",
      "Keeps the layer schedule itemised so a change of substrate or texture can be read against the lines it actually moves.",
    ],
    worked:
      "Take a wall 40 metres long and 3 metres high, which is 120 square metres before anything is deducted. Three windows of 1.5 by 1.2 metres remove 5.4 square metres, leaving 114.6. Each window has a perimeter of 5.4 metres and a reveal depth of 120 millimetres, so each returns 0.65 square metres and the three together add 1.94, bringing the finished area to 116.5 square metres. A wastage allowance of 10 percent lifts the buying quantity to 128.2 square metres of mesh and board. At a base coat consumption of 4.5 kilograms per square metre that is 577 kilograms of base coat, which is 24 bags of 25 kilograms once you round up, and the primer and texture follow the same net area at their own published rates.",
    advantages: [
      "Openings and reveals are handled as separate figures, which is where a simple area calculation quietly loses money on a wall with many windows.",
      "The layer schedule lets you buy mesh, base coat and finish from different suppliers without rebuilding the estimate.",
      "A market with no recorded price still returns usable quantities, so the takeoff works before the price book is finished.",
      "Wastage is a visible allowance you set, not a margin buried inside a rate per square metre.",
    ],
    limits: [
      "It does not design the system: wind loading, substrate suitability, movement joints and fire performance remain an engineer's decision.",
      "It carries no insulation value, because a direct applied system has no foam board.",
      "It excludes scaffolding, access equipment, labour rates and disposal.",
      "It measures what you describe: an unlisted opening or an unmeasured return is missing from the total.",
    ],
    answers: [
      "The wall is measured length by height, every opening you list is deducted, and the reveal returns are added back because board and mesh wrap into the opening. That net figure, lifted by the wastage allowance you set, drives the mesh, base coat, primer and finish quantities. A wall with three windows is therefore not priced as a solid rectangle, and a deep reveal costs more than a shallow one on the same opening.",
      "Each layer is priced from the market book by its own material role: backing board, mesh, base coat, primer and finish coat. Where a role has no recorded price in your market, the line keeps its quantity and the page states that the layer is unpriced, so no figure is borrowed from another market and no currency is converted to fill the gap.",
      "Enter the wall length and height, choose the substrate, list the openings with their reveal depth, set the finish texture and the wastage allowance, then read the layer schedule. Every figure traces back to a dimension you supplied, and each step is printed beside the number so the arithmetic can be checked line by line.",
      "Yes. A cement board substrate takes a different fixing pattern and base coat build up from a masonry wall, so the substrate choice changes the accessory lines as well as the layer schedule. It also changes what the system can be expected to do at a joint, which is why the page asks rather than assuming the common case.",
      "No. DEFS is applied directly to a substrate and contains no insulation board, so it adds no thermal resistance to the wall. When the wall needs an R value, the EIFS estimator adds the foam board and the adhesive or mechanical fixing that holds it, and the two systems should be compared on that difference.",
    ],
  },
  "four-view-envelope": {
    description:
      "Most buildings are measured twice: once badly, with a laser and a notebook, and once properly, with a survey that costs more than the estimate it feeds. Four photographs sit between the two. A phone camera records the elevation with perspective distortion, a homography flattens that distortion out, and one length you know turns pixels into metres.\n\nThe generator asks for the front, back, left and right elevations, has you drag the corners onto the real wall edges, and then reconciles the four scaled views into one shell. Front and back should agree on width, left and right should agree on depth, and where they disagree the page shows the difference instead of averaging it away.\n\nWhat comes out is a footprint, a perimeter, a net wall area with openings deducted, a true roof area, and a DXF plan that can be reopened in CAD. Every dimension carries its working, which is the point: a takeoff you can audit is worth more than a number you have to trust.",
    functions: [
      "Flattens each elevation with a homography, so perspective is removed before a single dimension is taken.",
      "Scales all four views from the one length you enter, which means one tape measurement sets the whole model.",
      "Reconciles the elevations into a footprint and perimeter, and reports where two views disagree about the same wall.",
      "Deducts the openings you mark to give net wall area, the figure a paint, render or cladding estimate starts from.",
      "Measures the roof as true area, not plan area, so pitch is not lost when the plan is flat.",
      "Exports the reconciled shell as a DXF plan so a second person can check the geometry without repeating the survey.",
    ],
    worked:
      "A bungalow is photographed on four sides and the front wall is measured at 14.2 metres. On the flattened front view the wall spans 640 pixels, so the scale is 22.2 millimetres per pixel. The right elevation spans 410 pixels, giving a depth of 9.1 metres, which reconciles with the left elevation at 408 pixels and 9.05 metres. The perimeter is therefore 2 times 14.2 plus 2 times 9.1, which is 46.6 metres, and at a wall height of 3 metres the gross wall area is 139.8 square metres. Nine openings remove 16.2 square metres, leaving 123.6 square metres of net wall. The roof is a gable at 22 degrees, so a plan area of 129.2 square metres becomes 139.4 square metres of true roof area once the pitch is applied.",
    advantages: [
      "A whole building can be measured from the ground in minutes, without a ladder, a scaffold or a total station.",
      "The reconciliation step turns four photographs into a checked shell instead of four unrelated areas.",
      "The DXF export lets another person audit the geometry, which is what makes a photo takeoff usable on a real quote.",
      "Net wall area and true roof area are reported separately, because a pitched roof is larger than the footprint it covers.",
    ],
    limits: [
      "It measures the envelope above ground, not the site, the boundary or anything below the damp proof course.",
      "A wall that cannot be photographed square on, or that is obscured by a fence, a tree or a neighbour, cannot be reconciled reliably.",
      "It does not replace a measured survey where exact areas carry contractual weight, and it does not design anything.",
      "Corners are placed by hand, so accuracy rests on the person dragging them as much as on the arithmetic that follows.",
    ],
    answers: [
      "Each elevation is flattened with a homography so the perspective stops distorting it, the corners are dragged onto the real wall edges, and the single length you state sets the scale for all four views. The scaled elevations are then reconciled into a footprint, a perimeter and a net wall area, with disagreements between views reported rather than hidden.",
      "The generator sums the four elevations, deducts the openings you mark and reports net wall area, which is the figure a paint, render or cladding estimate starts from. The roof is measured separately as true area, not plan area, because a pitched roof is larger than its footprint and a flat plan understates the covering.",
      "Accuracy rests on the one length you supply and on the corners you place, so a tape across a real wall matters more than the camera. Every dimension is shown with its working, which lets you check the shell against the site instead of accepting an opaque number. Where the four views disagree, the difference is shown and you decide which measurement to trust.",
      "The export is a DXF plan of the reconciled shell, so the footprint can be opened in CAD and measured again by someone who was not on site when the photographs were taken. That is what makes the takeoff reviewable rather than personal to whoever held the phone.",
      "Skip it when the building cannot be photographed square on, when a wall is obscured, or when the job needs a surveyed boundary. A four view takeoff measures the envelope above ground, not the site, and on a contract that depends on exact areas it supports a measured survey instead of replacing it.",
    ],
  },
};
