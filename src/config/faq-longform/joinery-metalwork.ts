/**
 * Long copy for the joinery, glass and metalwork estimator.
 *
 * The prose explains why fabricated work is counted, not priced from a
 * book, where each trade module comes from, and which decisions stay with the
 * fabricator or the engineer.
 */

import type { LongFormArticle } from "@/config/faq-longform";

export const JOINERY_METALWORK_LONGFORM: Record<string, LongFormArticle> = {
  "joinery-metalwork": {
    description:
      "A kitchen, a wardrobe, a balustrade, a set of burglary bars and a run of aluminium windows have one thing in common: nobody sells them off a shelf. They are fabricated to the opening they fill, so their price is a quotation, not a list rate. That is why this tool counts and not by pricing. It turns your measured runs and openings into the quantities a fabricator actually works from, and then lets your own quoted rates turn those quantities into money.\n\nThe counting still has to follow the trade, or the quantities will not match the quote. Cabinets are made in 600 mm modules, so a run is divided by 600 mm and rounded up: a 3.6 m run is six cabinets, and a 3.7 m run is seven, because the last cabinet is cut down, so the whole run is not resized. Wardrobe doors follow the same module, while the carcass is divided into bays of about 1.2 m, each with its own hanging rail. Balustrade posts sit at a maximum of 1.8 m apart with one at the end of the run, and the infill bars behind them are set at 110 mm centres, which is the gap a balustrade is allowed. Burglary bars are counted vertically at 100 mm and horizontally at 300 mm, per opening, because that is how a fabricator cuts and welds them.\n\nThe result is a takeoff you can hand to three fabricators and compare like for like. What it deliberately does not do is choose a glass thickness, a bar diameter, a fixing detail or a fire rating. Those are product and engineering decisions that depend on the loads, the height, the certification and the warranty the fabricator is offering. The page counts what you describe and says so plainly, which is more useful than a confident number that cannot be defended.",
    functions: [
      "Counts base cabinets and wardrobe doors at the 600 mm trade module, rounding up so the last unit is a cut, not a gap.",
      "Runs the worktop along the base run unless you give it a separate length, and adds plinth and two end panels for a kitchen.",
      "Divides wardrobe runs into bays, giving one hanging rail per bay and carcass board for both faces at the height entered.",
      "Counts balustrade posts at the 1.8 m maximum spacing plus one at the end, with infill bars at 110 mm centres and the bar length behind them.",
      "Counts burglary bars at 100 mm vertical and 300 mm horizontal centres per opening, and repeats the count for repeated openings.",
      "Measures aluminium windows and burglary proof as width times height times the number of openings, the area a fabricator prices in.",
      "Prices any line you give a rate for and leaves the rest as quantities, reporting how many lines carry a rate.",
    ],
    worked:
      "A kitchen with a 3.6 m base run and four wall units is six base cabinets, four wall units, 3.6 m of worktop, 3.6 m of plinth and two end panels. Add a 3 m wardrobe at 2.4 m high: five doors, three bays, 3 m of rail and 14.4 square metres of carcass board for the two faces. A 3.6 m balustrade at 1.1 m takes three posts, 32 infill bars at 110 mm centres, 35.2 m of bar and 3.6 m of top rail. Two burglary openings of 1.2 m by 1.2 m give 2.88 square metres of protected area and 43.2 m of bar. If your fabricator quotes 45,000 per base cabinet and 60,000 per metre of balustrade, those two lines price at 270,000 and 216,000, and every other line stays a quantity until you rate it.",
    advantages: [
      "The counts match the modules fabricators quote in, so a quotation can be checked line by line instead of being accepted as a lump sum.",
      "Every rule is printed beside the number it produced, so a disagreement about a post count is a conversation about 1.8 m.",
      "Quantities without rates stay visible as quantities, so the total never hides an invented price for work nobody has quoted.",
      "The same page covers kitchen, wardrobe, balustrade, burglary proof, security doors and windows, which is the whole fabricated package in one takeoff.",
    ],
    limits: [
      "It does not size glass, bar diameters, fixings or door ratings; those need the fabricator or an engineer, and the certification that goes with them.",
      "A priced total is only as good as the rates you enter, and rates vary with finish, hardware, brand and lead time.",
      "Curved runs, raked balustrades, specialist systems and bespoke cabinetry need a direct quotation.",
      "It does not include installation labour, scaffolding, making good or waste removal unless your rate already carries them.",
    ],
    answers: [
      "Fabricated work is quoted, not listed. A kitchen, wardrobe, balustrade, set of burglary bars and aluminium window are all made to the opening they fill, so a market price book cannot hold a rate that stays true. The tool counts the quantities a fabricator prices against, and you enter the rate from your own quote. A line with no rate stays a quantity rather than becoming a guess.",
      "Cabinets are counted at the 600 mm module: the base run divided by 600 mm and rounded up, so a 3.6 m run is six cabinets and a 3.7 m run is seven. Wall units are counted as entered, and the worktop follows the base run unless you give it its own length. Plinth runs the full base run and each exposed end takes a finished panel.",
      "Posts are counted at the 1.8 m maximum spacing with one at the end of the run, so a 3.6 m run takes three. Infill bars are counted at 110 mm centres, the gap limit for a balustrade, and the bar length is that count multiplied by the height you enter. The top rail runs the full length.",
      "Per opening: vertical bars at 100 mm centres, horizontals at 300 mm, with the bar length being the vertical bars at the height plus the horizontals at the width. The protected area is width times height times the number of openings, which is the area a fabricator prices in square metres.",
      "No. Glass thickness, bar diameter, balustrade fixing and door ratings are engineering and product decisions that depend on loads and certification. The tool counts what you describe and leaves those decisions with the fabricator or engineer, which is the only honest place for them.",
    ],
  },
};
