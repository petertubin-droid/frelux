import Hero from "@/components/home/Hero";
import FlagshipToolsSection from "@/components/home/FlagshipToolsSection";
import HowItWorks from "@/components/home/HowItWorks";
import CommunityProof from "@/components/home/CommunityProof";
const WorkedSamples = lazy(() => import("@/components/home/WorkedSamples"));
const PlanPresetsStrip = lazy(
  () => import("@/components/home/PlanPresetsStrip"),
);
const PlanStudioShowcase = lazy(
  () => import("@/components/home/PlanStudioShowcase"),
);
const PriceIndexStrip = lazy(() => import("@/components/home/PriceIndexStrip"));
const DiscussionsStrip = lazy(
  () => import("@/components/home/DiscussionsStrip"),
);
const BuildingCostTable = lazy(
  () => import("@/components/home/BuildingCostTable"),
);
const HomeConverter = lazy(() => import("@/components/home/HomeConverter"));
const BuildStageDirectory = lazy(
  () => import("@/components/home/BuildStageDirectory"),
);
const EcosystemSection = lazy(
  () => import("@/components/home/EcosystemSection"),
);
const FinalCTA = lazy(() => import("@/components/home/FinalCTA"));
const EmbedPromo = lazy(() => import("@/components/home/EmbedPromo"));
import AdSlot from "@/components/ui/AdSlot";
import GoogleDataUse from "@/components/home/GoogleDataUse";
import { useState, useEffect, useMemo, lazy, Suspense } from "react";
import { useSeo } from "@/lib/seo";
import { useSeoOfferCurrency } from "@/lib/international/market-context";
import { FaqSection } from "@/components/seo/SeoSections";
import { AboutPlatform } from "@/components/home/AboutPlatform";
import { faqSchema } from "@/lib/structured-data";
import { HOME_FAQS } from "@/config/home-faqs";

import { getPublicTemplates } from "@/lib/templates";
import { SITE_URL } from "@/lib/seo";
import { fetchSiteSettings } from "@/lib/queries";
import { useLanguage } from "@/lib/i18n";

// Reserves approximate vertical space for a below-the-fold lazy section
// while its chunk loads, so it doesn't shove later content down when it
// pops in (prevents Cumulative Layout Shift from Suspense fallback={null}).
function SectionSkeleton({ minHeight }: { minHeight: number }) {
  return (
    <div
      style={{ minHeight }}
      className="animate-pulse bg-muted/50 dark:bg-card"
      aria-hidden="true"
    />
  );
}

/**
 * Professional homepage: one story, told in order.
 *
 * What FRELUX is (Hero) → the flagship whole-building, AI and price tools →
 * worked building samples → every tool in build order, ground to handover → what happens after the
 * estimate (bids, Pro Connect) → converter, map and prices → how it works →
 * why to trust it → act (final CTA). The running order of the top
 * bands lives in src/config/home-showcase.ts.
 *
 * Discovery content (templates, colors, commercial readiness, PWA,
 * weather scheduler, achievements) lives on its own pages, where it
 * is deeper and more useful than a homepage strip ever could be.
 */
/**
 * Kept identical to scripts/lib/home-seo.mjs, which the prerender writes into
 * the static HTML. src/lib/__tests__/home-seo-parity.test.ts fails on any drift.
 */
export const HOME_SEO_TITLE =
  "FRELUX: Building Cost in Nigeria & 116+ Free Calculators";
export const HOME_SEO_DESCRIPTION =
  "Estimate building costs in Nigeria & 30+ countries with 116+ free construction calculators, live Naira prices, Plan Studio, BOQs & a build budget tracker.";

export default function Home() {
  const { t } = useLanguage();
  const [featuredSlugs, setFeaturedSlugs] = useState<
    { name: string; slug: string; type: string }[]
  >([]);
  // The schema description and site name are brand copy an admin already
  // maintains in AdminSeo / AdminSettings. Reading them here keeps the
  // structured data from drifting away from the page it describes.
  const [seoSettings, setSeoSettings] = useState<{
    name: string | null;
    description: string | null;
  }>({ name: null, description: null });

  useEffect(() => {
    let active = true;
    fetchSiteSettings()
      .then(({ data }) => {
        if (!active || !data) return;
        const name = (data.site_name ?? "").trim();
        const description = (data.seo_description ?? "").trim();
        setSeoSettings({
          name: name || null,
          description: description || null,
        });
      })
      .catch(() => {
        // Fall back to the approved defaults below.
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const data = await getPublicTemplates({ featuredOnly: true });
        if (!active) return;
        // A template without a slug has no page: listing it would point
        // search engines at "/templates/", which is not a template.
        setFeaturedSlugs(
          data
            .filter((t) => (t.slug ?? "").trim())
            .slice(0, 8)
            .map((t) => ({
              name: t.name,
              slug: (t.slug ?? "").trim(),
              type: t.calculator_type,
            })),
        );
      } catch {
        // silently fail, structured data is enhancement, not critical
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const seoOfferCurrency = useSeoOfferCurrency();
  const structuredData = useMemo(
    () => [
      {
        "@context": "https://schema.org",
        "@type": "SoftwareApplication",
        name: "FRELUXTOOLS",
        url: "https://freluxtools.com",
        applicationCategory: "BusinessApplication",
        operatingSystem: "Web",
        description:
          "Global construction estimation platform offering localized material calculators, tamper-proof QR and Bitcoin blockchain-verified BOQs (FRELUX VERIFY), and borderless Bitcoin billing (FRELUX PAY).",
        featureList: [
          "Multi-market construction material and cost calculators",
          "FRELUX VERIFY: QR-coded and Bitcoin-timestamped tamper-proof BOQs",
          "FRELUX PAY: Borderless multi-cryptocurrency subscription payments via NOWPayments",
          "40+ localized project templates across global markets",
          "Track My Build: site payments tracked against the building budget stage by stage, with warnings when a contractor is paid ahead of the work or the money will not finish the build",
        ],
      },
      {
        "@context": "https://schema.org",
        "@type": "WebApplication",
        name: seoSettings.name ?? "FRELUX",
        applicationCategory: "HomeAndGardenApplication",
        description:
          seoSettings.description ??
          "Calculate materials and estimate costs for construction projects worldwide. Free calculators for every trade, full-building estimating, AI photo estimates, professional BOQs, saved templates, and a worldwide 3D site map.",
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: seoOfferCurrency,
        },
        ...(featuredSlugs.length > 0
          ? {
              itemListElement: featuredSlugs.map((t, i) => ({
                "@type": "ListItem",
                position: i + 1,
                name: t.name,
                url: `${SITE_URL}/templates/${t.slug}`,
              })),
            }
          : {}),
      },
      {
        "@context": "https://schema.org",
        "@type": "WebSite",
        "@id": `${SITE_URL}/#website`,
        name: seoSettings.name ?? "FRELUX",
        url: SITE_URL,
        publisher: { "@id": `${SITE_URL}/#organization` },
        potentialAction: {
          "@type": "SearchAction",
          target: {
            "@type": "EntryPoint",
            urlTemplate: `${SITE_URL}/calculators?q={search_term_string}`,
          },
          "query-input": "required name=search_term_string",
        },
      },
      faqSchema(HOME_FAQS),
    ],
    [featuredSlugs, seoOfferCurrency, seoSettings],
  );

  useSeo({
    title: HOME_SEO_TITLE,
    description: HOME_SEO_DESCRIPTION,
    canonicalPath: "/",
    ogType: "website",
    keywords:
      "construction calculator, construction calculators, concrete calculator, cement calculator, block calculator, brick calculator, rebar calculator, roofing calculator, paint calculator, tile calculator, drywall calculator, house construction cost calculator, building materials calculator, construction cost estimator, bill of quantities, BOQ generator, material takeoff, frelux",
    structuredDataArray: structuredData,
  });

  return (
    <>
      {/* What FRELUX is: clear headline + primary CTA */}
      <Hero />

      {/* Proof band under the hero: verifiable engineering authority until
          100 verified accounts, then the real community size. */}
      <CommunityProof />

      {/* Flagship shelf: the whole-building, AI and price tools lead, so the
          first thing a visitor sees is what sets FRELUX apart from a
          single-trade calculator. */}
      <section
        id="calculators"
        aria-label={t("Flagship tools")}
        className="bg-card dark:bg-background"
      >
        <FlagshipToolsSection />
      </section>

      {/* The building samples, right after the flagship tools: a visitor sees
          what the estimator produces, priced in their own market, before the
          full directory. */}
      <Suspense fallback={<SectionSkeleton minHeight={520} />}>
        <WorkedSamples />

        {/* The plans behind those prices: a visitor can see what the same
            bungalow is laid out as, and open it in the estimator. */}
        <PlanPresetsStrip />

        {/* Or draw one: the studio where a plan is made, fitted to its plot
            and measured as it is drawn. */}
        <PlanStudioShowcase />
      </Suspense>

      {/* The directory, in the order a building is built: ground to handover. */}
      <Suspense fallback={<SectionSkeleton minHeight={700} />}>
        <BuildStageDirectory />
      </Suspense>

      {/* After the estimate: put it out for bids, or hire for it. */}
      <Suspense fallback={<SectionSkeleton minHeight={320} />}>
        <EcosystemSection />
      </Suspense>

      {/* A converter for the units their drawings use. */}
      <Suspense fallback={<SectionSkeleton minHeight={320} />}>
        <HomeConverter />
      </Suspense>

      {/* The prices a visitor came to check, in their own market, with the
          date each one was verified. */}
      <Suspense fallback={<SectionSkeleton minHeight={260} />}>
        <PriceIndexStrip />
      </Suspense>

      {/* What builders in the visitor's country are asking about those
          prices and their sites: answered forum threads only. */}
      <Suspense fallback={null}>
        <DiscussionsStrip />
      </Suspense>

      {/* Ad slot, placement "home_top" */}
      <AdSlot
        slotKey="home_top"
        className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8"
      />

      {/* How FRELUX Works, 4-step process */}
      <HowItWorks />

      {/* What each house class costs in this market: the table a visitor
          compares before they pick a tool. */}
      <Suspense fallback={<SectionSkeleton minHeight={420} />}>
        <BuildingCostTable />
      </Suspense>

      {/* AdSense-dedicated homepage slot: locked to google_adsense only
          (owner directive 2026-10-10). Label "Google". */}
      <AdSlot
        slotKey="adsense_home"
        providerSlug="google_adsense"
        className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8"
      />

      {/* For site owners: a pointer to the embeddable calculator, kept low on
          the page and static so it never stands in for the main calculators. */}
      <Suspense fallback={<SectionSkeleton minHeight={360} />}>
        <EmbedPromo />
      </Suspense>

      {/* What the Google sign-in asks for and why, before the closing CTA,
          where a visitor decides whether to create an account. */}
      <GoogleDataUse />

      {/* Positioning copy sits below the tools, above the FAQ, so the
          long-tail search language does not compete with the hero. */}
      <AboutPlatform />

      {/* FAQ with structured data */}
      <FaqSection faqs={HOME_FAQS} />

      {/* Final CTA, strong closing */}
      <Suspense fallback={<SectionSkeleton minHeight={320} />}>
        <FinalCTA />
      </Suspense>
    </>
  );
}
