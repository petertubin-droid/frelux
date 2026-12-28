/**
 * The words the floor plan OCR page and its prerendered HTML share.
 *
 * The page renders these and the static HTML a crawler reads carries the same
 * title, description and questions; a test holds the two copies together, so a
 * search result cannot promise what the page does not say.
 */

export const FLOOR_PLAN_OCR_PATH = "/floor-plan-ocr";

/** 53 characters: fits a desktop result without truncation. */
export const FLOOR_PLAN_OCR_TITLE =
  "Floor Plan OCR: Photo to Editable Plan, Free | FRELUX";

/** 156 characters: the whole promise, before the snippet is cut. */
export const FLOOR_PLAN_OCR_DESCRIPTION =
  "Turn a photo of a floor plan into an editable plan in seconds. Reads room names and sizes in mm, m or feet, in 11 languages. Free, private, in your browser.";

export const FLOOR_PLAN_OCR_KEYWORDS =
  "floor plan OCR, floor plan OCR scanner, photo to floor plan converter online, convert sketch to floor plan free, blueprint to 3D floor plan converter, blueprint text and dimension recognition, extract dimensions from floor plan image, floor plan from photo, read floor plan image, image to floor plan converter, plan photo to editable plan, building plan reader, OCR construction drawings, floor plan to estimate, free floor plan converter";

export interface OcrFaq {
  question: string;
  answer: string;
}

export const FLOOR_PLAN_OCR_FAQS: OcrFaq[] = [
  {
    question: "Can I get a floor plan from a photograph of a drawing?",
    answer:
      "Yes. Photograph or scan a printed or hand-drawn plan, and the reader returns the rooms it can see with their sizes, then opens them on the Plan Studio board so you can finish the drawing, check the doors and windows, and price the building.",
  },
  {
    question: "Which dimensions can it read?",
    answer:
      "Millimetres as plans write them (3600), metres (3.6 m or 3,6 m), centimetres (360 cm), feet and inches (12'6\"), bare feet on an imperial drawing, and floor areas in m², square feet or Japanese jō (帖, 畳). A number with no unit is read as millimetres on a metric drawing and feet on an imperial one, and the review screen says which reading it used for each room.",
  },
  {
    question: "Which languages can it read on a drawing?",
    answer:
      "English, Spanish, French, German, Dutch, Portuguese, Italian, Arabic, Simplified and Traditional Chinese, and Japanese, each read together with English. The language follows your market and can be changed before reading; the first read in a language downloads its text model once.",
  },
  {
    question: "Does it invent rooms or sizes it cannot read?",
    answer:
      "No. A label with no dimension near it is listed as named but not sized, and a dimension with no label becomes an unnamed space rather than a guessed room. A room the drawing sizes only by area is drawn square and flagged for you to reshape. Nothing is averaged, filled in or copied from a template.",
  },
  {
    question: "Are doors and windows read from the drawing?",
    answer:
      "Yes, when the drawing marks them: D, D1, W2, DW, door, window and entrance marks, with the size beside the code when the drawing states one. A mark with no size takes the market standard and the review screen names it, and a room with no marks starts with none rather than a guessed door.",
  },
  {
    question: "Can I upload a PDF or an iPhone HEIC photo?",
    answer:
      "Not directly. The reader opens PNG, JPG, WebP and BMP images up to 20 MB. Export the plan page of a PDF as an image, or save the HEIC photo as JPG or take a screenshot of it, and read that.",
  },
  {
    question: "What happens after the rooms are read?",
    answer:
      "The rooms become a plan in the Plan Studio, where every side is on the drafting grid. From there the plan feeds the estimators, so the wall, roof, plastering, tiling, painting, electrical and plumbing quantities are measured from the rooms you can see on the board.",
  },
  {
    question: "Is my drawing uploaded anywhere?",
    answer:
      "No. The text recognition runs in your browser, and the image is not sent to a FRELUX server. Only the language model is downloaded to your browser. Only the plan you accept is saved, and only where you choose to save it.",
  },
];

export const FLOOR_PLAN_OCR_STEPS = [
  {
    name: "Photograph the plan",
    text: "Take a straight, evenly lit photo or scan of the drawing, square to the camera, with the room names and dimension text legible.",
  },
  {
    name: "Read the drawing",
    text: "Choose the drawing's units and language, then read it. Every room comes back with its size, the confidence behind it and how any figure without a unit was read.",
  },
  {
    name: "Check and open it in Plan Studio",
    text: "Review what was read and what could not be paired, then open the rooms on the Plan Studio board, where every side snaps to the drafting grid.",
  },
  {
    name: "Price the same building",
    text: "The board hands the plan to the estimators, which measure the walls, roof, finishes and services from the rooms on it, at your market's rates.",
  },
];
