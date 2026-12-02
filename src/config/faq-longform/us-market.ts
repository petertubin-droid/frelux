import type { LongFormArticle } from "@/config/faq-longform";

/**
 * Long form copy for the US framing and drywall takeoff.
 *
 * The prose keeps its figures generic on purpose: the quantities a reader needs
 * come from the page's own arithmetic, and no price or coverage rate is quoted
 * here that the market could contradict.
 */
export const US_MARKET_LONGFORM: Record<string, LongFormArticle> = {
  "us-framing-drywall": {
    description: `A US wood-frame house is a different animal from a masonry building, and the takeoff has to follow the method rather than the habit. The wall is studs at sixteen or twenty-four inches on centre, sheathed and boarded, with joint tape and compound over the joints. The roof is asphalt shingles counted by the square, underlayment by the roll, and nails by the thousand. Estimating that work with screeding and blockwork vocabulary produces numbers a contractor cannot order from, which is the gap this page closes.

This calculator counts the material for a stud wall, the drywall that finishes it, and an asphalt shingle roof, in feet and inches, at US coverage conventions. It reports studs, plates, sheets, joint tape, compound and screws for the wall; squares, bundles, underlayment rolls, nails and ridge cap for the roof; and it prints the expression behind every figure so the count can be checked by hand. Labour is kept separate and deliberate: the estimator enters their own hourly rate, and the page reports that the rate is priced at the national baseline because no reviewed ZIP-code index has been seeded. A local multiplier that was guessed would read as local knowledge and be wrong.`,
    functions: [
      "Counts studs from the wall length in inches divided by the stud spacing, rounded up, plus the closing stud and any extras for corners and openings.",
      "Derives plate material as three times the wall length: a sole plate and a double top plate.",
      "Converts wall area and waste into 4 by 8 sheets at 32 square feet each, on one face or both.",
      "Calculates joint tape in linear feet, joint compound in gallons and screws per sheet from stated coverage rates.",
      "Converts roof area measured on the slope into roofing squares, shingle bundles, 400 square foot underlayment rolls and nails.",
      "Applies the estimator's own labour rate and states whether the basis was national or a local index.",
    ],
    worked:
      "Take a twenty foot wall, eight feet high, framed at sixteen inches on centre, boarded on one face with ten per cent waste. The face area is one hundred and sixty square feet. Studs are twenty multiplied by twelve, divided by sixteen, which is fifteen spaces, plus one closing stud, giving sixteen studs before any extras for corners or window cripples. Plates are three times twenty, sixty linear feet. Boarding needs one hundred and sixty square feet increased by ten per cent, one hundred and seventy-six square feet, divided by thirty-two per sheet and rounded up to six sheets. Tape runs at nought point three seven feet per square foot, which is fifty-nine point two linear feet. Compound at nought point nought one gallons per square foot is one point six gallons, and six sheets at thirty-two screws each is one hundred and ninety-two screws. Boarding both faces doubles the area to three hundred and twenty square feet, which after waste is three hundred and fifty-two, exactly eleven sheets. The ceiling applies once to the doubled figure, so the answer is eleven rather than the twelve a doubled single-face count would suggest. For the roof, three thousand square feet on the slope with ten per cent waste is three thousand three hundred square feet, thirty-three squares. Three bundles per square is ninety-nine bundles, underlayment is nine rolls at four hundred square feet, nails are ten thousand five hundred and sixty, and forty linear feet of ridge takes two bundles of cap.",
    advantages: [
      "Uses the assemblies an American crew actually builds, so a count can be handed to a supplier without translation.",
      "Prints every coverage rate and waste allowance beside the quantity, so the arithmetic survives an audit.",
      "Lets the estimator override tape, compound and screw coverage when their own supplier or crew differs.",
      "Keeps material counts and labour rates apart, which is how a US bid is actually structured.",
      "Refuses to invent a city labour index, so a quote never carries a fabricated local adjustment.",
    ],
    limits: [
      "Quantities only: no material prices, no supplier catalogue and no retail lookup.",
      "Framing excludes engineered lumber design, shear and hold-down requirements, and any code check.",
      "Roof area must be measured on the slope; converting a plan area needs the pitch applied first.",
      "Drywall finishing levels beyond a standard three-coat tape and fill are not modelled.",
      "Labour is the estimator's own rate at the national baseline until a reviewed ZIP dataset exists.",
    ],
    answers: [
      "Studs are counted from the wall length in inches divided by the spacing, rounded up to whole spaces, plus one closing stud. A twenty foot wall at sixteen inches on centre has fifteen spaces and sixteen studs. Corners, intersections and cripples around openings are added by the estimator, because how many a wall needs depends on the openings in it and on the framing details, which no formula can see from a length and a height alone.",
      "The plate count is three times the wall length because a wall has a sole plate at the floor and a double top plate at the ceiling. The double top plate is not decoration: it is what ties intersecting partitions together and carries the ceiling or floor above across the joints, and omitting it from an order leaves the crew short of the longest pieces on the job.",
      "Sheets come from the boarded area multiplied by one plus the waste allowance and divided by thirty-two square feet per four by eight sheet, rounded up. Boarding both faces doubles the area first and the ceiling applies once to that doubled figure, so a wall that needs six sheets on one face needs eleven on two, not twelve. That difference of one sheet is the kind of error that shows up as a credit at the end of a job.",
      "A roofing square is one hundred square feet measured on the slope, and shingles are sold by the bundle at three bundles to a square for three-tab and architectural products. Underlayment comes in rolls covering about four hundred square feet, hand nailing takes roughly three hundred and twenty nails per square, and ridge cap covers about twenty linear feet per bundle, so hips and ridges are counted from their length rather than from the roof area.",
      "Not yet. The page applies the rate the estimator enters at the national baseline and says plainly that no local adjustment was made. A defensible ZIP adjustment needs a crosswalk from ZIP code to metro area, wage indices against a stated base year, and a licence for the source, and none of that is seeded. Inventing a multiplier would put a fabricated local figure on a client-facing quote, which is worse than an honest national one.",
    ],
  },
};
