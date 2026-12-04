import type { NoticePreset } from "@/config/site-notices";

/**
 * Notice presets: the copy an administrator can drop in with one click.
 *
 * Kept apart from the kind definitions because only the admin panel needs the
 * sentences. The public bundle reads the kind and the message from the database,
 * so shipping several thousand characters of preset copy to every visitor would
 * be weight for nothing.
 */

/** Greetings the owner sends on purpose. Dates are not implied: an
 *  administrator publishes the greeting and sets how long it runs. */
export const HOLIDAY_PRESETS: NoticePreset[] = [
  {
    id: "christmas",
    label: "Christmas",
    title: "Merry Christmas",
    message:
      "🎄 Merry Christmas from all of us at FRELUX. Thank you for building with us this year, and for every estimate you trusted us with. Wishing you a warm Christmas with the people you love, and a strong new year on site. 🎄",
  },
  {
    id: "new-year",
    label: "New Year",
    title: "Happy New Year",
    message:
      "Happy New Year from FRELUX. Thank you for a year of builds, quotes and late-night takeoffs. Here is to a steady year of work, fair prices and on-time deliveries. 🎉",
  },
  {
    id: "eid-fitr",
    label: "Eid al-Fitr",
    title: "Eid Mubarak",
    message:
      "Eid Mubarak from everyone at FRELUX. May the holiday bring peace to your home and ease to your work. 🌙",
  },
  {
    id: "eid-adha",
    label: "Eid al-Adha",
    title: "Eid Mubarak",
    message:
      "Eid Mubarak from everyone at FRELUX. Wishing you and your family a blessed Eid al-Adha. 🌙",
  },
  {
    id: "easter",
    label: "Easter",
    title: "Happy Easter",
    message:
      "Happy Easter from FRELUX. Wishing you a restful break with your family, and safe work when the sites open again. 🐣",
  },
  {
    id: "independence",
    label: "Independence Day",
    title: "Happy Independence Day",
    message:
      "Happy Independence Day from FRELUX. Proud to build with contractors across the country, one estimate at a time. 🇳🇬",
  },
  {
    id: "diwali",
    label: "Diwali",
    title: "Happy Diwali",
    message:
      "Happy Diwali from FRELUX. Wishing you light, prosperity and a good year of work ahead. 🪔",
  },
];

/** Product updates: the green voice. */
export const UPDATE_PRESETS: NoticePreset[] = [
  {
    id: "new-tools",
    label: "New calculators",
    message:
      "New on FRELUX: a faster takeoff for the tools you use most. Open the menu to see what has been added, and tell us what to build next.",
  },
  {
    id: "prices-refreshed",
    label: "Prices refreshed",
    message:
      "Material prices across the calculators have been refreshed from verified supplier sources. Your saved estimates recalculate on the new index.",
  },
  {
    id: "fixed",
    label: "Fix shipped",
    message:
      "Fixed and live: a reporting issue that affected a few estimates has been corrected. Nothing you saved was lost.",
  },
];

/** Automatic price announcements, when a scan finds nothing worth naming. */
export function buildPriceNotice(input: {
  pricesUpdated: number;
  markets: number;
  when?: Date;
}): string {
  const prices = Math.max(0, Math.round(input.pricesUpdated));
  const markets = Math.max(0, Math.round(input.markets));
  const when = input.when ?? new Date();
  const day = when.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const materialWord = prices === 1 ? "price" : "prices";
  const marketWord = markets === 1 ? "market" : "markets";
  if (markets > 0) {
    return `Material price update (${day}): ${prices} ${materialWord} refreshed across ${markets} ${marketWord}. Estimates recalculate on the new index.`;
  }
  return `Material price update (${day}): ${prices} ${materialWord} refreshed. Estimates recalculate on the new index.`;
}
