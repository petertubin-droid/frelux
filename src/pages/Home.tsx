import Hero from "@/components/home/Hero";
import FlagshipToolsSection from "@/components/home/FlagshipToolsSection";
import HowItWorks from "@/components/home/HowItWorks";
const WorkedSamples = lazy(() => import("@/components/home/WorkedSamples"));
const PriceIndexStrip = lazy(() => import("@/components/home/PriceIndexStrip"));
const BuildingCostTable = lazy(
  () => import("@/components/home/BuildingCostTable"),
);
const HomeConverter = lazy(() => import("@/components/home/HomeConverter"));
const MapWeatherBand = lazy(() => import("@/components/home/MapWeatherBand"));
const BuildStageDirectory = lazy(
  () => import("@/components/home/BuildStageDirectory"),
);
const EcosystemSection = lazy(
  () => import("@/components/home/EcosystemSection"),
);
const FeaturesSection = lazy(() => import("@/components/home/FeaturesSection"));
const TestimonialsSection = lazy(
  () => import("@/components/home/TestimonialsSection"),
);
const InteractiveEstimatePreview = lazy(
  () => import("@/components/home/InteractiveEstimatePreview"),
);
const FinalCTA = lazy(() => import("@/components/home/FinalCTA"));
import AdSlot from "@/components/ui/AdSlot";
import CrossPromoSlot from "@/components/houseAds/CrossPromoSlot";
import { RecentlyUsed } from "@/components/ui/RecentlyUsed";
import GoogleDataUse from "@/components/home/GoogleDataUse";
import ProConnectHomeSection from "@/components/pro-connect/ProConnectHomeSection";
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
  "FRELUXTOOLS: 100+ Free Construction Calculators & BOQ Engine";
export const HOME_SEO_DESCRIPTION =
  "Calculate exact building materials, structural concrete, steel props, MEP and finishing costs in 30+ countries. AI photo counting, BOQs, site ledger.";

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
    (async () => {
      try {
        const data = await getPublicTemplates({ featuredOnly: true });
        setFeaturedSlugs(
          data.slice(0, 8).map((t) => ({
            name: t.name,
            slug: t.slug ?? "",
            type: t.calculator_type,
          })),
        );
      } catch {
        // silently fail, structured data is enhancement, not critical
      }
    })();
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
        name: seoSettings.name ?? "FRELUX",
        url: SITE_URL,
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
      "construction cost estimator, BOQ generator, build to roof estimator, AI photo estimator, material price index, quote checker, building materials calculator, formwork calculator, paint calculator, tile calculator, construction estimating, paint cost estimator, build to roof estimator, saved calculation templates, construction site map, 3D map, construction weather forecast, Pro Connect",
    structuredDataArray: structuredData,
  });

  return (
    <>
      {/* What FRELUX is: clear headline + primary CTA */}
      <Hero />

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
      </Suspense>

      {/* The directory, in the order a building is built: ground to handover. */}
      <Suspense fallback={<SectionSkeleton minHeight={700} />}>
        <BuildStageDirectory />
      </Suspense>

      {/* After the estimate: put it out for bids, or hire for it. */}
      <Suspense fallback={<SectionSkeleton minHeight={320} />}>
        <EcosystemSection />
      </Suspense>

      {/* Who it connects: trade categories in the Pro Connect directory */}
      <ProConnectHomeSection />

      {/* Then the two things a reader reaches for next: a converter for the
          units their drawings use, and the map that sets their market. */}
      <Suspense fallback={<SectionSkeleton minHeight={320} />}>
        <HomeConverter />
      </Suspense>

      <Suspense fallback={<SectionSkeleton minHeight={420} />}>
        <MapWeatherBand />
      </Suspense>

      {/* The worked examples below carry the weight the globe and the
          community band used to: a visitor sees what the site produces before
          they see what it says about itself. Both bands are still mounted on
          their own pages; they are not part of the homepage story. */}
      {/* The prices a visitor came to check, in their own market, with the
          date each one was verified. */}
      <Suspense fallback={<SectionSkeleton minHeight={260} />}>
        <PriceIndexStrip />
      </Suspense>

      {/* Recently used tools, personalized quick access. Owns its own
          container so a first-time visitor gets no empty band here. */}
      <RecentlyUsed />

      {/* Ad slot, placement "home_top" */}
      <AdSlot
        slotKey="home_top"
        className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8"
      />

      {/* How FRELUX Works, 4-step process */}
      <HowItWorks />

      {/* What each house class costs in this market: the table a visitor
          compares before they pick a tool, and the sample below it is the
          breakdown of one of these rows. */}
      <Suspense fallback={<SectionSkeleton minHeight={420} />}>
        <BuildingCostTable />
      </Suspense>

      {/* Sample 4, the paint calculator, last: it is the tool most visitors
          arrive for, so it closes the run of examples rather than opening it. */}
      <Suspense fallback={<SectionSkeleton minHeight={600} />}>
        <InteractiveEstimatePreview />
      </Suspense>

      {/* Native banner slot, placement "home_native" */}
      <AdSlot
        slotKey="home_native"
        className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8"
      />

      {/* Why trust FRELUX: trust signals */}
      <Suspense fallback={<SectionSkeleton minHeight={420} />}>
        <FeaturesSection />
      </Suspense>

      {/* Real user testimonials: renders nothing until admin adds
          genuine quotes to site_testimonials */}
      <Suspense fallback={null}>
        <TestimonialsSection />
      </Suspense>

      {/* What the Google sign-in asks for and why. Sits before the closing CTA
          because that is where a visitor decides whether to create an account. */}
      <GoogleDataUse />

      {/* Cross-site house promo */}
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <CrossPromoSlot slotIndex={0} source="home_1" />
      </div>

      {/* AdSense-dedicated homepage slot: locked to google_adsense only
          (owner directive 2026-10-10). Label "Google". */}
      <AdSlot
        slotKey="adsense_home"
        providerSlug="google_adsense"
        className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8"
      />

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
