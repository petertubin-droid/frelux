/**
 * Long copy for the timber frame and carpentry takeoff.
 *
 * A stud frame is the part of a building that gets ordered from memory: a
 * carpenter knows roughly how many studs a wall needs and adds a few. The prose
 * here explains why the count is done from the run instead, where each length
 * comes from, and which decisions stay with the engineer.
 */

import type { LongFormArticle } from "@/config/faq-longform";

export const TIMBER_FRAME_LONGFORM: Record<string, LongFormArticle> = {
  "timber-frame": {
    description:
      "A stud framed wall is simple to build and surprisingly easy to order badly. The frame is a set of vertical studs at a fixed spacing, held by a bottom plate and one or more top plates, stiffened by noggings between the studs, trimmed around every opening, and often covered by a sheet material on one or both faces. Each of those parts is a separate purchase, and each one is driven by a different dimension.\n\nMost of the mistakes sit in the details. A wall with three windows is not a wall with three holes subtracted from its area, because every opening needs a stud either side of it and a lintel above it, so the frame around an opening is more work than the wall it interrupts. Plates run the full length of the run and lap at corners, so they follow the length and not the net face. Noggings are short pieces that are counted per stud, not per metre of wall. Sheathing does follow the net face, because an opening is a hole in the board as well as in the frame.\n\nThe takeoff on this page frames each run the way a carpenter does, then reports the result as quantities you can order and as roles the price book can answer. Nothing is sized: the page counts what you describe, flags the heights and spans that need an engineer, and prices only where your market has a rate.",
    functions: [
      "Counts studs at your centres with one at each end of every run, and adds the waste allowance you set to the stud length.",
      "Runs plates the full length of each wall for the number of plates you choose, because plates lap rather than stop at the openings.",
      "Places noggings between studs at your vertical spacing and reports the length of short pieces that spacing implies.",
      "Cuts each lintel at the opening width plus 150 mm of bearing at each end, which is the length a carpenter actually handles.",
      "Covers sheathing to the net face after openings, then converts that area into whole sheets at the sheet size you use.",
      "Converts fixings from a stated count per stud, nogging length and sheet into a weight, so the order is a number and not a guess.",
      "Prices every role from the market timber rate and names the roles it could not price instead of leaving a silent zero.",
    ],
    worked:
      "Take a wall 10 metres long and 2.4 metres high at 400 mm centres, with three plates, one row of noggings and no openings. The stud count is the run divided by the spacing, rounded up, plus one for the end: 25 intervals gives 26 studs. Each stud is 2.4 metres, so the stud length is 62.4 metres before waste, and 68.64 metres at ten percent. Plates follow the length three times, which is 30 metres, or 33 metres with the same allowance. Noggings sit in one row at a vertical spacing of 1350 mm, which is 25 gaps at 400 mm, so 10 metres of short pieces and 11 metres with waste. The net face is 24 square metres, and sheathing at ten percent is 26.4 square metres, which is nine sheets of 2.44 by 1.22 metres. The fixings follow from the counts: 12 per stud, 6 per nogging length and 40 per sheet, which is 3.25 kilograms at 4.4 grams each. Add a 1.2 by 1.2 metre window and the face falls to 22.56 square metres, the sheathing falls to five sheets after rounding, and one lintel of 1.65 metres appears.",
    advantages: [
      "The frame is counted the way it is built, so an opening adds a lintel and keeps the studs on either side of it.",
      "Every line carries its basis, which means any number on the page can be recomputed by hand in a minute.",
      "The flags are arithmetic with the number that raised them, so a slender stud or a wide opening can be reviewed instead of argued about.",
      "A market with no timber rate still receives the full takeoff, with the unpriced lines named rather than hidden.",
    ],
    limits: [
      "It is not a structural design: member sizing, grade, restraint, bracing and lintel design belong to an engineer.",
      "It covers the frame and its sheathing, not cladding, insulation, plasterboard, trims or roof carpentry.",
      "Labour, access, erection sequence and the fixings specification are outside it.",
      "It measures the runs you enter, so an unlisted wall or an unmeasured opening is missing from the total.",
    ],
    answers: [
      "The tool counts studs at the centres you choose, with one at each end of every run, then adds plates the full length of the wall, noggings between the studs at your vertical spacing, a lintel over every opening cut at the opening width plus 150 mm of bearing at each end, sheathing to the net face after openings, and the fixings that hold the frame together. Each line is reported as a quantity with its basis, so the number can be checked by hand instead of being taken on trust.",
      "Because a trimmed opening still needs a stud on each side and a lintel above it. The opening reduces the sheathing area and the net wall face, and it adds a lintel, but the frame around the opening is still built, so subtracting the opening from the stud count would undercount the work. The page therefore deducts openings from the face and adds a lintel for each one, which is the way the wall is actually assembled on site.",
      "The ratio is the wall height divided by the stud depth, and it is reported with the number that produced it. Above fifty the page says an engineer must confirm the member, the grade and the restraint before the frame is built. That is a deliberate limit: the tool does the arithmetic and shows its working, but it does not size a member for load, and a flag with a visible number is more useful than a silent assumption that the section is fine.",
      "Each role is priced from your market's own timber rate where the book has one. A role with no rate keeps its quantity and is named as unpriced, so nothing is filled with a neighbour market's figure and no currency is converted to close the gap. A market with no timber price at all still gets the complete takeoff, which is useful for ordering, tendering and comparing quotes even before pricing is available.",
      "The page is a quantity takeoff with prices attached, not a design. It does not choose the grade, size the lintel, specify the fixings, or check bracing and racking. It also does not cover cladding, insulation, plasterboard or the roof carpentry above the wall plate. Those are separate takeoffs, and the frame quantities here are the input to them, not a substitute for them.",
    ],
  },
};
