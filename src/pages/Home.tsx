import Hero from "@/components/home/Hero";
import CommunityProof from "@/components/home/CommunityProof";
import ChooseProject from "@/components/home/ChooseProject";
import HowItWorks from "@/components/home/HowItWorks";
const SampleBoq = lazy(() => import("@/components/home/SampleBoq"));
const ToolsSection = lazy(() => import("@/components/home/ToolsSection"));
const FeaturesSection = lazy(() => import("@/components/home/FeaturesSection"));
const TestimonialsSection = lazy(
  () => import("@/components/home/TestimonialsSection"),
);
const InteractiveEstimatePreview = lazy(
  () => import("@/components/home/InteractiveEstimatePreview"),
);
const AiToolsSection = lazy(() => import("@/components/home/AiToolsSection"));
const FinalCTA = lazy(() => import("@/components/home/FinalCTA"));
import AdSlot from "@/components/ui/AdSlot";
import CrossPromoSlot from "@/components/houseAds/CrossPromoSlot";
import { RecentlyUsed } from "@/components/ui/RecentlyUsed";
import MapWeatherBand from "@/components/home/MapWeatherBand";
import GoogleDataUse from "@/components/home/GoogleDataUse";
import ProConnectHomeSection from "@/components/pro-connect/ProConnectHomeSection";
import { useState, useEffect, useMemo, lazy, Suspense } from "react";
import { useSeo } from "@/lib/seo";
import { useSeoOfferCurrency } from "@/lib/international/market-context";
import { FaqSection } from "@/components/seo/SeoSections";
import { faqSchema } from "@/lib/structured-data";

const HOME_FAQS = [
  {
    question: "Is FRELUX free to use?",
    answer:
      "Yes. Every calculator, estimator, and guide is free, with no trial or paywall. The platform is supported by advertising in clearly labeled slots, and no calculation or estimate is ever influenced by an advertiser.",
  },
  {
    question: "How accurate are the estimates?",
    answer:
      "Calculators use industry-standard formulas for surface area, coverage rates, waste allowance, and labour, and every estimate shows its full breakdown so you can verify each number. Estimates are guidance, not a guarantee, so confirm final quantities and prices with your supplier or contractor before you commit money.",
  },
  {
    question: "Do I need an account?",
    answer:
      "No. All public tools run directly in your browser without sign-up. Creating a free account only adds extras like saved projects, templates, and client estimates.",
  },
  {
    question: "Which countries and markets does FRELUX support?",
    answer:
      "FRELUX tools are available to users in multiple markets, but support varies by calculator and location. Construction methods, measurement units, languages, and verified local price data are not uniform across every market. Where a verified local price book is available, it can be loaded; otherwise, you can enter local rates and review the estimate assumptions before use.",
  },
  {
    question: "Can contractors use the estimates with clients?",
    answer:
      "Yes. Estimates and bills of quantities can be exported, printed, or shared with a client through a link, so you can present a transparent, itemized number instead of a single figure.",
  },
  {
    question: "Who writes the guides in the Learn Hub?",
    answer:
      "Guides are written and reviewed by the FRELUX Team, with practical construction detail and honest numbers, and no sponsored content. When prices or products change, guides are reviewed again. You can report an error from any article.",
  },
  {
    question: "What is a FRELUX Verified Quote?",
    answer:
      "When enabled before exporting, FRELUX stamps a unique Verification ID and QR code onto your BOQ PDF and anchors its cryptographic SHA-256 fingerprint to the Bitcoin blockchain via OpenTimestamps. Any client, lender, or stakeholder can scan the QR code to confirm the quote hasn't been altered after issue.",
  },
  {
    question:
      "Are my private project details or client names published on the blockchain?",
    answer:
      "No. Only an anonymous cryptographic hash (digital fingerprint) of the document is anchored to the Bitcoin blockchain. Your project details, pricing, and client information remain private and are only viewable via your unique Verification ID.",
  },
  {
    question: 'Why does my verified quote say "Awaiting Bitcoin Confirmation"?',
    answer:
      "Your quote is immediately verifiable via its FRELUX Verification ID the moment you export it. OpenTimestamps batches proofs into Bitcoin blocks asynchronously, which typically takes a few hours to reach full on-chain confirmation.",
  },
  {
    question: "How does FRELUX PAY work for global subscriptions?",
    answer:
      "FRELUX PAY lets builders, contractors, and firms anywhere in the world pay for Pro plans and digital tools directly in Bitcoin and 200+ cryptocurrencies via NOWPayments—eliminating cross-border card declines, currency conversion hurdles, and third-party payment delays.",
  },
  {
    question:
      "How long does it take for my Pro features to activate after paying with Bitcoin?",
    answer:
      "Once your Bitcoin transaction receives the required network confirmation, your FRELUX Pro account activates automatically and your receipt appears in your dashboard transaction history.",
  },
];
import { getPublicTemplates } from "@/lib/templates";
import { Link } from "react-router-dom";
import { ShoppingBag, Plus } from "lucide-react";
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
 * What FRELUX is (Hero) → try it immediately (project chooser, live
 * estimate preview) → how it works → everything inside (tools grid) →
 * who it connects (Pro Connect, Marketplace) → why to trust it
 * (features/trust signals) → act (final CTA).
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
  "Construction Materials Calculator and BOQ Estimator | FRELUX";
export const HOME_SEO_DESCRIPTION =
  "Calculate construction materials and export QR verified BOQs. Get cost estimates from regional prices and pay in local currency or Bitcoin. Try one free.";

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
      "paint calculator, construction cost estimator, screeding calculator, POP ceiling calculator, tile calculator, building materials calculator, construction estimating, paint cost estimator, build to roof estimator, saved calculation templates, construction site map, 3D map, construction weather forecast, Pro Connect",
    structuredDataArray: structuredData,
  });

  return (
    <>
      {/* What FRELUX is: clear headline + primary CTA */}
      <Hero />

      {/* Real community size. Renders nothing until 100 verified accounts. */}
      <CommunityProof />

      {/* Live, edge to edge: the globe and the measurement converter, both
          working here rather than described. Two things visitors asked for and
          then could not find, so they now sit one scroll below the hero. */}
      <MapWeatherBand />

      {/* Try it: 6 calculator cards immediately below hero */}
      <section
        id="calculators"
        aria-label={t("Calculators")}
        className="bg-card dark:bg-background"
      >
        <ChooseProject />
      </section>

      {/* Recently used tools, personalized quick access. Owns its own
          container so a first-time visitor gets no empty band here. */}
      <RecentlyUsed />

      {/* Proof, not promises: live demo with the real calc engine */}
      <Suspense fallback={<SectionSkeleton minHeight={600} />}>
        <InteractiveEstimatePreview />
      </Suspense>

      {/* AI powered tools: photo counting, natural-language estimating */}
      <Suspense fallback={<SectionSkeleton minHeight={400} />}>
        <AiToolsSection />
      </Suspense>

      {/* Ad slot, placement "home_top" */}
      <AdSlot
        slotKey="home_top"
        className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8"
      />

      {/* How FRELUX Works, 4-step process */}
      <HowItWorks />

      {/* The document itself: a worked example with the same numbers as the
          downloadable PDF, so a buyer sees the output before entering anything. */}
      <Suspense fallback={<SectionSkeleton minHeight={520} />}>
        <SampleBoq />
      </Suspense>

      {/* Native banner slot, placement "home_native" */}
      <AdSlot
        slotKey="home_native"
        className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8"
      />

      {/* Everything inside: all calculators organized by trade */}
      <Suspense fallback={<SectionSkeleton minHeight={700} />}>
        <ToolsSection />
      </Suspense>

      {/* Who it connects: hire a verified professional */}
      <ProConnectHomeSection />

      {/* Marketplace CTA, post a job and get bids */}
      <section
        aria-label={t("FRELUX Marketplace")}
        className="bg-muted/50 py-16 dark:bg-card sm:py-20"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-brand-purple dark:text-brand-purple-lighter">
              <ShoppingBag aria-hidden="true" className="h-3.5 w-3.5" />
              {t("FRELUX Marketplace · Global Trade Directory")}
            </div>
            <h2 className="text-2xl font-bold text-foreground dark:text-primary-foreground sm:text-3xl">
              {t("Post a Job & Get Bids from Verified Pros")}
            </h2>
            <p className="mt-3 text-sm text-muted-foreground dark:text-muted-foreground sm:text-base">
              {t(
                "Run a calculation, post it as a job, and receive competitive bids from verified contractors and material suppliers across supported markets.",
              )}
            </p>
            <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link
                to="/marketplace/"
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 sm:w-auto"
              >
                <ShoppingBag aria-hidden="true" className="h-4 w-4" /> Browse
                Jobs
              </Link>
              <Link
                to="/marketplace/post/"
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-border px-6 py-3 text-sm font-semibold text-card-foreground transition-colors hover:border-brand-purple hover:text-brand-purple dark:border-white/10 dark:text-muted-foreground/60 dark:hover:border-brand-purple-lighter dark:hover:text-brand-purple-lighter sm:w-auto"
              >
                <Plus aria-hidden="true" className="h-4 w-4" />{" "}
                {t("Post a Job")}
              </Link>
            </div>
          </div>
        </div>
      </section>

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

      {/* FAQ with structured data */}
      <FaqSection faqs={HOME_FAQS} />

      {/* Final CTA, strong closing */}
      <Suspense fallback={<SectionSkeleton minHeight={320} />}>
        <FinalCTA />
      </Suspense>
    </>
  );
}
