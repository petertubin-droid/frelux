/**
 * Pure transformer that re-sequences any StandardBoqDocument into NIQS
 * BESMM4 Quantity Surveying order (Element codes A to V) without altering
 * quantities, rates, line totals, commercial totals, or currency.
 */

import {
  STANDARD_SECTION_TEMPLATES,
  mapItemToStandardDivision,
  type BoqItem,
  type BoqSection,
  type StandardBoqDocument,
} from "@/lib/finance/boq-standard";

export const BESMM4_STORAGE_KEY = "frelux.boq.besmm4-format";

export const BESMM4_SECTION_ORDER: readonly string[] =
  STANDARD_SECTION_TEMPLATES.BESMM4.map((section) => section.code);

export const BESMM4_QS_NOTE =
  "Formatted to NIQS BESMM4 work-section sequence (Element codes A to V). Verify final descriptions and site-measured quantities with a Registered Quantity Surveyor (RQS).";

export function readBesmm4Preference(): boolean {
  try {
    if (typeof window === "undefined" || !window.localStorage) return false;
    return window.localStorage.getItem(BESMM4_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

export function writeBesmm4Preference(enabled: boolean): void {
  try {
    if (typeof window === "undefined" || !window.localStorage) return;
    window.localStorage.setItem(BESMM4_STORAGE_KEY, enabled ? "1" : "0");
  } catch {
    // Ignore storage denial in restricted browser contexts.
  }
}

function sectionRank(code: string): number {
  const index = BESMM4_SECTION_ORDER.indexOf(code);
  return index === -1 ? BESMM4_SECTION_ORDER.length : index;
}

/**
 * Re-groups items into canonical BESMM4 work sections and assigns sequential
 * element item numbers (e.g. F.101, J.101). Strictly non-mutating and lossless.
 */
export function formatAsBesmm4Qs(
  doc: StandardBoqDocument,
): StandardBoqDocument {
  const buckets = new Map<
    string,
    { code: string; title: string; items: BoqItem[] }
  >();

  for (const section of doc.sections) {
    for (const sub of section.subSections) {
      for (const item of sub.items) {
        const hint = [item.description, sub.title, section.title]
          .filter(Boolean)
          .join(" ");
        const div = mapItemToStandardDivision(hint, "BESMM4");
        let bucket = buckets.get(div.code);
        if (!bucket) {
          bucket = { code: div.code, title: div.title, items: [] };
          buckets.set(div.code, bucket);
        }
        const seq = 101 + bucket.items.length;
        const itemNumber = `${div.code}.${seq}`;
        bucket.items.push({
          ...item,
          itemNumber,
          standardCode: `BESMM4-${itemNumber}`,
        });
      }
    }
  }

  const orderedSections: BoqSection[] = Array.from(buckets.values())
    .sort((a, b) => {
      const byRank = sectionRank(a.code) - sectionRank(b.code);
      return byRank !== 0 ? byRank : a.code.localeCompare(b.code);
    })
    .map((bucket) => {
      const total = bucket.items.reduce(
        (sum, item) => sum + item.totalCost,
        0,
      );
      return {
        id: `besmm4-${bucket.code}`,
        code: bucket.code,
        title: bucket.title,
        sectionTotal: total,
        subSections: [
          {
            id: `besmm4-${bucket.code}-01`,
            code: "01",
            title: bucket.title,
            items: bucket.items,
            subTotal: total,
          },
        ],
      };
    });

  return {
    ...doc,
    metadata: {
      ...doc.metadata,
      standard: "BESMM4",
    },
    sections: orderedSections,
  };
}
