import type { LongFormArticle } from "@/config/faq-longform";

/**
 * Long form copy for the quote check and the photo estimator.
 *
 * The two are opposite ends of the same discipline. One judges a price that
 * someone else produced, the other produces measurements for the engines to
 * price. Both refuse to invent: the quote check will not make up a market rate
 * for an item it does not hold, and the photo estimator will not decide a
 * dimension from a photograph and keep quiet about it.
 */
export const DOCUMENTS_LONGFORM: Record<string, LongFormArticle> = {
  "quote-check": {
    description:
      "A quote is a list of rates, and the contractor who produced it knows more about every line than the person reading it. That imbalance is what makes quoting feel opaque: the total is one number, the scope is prose, and the only defence is a sense of whether the price is roughly right. A market comparison replaces the sense with a band and a name for each line.\n\nThe check works line by line. Each quoted rate is compared with the price book rate for the same item, and a band of 10 percent either side of that rate counts as fair. Outside the band the line is named as over or under, with the rate difference and the money difference printed beside it. Lines whose unit does not match the reference are not compared at all, and lines with no reference price are listed as unjudged, which is the honest position when the market rate for an item is not known.",
    functions: [
      "Compares the quoted rate on each line with the price book rate for the same item in your market.",
      "Applies a fair band of 10 percent either side of the reference rate, and reports the band it used.",
      "Names lines above the band as over and lines below it as under, with both differences printed.",
      "Calculates the reference amount as quantity multiplied by the rounded reference rate, so the money gap follows the rate gap.",
      "Matches only spellings of the same unit, such as bags and bag or m2 and sqm, and reports a different unit as a mismatch without a comparison.",
      "Reads a quote uploaded as a PDF, a photo, a spreadsheet or a WhatsApp message in your own browser, and checks its own sums, double charges, lump sums, contingency and upfront payment terms.",
      "Compares each stage of the quote with the same stage of your Frelux estimate, and gives a question to ask the contractor for every finding.",
      "Lists lines with no reference price separately, since a market rate for an unknown item cannot be produced.",
    ],
    worked:
      "Cement is held at 8,500 per bag. One quote carries 40 bags at 9,000, another carries 40 bags at 10,200. The first rate difference is 500, which is 5.88 percent of 8,500, so the line sits inside the band and is reported as fair. The second rate difference is 1,700, which is 20 percent of 8,500, so the line is named as over. The money side follows: 40 bags at 9,000 is 360,000 against a reference of 40 at 8,500, which is 340,000, a gap of 20,000. The second quote is 40 at 10,200, which is 408,000, a gap of 68,000. A third supplier quotes sharp sand per tonne while the price book holds it per cubic metre, so that line comes back as a unit mismatch with no verdict. A fourth line covers an item the price book does not hold, and it is counted as unjudged instead of passed.",
    advantages: [
      "The band is a stated number, so a verdict can be argued with instead of accepted.",
      "Rate and money differences are both printed, which separates a high rate from a large quantity.",
      "Unjudged and mismatched lines are counted apart from fair ones, so silence cannot be read as approval.",
      "The comparison runs on your market's price book, which keeps the verdict local to the prices you can actually pay.",
    ],
    limits: [
      "A fair line is a verdict on the rate alone. Specification, quantity, wastage, preliminaries, labour and terms are not judged.",
      "An out of date price book produces a confident wrong verdict, so the reference has to be maintained.",
      "One unit is never converted into another, so a line quoted per tonne against a price book held per cubic metre comes back as a mismatch until the units agree.",
      "A quote read from a photo or a scan can misread a figure, so the lines read have to be checked before the verdict is relied on.",
      "The check does not know what a fair profit is, and a quote inside the band can still be uncompetitive on scope.",
    ],
    answers: [
      "A rate is compared with the price book rate for the same item, and a band of 10 percent either side is treated as fair. Outside that band the line is named as over or under, and both the rate difference and the money difference are printed, so the size of the gap is visible and not only its existence.",
      "Because the price book holds no rate for that item. The line is reported as having no reference and counted apart from the judged lines. Inventing a market rate for an item the tool does not know would make every verdict suspect, so the honest answer is that this line needs a supplier conversation.",
      "The line is reported as a unit mismatch and no comparison is made. Only spellings of the same unit are matched, such as bags and bag, pcs and pieces, or m2 and sqm; one unit is never converted into another. A guessed conversion is how a comparison tool reports a saving that does not exist, and a refused comparison is easier to correct than a wrong verdict is to notice.",
      "Both. The rate is the figure compared against the band, because a total can hide a short quantity, and the line amount is then calculated as quantity multiplied by the rounded reference rate so the money difference sits beside the rate difference.",
      "Yes. Upload a PDF, typed or scanned, a photo of a handwritten or printed quote, an Excel or CSV file, or paste a WhatsApp message. It is read in your own browser and is not sent anywhere. A scan or a photo can misread a figure, so the lines read are shown for you to check and correct before the verdict.",
      "Bring your estimate from the Build-to-Roof estimator or Plan Studio and each stage of the quote is set beside the same stage of the estimate. More than 15 percent above is marked high and more than 30 percent very high. More than 25 percent below is marked low, which can mean a cheaper specification or work left out, and is worth asking about before it is welcomed.",
      "No. The check judges the rate against the market and nothing else. The specification, the quantity measured, the wastage allowed, the preliminaries, the labour rate and the payment terms all sit outside it, and a quote can pass every line and still be a poor piece of business.",
    ],
  },
  "track-my-build": {
    description:
      "Houses are rarely abandoned because the plan was wrong. They stall because money ran ahead of the work, or ran out before the roof, and the owner found out too late to act. A budget written at the start does not warn anyone of that; a record of payments set against the work actually done does.\n\nTrack My Build keeps that record. The budget for each stage comes from your Frelux estimate, from a quote you checked and agreed in Quote Check, or from figures you type in, with a contingency held back. Every payment is recorded against its stage with a receipt. You set how far each stage's work has got, and the tracker compares what has been paid with what the finished share of the work should have cost, forecasts the final cost, and works out the money still to find and how long your funds will last.",
    functions: [
      "Starts the budget from your Frelux estimate, a checked and agreed quote, or figures you type in, with a contingency for spending outside the stages.",
      "Records each payment with its date, stage, type, who was paid, how it was paid and a receipt photo or PDF.",
      "Flags a stage as paid ahead of the work when more than a tenth of its budget has been paid beyond what the work done should have cost.",
      "Forecasts each stage's final cost from its spending and progress, and the build's final cost from the stages and the contingency.",
      "Works out the money still to find against the funds you recorded, and how many months they last at the pace of the last 90 days.",
      "Shows the share of spending with no receipt, and downloads every payment as a spreadsheet.",
    ],
    worked:
      "The walls are budgeted at 4,000,000. The mason has been paid 2,400,000 and the walls are 40 percent built. Forty percent of the budget is 1,600,000, so 800,000 has been paid beyond the work done, which is 20 percent of the stage's budget, above the tenth that is allowed, and the stage is flagged as paid ahead of the work. At 40 percent done the stage's pace is a fair guide: 2,400,000 divided by 0.4 is 6,000,000, so the walls are heading 2,000,000 over budget. With the rest of the build on budget at 12,000,000 and a contingency of 1,000,000, the expected final cost is 19,000,000. The owner has set aside 15,000,000, so 4,000,000 is still to find. Holding the next payment until the walls catch up is the time to act, not after the money is gone.",
    advantages: [
      "Payments are judged against the work done, not only the budget, so an overpaid contractor shows up while the stage is still going.",
      "Every warning states the figures it came from, so it can be checked and discussed with the contractor.",
      "The money still to find and the months your funds last are shown early, while there is time to raise money or slow the work.",
      "Signed in, builds and receipts are private to your account; signed out, they stay in your browser on your device.",
    ],
    limits: [
      "The progress of each stage is what you set, so the paid-ahead check is only as good as your record of the work on site.",
      "The forecast follows the pace so far and cannot know about price rises, delays or changes still to come.",
      "It keeps records. It does not hold money, pay contractors or certify their work.",
      "Amounts stay in the build's own currency; money sent from abroad is recorded at what it became locally.",
    ],
    answers: [
      "You set how far each stage's work has got. The finished share of a stage should have cost its budget times that share. When more than a tenth of the stage's budget has been paid beyond it, the stage is flagged as paid ahead of the work, so you can hold the next payment until the work catches up.",
      "A finished stage costs what was paid for it. From a quarter done, the stage's spending divided by the share done shows where it is heading. Before that, the rest of the stage is assumed to cost its budget. The stages are added up with the contingency, or with the spending that has no stage if that is larger.",
      "Yes, once you record the money you have set aside. The money still to find is the expected final cost minus your funds, and the months your money lasts is what is left divided by your average monthly spending over the last 90 days. Both appear as warnings when they become a risk.",
      "The budget comes from your Frelux estimate, from a quote you checked and agreed in Quote Check, or from figures you type in. Signed in, your builds and receipts are saved to your account and only you can open them. Signed out, they stay in your browser on this device, and you can move them into your account when you sign in.",
      "Yes. Attach a photo or a PDF to each payment as you record it. Signed in, the receipt is kept privately in your account; signed out, a smaller copy is kept in this browser. The tracker shows what share of the money spent has no receipt, which is worth closing before a dispute, and every payment can be downloaded as a spreadsheet.",
    ],
  },
  "photo-estimator": {
    description:
      "A photograph is the fastest way to get a building into a calculator and the worst way to decide it. It carries real information, the footprint, the number of bays, the roof form, and it carries none of the information that decides a quantity: the height behind a parapet, the wall hidden by a neighbouring building, the thickness of the thing you are looking at edge on. A tool that turns a photograph straight into a price hides which of those it guessed.\n\nThis surface draws the line in a visible place. The photograph is read for building details such as overall dimensions, building type and roof type, and those readings are put in front of you beside the values the engine would otherwise assume. You confirm or correct each one, and the FRELUX engines produce the quantities and the cost from the figures in the form. The extraction is one job and the arithmetic is another, and the review step is where the two meet.",
    functions: [
      "Accepts a photograph of the building or the project and reads it for overall dimensions, building type and roof type.",
      "Shows each reading beside the engine default, so an observation is never presented as an assumption.",
      "Takes corrections on any reading before the estimate is generated.",
      "Records the corrections, which is how the extraction improves against real buildings.",
      "Runs the estimation engines on the confirmed figures and returns quantities and cost, with the engine's own stated assumptions.",
      "Saves the estimate to a project, so a later recalculation starts from the measurements instead of the photograph.",
    ],
    worked:
      "A photograph of a single storey building is read as 12.5 metres by 8.5 metres, a storey height of 3.0 metres and a gable roof. On review the owner knows the frontage was obscured and corrects the length to 13.0 metres. The engine then works from 13.0 by 8.5, a perimeter of 43 metres, and a gross wall area of 43 times 3.0, which is 129 square metres. Deduct 12 square metres of openings and 117 square metres remain. At a block face of 0.10125 square metres that is 1,156 blocks, and at a 5 percent breakage allowance it becomes 1,214. Every figure after the correction follows from the corrected dimension, and the correction is recorded against the reading that produced it, so the next photograph of a similar frontage is less likely to misread the same way.",
    advantages: [
      "Extraction and arithmetic are separate, so a poor reading is corrected in the form instead of being buried in a total.",
      "Readings and engine defaults are shown apart, which is the difference between a measurement and an assumption.",
      "Corrections are captured, so the tool improves on the buildings it actually sees.",
      "The estimate is saved with its measurements, which keeps a later recalculation tied to the same basis.",
    ],
    limits: [
      "Perspective, obstruction and the absence of a scale reference limit what any photograph can establish.",
      "A single view cannot reveal depth hidden behind a wall, and a site measurement remains the authority.",
      "The estimate inherits every assumption the engine makes about specification, wastage and market prices.",
      "The tool does not design anything, and it does not verify that the building in the photograph is the building being priced.",
    ],
    answers: [
      "It reads the details the estimate needs, which are the overall dimensions, the building type and the roof type. Each reading is put in front of you to confirm. Anything the photograph does not establish is left for you to enter, because a plausible guess presented as a reading is worse than an empty field.",
      "No. The photograph is read into the calculator form and the engines do the arithmetic from the confirmed figures. Keeping those apart is deliberate: a wrong reading can be corrected in the form and the same engine produces a different and defensible answer, which is not true of a figure an image model invented whole.",
      "It separates readings from defaults. The engine would assume certain values if nothing is entered, and the review step shows those assumptions beside the readings taken from the photograph. You correct what the photograph got wrong, and the estimate is built from the corrected set.",
      "Only as good as the photograph. Perspective, obstruction and the lack of a scale reference all limit the reading, and one view cannot show depth hidden behind a wall. The review step exists because a tape on site is the authority and a photograph is a starting point.",
      "It is sent to the estimation service so the building details can be extracted, and the estimate is built from the figures you confirmed instead of from the image. The saved project keeps the estimate and its measurements, and that is what a recalculation needs later.",
    ],
  },
};
