/**
 * The words the Plan Studio page and its prerendered HTML share.
 *
 * The page renders these, and the static HTML a crawler reads carries the same
 * title, description and questions. A test holds the two copies together, so a
 * search result cannot promise what the page does not say. Nothing here names
 * one country's currency or plot sizes: the studio is used in every market the
 * calculators cover, and prices only where a market has its own price book.
 */

export const PLAN_STUDIO_PATH = "/plan-studio";

/** 57 characters: fits a desktop result without truncation. */
export const PLAN_STUDIO_TITLE =
  "Plan Studio: Draw a Floor Plan and Price It Live | FRELUX";

/** Under 160 characters, so the whole promise survives the snippet cut. */
export const PLAN_STUDIO_DESCRIPTION =
  "Draw a floor plan room by room, place doors and windows, check it against plot setbacks, and read areas, block counts and local cost as you draw. Free.";

export const PLAN_STUDIO_KEYWORDS =
  "free floor plan drawing tool, draw building plan online, 2D floor plan editor, floor plan cost calculator, plot setback checker, building plan drawing software, room schedule from a drawing, house plan maker, plan studio";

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
    question: "Can I draw more than one floor?",
    answer:
      "Yes. Each floor is its own drawing with its own rooms and openings, and the building total is the sum of the floors. A new floor starts as a copy of the one below, so a duplex or storey building can be edited floor by floor.",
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
      "Rooms are drawn in metres on a 50 mm grid, and plot sizes can be chosen in feet or metres with both shown. External walls default to 225 mm and partitions to 150 mm, with 125 mm partitions available, and the block count follows the thickness you choose. The count assumes a masonry building.",
  },
  {
    question: "Do the plans feed the calculators?",
    answer:
      "Yes. Use in the calculators makes the drafted plan the shared building, so blockwork, roofing, plastering, tiling, painting, electrical and plumbing all measure the same rooms and openings.",
  },
  {
    question: "Is my drawing saved?",
    answer:
      "Only where you choose. Save keeps it in this browser, Export JSON downloads a file you can import later or share, and a signed-in account can keep presets in its own library. Nothing is published unless you publish it.",
  },
];
