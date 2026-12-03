/**
 * Long form copy for the FAQ article pages.
 *
 * The registry entries carry a short article: enough to answer the page's
 * question, not enough to rank for it or to settle an argument on site. This
 * file carries the full treatment for a page: two paragraph introduction, the
 * calculation broken down, a worked example, the commercial case, the limits,
 * and expanded answers written to be read rather than skimmed.
 *
 * The page merges this over the registry entry, so a tool appears here as its
 * long copy is written and keeps working on the short copy until then. Prices,
 * coverage rates and codes stay out of the prose: every figure a reader needs
 * comes from the market they select, which keeps the same page true in Lagos,
 * Nairobi, Manchester and Houston.
 */

import type { FaqArticle } from "@/config/faq-articles";
import { FINISHES_LONGFORM } from "@/config/faq-longform/finishes";
import { COMMERCIAL_LONGFORM } from "@/config/faq-longform/commercial";
import { COMMERCIAL2_LONGFORM } from "@/config/faq-longform/commercial2";
import { COMMERCIAL3_LONGFORM } from "@/config/faq-longform/commercial3";
import { FINISHES2_LONGFORM } from "@/config/faq-longform/finishes2";
import { FINISHES3_LONGFORM } from "@/config/faq-longform/finishes3";
import { PROJECT_LONGFORM } from "@/config/faq-longform/project";
import { PROJECT2_LONGFORM } from "@/config/faq-longform/project2";
import { QUOTES_LONGFORM } from "@/config/faq-longform/quotes";
import { SERVICES_LONGFORM } from "@/config/faq-longform/services";
import { SERVICES2_LONGFORM } from "@/config/faq-longform/services2";
import { STRUCTURE_BOUNDARY_LONGFORM } from "@/config/faq-longform/structure-boundary";
import { COUNTERS_LONGFORM } from "@/config/faq-longform/counters";
import { LANGUAGE_LONGFORM } from "@/config/faq-longform/language";
import { DOCUMENTS_LONGFORM } from "@/config/faq-longform/documents";
import { SURFACES_LONGFORM } from "@/config/faq-longform/surfaces";
import { STRUCTURE_LONGFORM } from "@/config/faq-longform/structure";
import { STRUCTURE2_LONGFORM } from "@/config/faq-longform/structure2";
import { STRUCTURE3_LONGFORM } from "@/config/faq-longform/structure3";
import { STRUCTURE4_LONGFORM } from "@/config/faq-longform/structure4";
import { DEFS_FOURVIEW_LONGFORM } from "@/config/faq-longform/defs-four-view";
import { TIMBER_FRAME_LONGFORM } from "@/config/faq-longform/timber-frame";
import { JOINERY_METALWORK_LONGFORM } from "@/config/faq-longform/joinery-metalwork";
import { STRUCTURE_ICF_LONGFORM } from "@/config/faq-longform/structure-icf";
import { FINISHES_EIFS_LONGFORM } from "@/config/faq-longform/finishes-eifs";
import { PLAN_ELEVATION_LONGFORM } from "@/config/faq-longform/plan-elevation";
import { SAFETY_LONGFORM } from "@/config/faq-longform/safety";
import { WATER_LONGFORM } from "@/config/faq-longform/water";
import { BLINDS_LONGFORM } from "@/config/faq-longform/blinds";
import { INTERIORS_LONGFORM } from "@/config/faq-longform/interiors";
import { RENOVATION_LONGFORM } from "@/config/faq-longform/renovation";
import { RENOVATION2_LONGFORM } from "@/config/faq-longform/renovation2";
import { PLASTER_LONGFORM } from "@/config/faq-longform/plaster";
import { ENGINEERING_OPERATIONS_LONGFORM } from "@/config/faq-longform/engineering-operations";
import { US_MARKET_LONGFORM } from "@/config/faq-longform/us-market";
import { SPECIALIST_LONGFORM } from "@/config/faq-longform/specialist";
import { BUILD_TO_ROOF_GAPS_LONGFORM } from "@/config/faq-longform/build-to-roof-gaps";

import { TEMPORARY_WORKS_LONGFORM } from "@/config/faq-longform/temporary-works";

export interface LongFormArticle {
  /** Introduction, with a blank line between paragraphs. */
  description: string;
  functions: string[];
  /** One scenario carried through the arithmetic. */
  worked: string;
  advantages: string[];
  limits: string[];
  /** Expanded answers, in the same order as the group's questions. */
  answers: string[];
}

export const LONG_FORM_ARTICLES: Record<string, LongFormArticle> = {
  ...FINISHES_LONGFORM,
  ...COUNTERS_LONGFORM,
  ...LANGUAGE_LONGFORM,
  ...DOCUMENTS_LONGFORM,
  ...SURFACES_LONGFORM,
  ...STRUCTURE_BOUNDARY_LONGFORM,
  ...STRUCTURE_LONGFORM,
  ...STRUCTURE2_LONGFORM,
  ...STRUCTURE3_LONGFORM,
  ...STRUCTURE4_LONGFORM,
  ...DEFS_FOURVIEW_LONGFORM,
  ...TIMBER_FRAME_LONGFORM,
  ...JOINERY_METALWORK_LONGFORM,
  ...STRUCTURE_ICF_LONGFORM,
  ...FINISHES_EIFS_LONGFORM,
  ...PLAN_ELEVATION_LONGFORM,
  ...SERVICES_LONGFORM,
  ...QUOTES_LONGFORM,
  ...SERVICES2_LONGFORM,
  ...PROJECT_LONGFORM,
  ...PROJECT2_LONGFORM,
  ...FINISHES2_LONGFORM,
  ...FINISHES3_LONGFORM,
  ...COMMERCIAL_LONGFORM,
  ...COMMERCIAL2_LONGFORM,
  ...COMMERCIAL3_LONGFORM,
  ...SAFETY_LONGFORM,
  ...WATER_LONGFORM,
  ...BLINDS_LONGFORM,
  ...INTERIORS_LONGFORM,
  ...RENOVATION_LONGFORM,
  ...RENOVATION2_LONGFORM,
  ...PLASTER_LONGFORM,
  ...ENGINEERING_OPERATIONS_LONGFORM,
  ...US_MARKET_LONGFORM,
  ...SPECIALIST_LONGFORM,
  ...BUILD_TO_ROOF_GAPS_LONGFORM,

  ...TEMPORARY_WORKS_LONGFORM,
};

export function longFormFor(slug: string): LongFormArticle | null {
  return LONG_FORM_ARTICLES[slug] ?? null;
}

/** The article as the page should render it: long copy where it exists. */
export function mergedArticle(slug: string, short: FaqArticle): FaqArticle {
  const long = longFormFor(slug);
  if (!long) return short;
  return {
    ...short,
    description: long.description,
    functions: long.functions,
    advantages: long.advantages,
    limits: long.limits,
  };
}

/** Answers to display and to mark up, kept identical so schema matches text. */
export function mergedQuestions(
  slug: string,
  questions: { q: string; a: string }[],
): { q: string; a: string }[] {
  const long = longFormFor(slug);
  if (!long) return questions;
  return questions.map((question, index) => ({
    q: question.q,
    a: long.answers[index] ?? question.a,
  }));
}

/** Words a reader sees on the page, used to hold the length floor. */
export function faqArticleWordCount(
  slug: string,
  short: FaqArticle,
  questions: { q: string; a: string }[],
): number {
  const long = longFormFor(slug);
  const article = mergedArticle(slug, short);
  const asked = mergedQuestions(slug, questions);
  const parts = [
    article.summary,
    article.description,
    ...article.functions,
    ...article.advantages,
    ...article.limits,
    ...(long ? [long.worked] : []),
    ...asked.flatMap((item) => [item.q, item.a]),
  ];
  return parts.join(" ").split(/\s+/).filter(Boolean).length;
}
