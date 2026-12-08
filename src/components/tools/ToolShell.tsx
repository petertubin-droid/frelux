/**
 * The frame every catalogued calculator is served inside.
 *
 * A tool page supplies only its form and its results. The shell takes the rest
 * from the catalogue and the FAQ registry: the page heading, the line under it,
 * the label above it, the title and description used for search, the question
 * set that belongs to this address, the neighbouring calculators, the estimate
 * disclaimer and the breadcrumb trail in both its visible and marked-up form.
 *
 * The point is not brevity. Before this, 73 of the 79 catalogued pages carried
 * their own useSeo and PageHeader, 52 carried their own ToolFaqs call and 49
 * their own RelatedTools list, which let a page drift from its catalogue entry.
 * One shipped the window blind questions on the concrete slab takeoff page. A
 * page that renders this shell cannot be wired to another tool's questions,
 * because it is never asked for them.
 */

import { useMemo, type ReactNode } from "react";
import { useLocation } from "react-router-dom";

import {
  useMarket,
  useSeoOfferCurrency,
} from "@/lib/international/market-context";
import { getMarketToolCopy } from "@/lib/globalization/construction-terminology";
import { SITE_URL } from "@/lib/site-config";

import EstimateDisclaimer from "@/components/calculators/EstimateDisclaimer";
import EstimateAccuracyFeedback from "@/components/calculators/EstimateAccuracyFeedback";
import AboutThisToolSection from "@/components/calculators/AboutThisToolSection";
import { RelatedTools } from "@/components/seo/SeoSections";
import type { RelatedLink } from "@/components/seo/SeoSections";
import PageHeader from "@/components/ui/PageHeader";
import { TOOL_CATEGORIES, findToolByRoute } from "@/config/construction-tools";
import FeatureGate from "@/components/entitlements/FeatureGate";
import { gatedFeatureForTool } from "@/lib/entitlements/feature-gates";
import { relatedToolsFor } from "@/lib/tools/related-tools";
import { stripLocaleFromPathname, useLanguage } from "@/lib/i18n";
import { useBreadcrumbJsonLd, useSeo } from "@/lib/seo";

export interface ToolShellProps {
  /** The page's form and its results. Everything else comes from the catalogue. */
  children: ReactNode;
  /**
   * Catalogue route. A migrated page states its own address, so the shell
   * presents the same tool wherever the page is rendered, including in a test
   * that mounts it without a router entry. The address is checked against the
   * catalogue and against the route App.tsx serves the page at, so stating it
   * cannot drift. Omitting it falls back to the address being served.
   */
  route?: string;
  /** Overrides the catalogue description under the heading. */
  subtitle?: string;
  /** Overrides the catalogue title, for a page whose heading has to differ. */
  title?: string;
  /** Buttons or links that belong beside the heading, such as share or reset. */
  actions?: ReactNode;
  /** A photograph the page shows behind or beside its heading. */
  image?: string;
  /** Show the link to how the page was built, once it has a result to explain. */
  methodologyLink?: boolean;
  /** Address the heading links back to, for a page inside a section. */
  backTo?: string;
  /** Wording of that back link. */
  backLabel?: string;
  /** Extra SEO markup the tool owns, such as HowTo structured data. */
  structuredData?: object;
  /** Further blocks, such as the steps of a documented procedure. */
  structuredDataArray?: object[];
  /** Suppress the question block where the copy is not yet written. */
  showFaq?: boolean;
  /** Suppress the neighbour row where the page ends in its own navigation. */
  showRelated?: boolean;
  /** Replace the derived neighbour list. */
  relatedLinks?: RelatedLink[];
  /** Wording for the disclaimer, where the tool's own assumptions differ. */
  disclaimerText?: string;
  /** Hide the estimate disclaimer, for tools that quote nothing. */
  hideDisclaimer?: boolean;
  /** Disable where a nested result shell already owns conditional feedback. */
  showAccuracyFeedback?: boolean;
  /** Override the category label shown above the heading. */
  eyebrow?: string;
  /**
   * Keep the page out of search results. A few tools are a working surface
   * rather than an answer to a question people search for, and they asked not
   * to be indexed before they moved onto the shell.
   */
  noIndex?: boolean;
}

export default function ToolShell({
  children,
  route,
  title,
  subtitle,
  eyebrow,
  actions,
  image,
  methodologyLink,
  backTo,
  backLabel,
  structuredData,
  structuredDataArray,
  showFaq = true,
  showRelated = true,
  relatedLinks,
  disclaimerText,
  hideDisclaimer = false,
  showAccuracyFeedback = true,
  noIndex = false,
}: ToolShellProps) {
  const { pathname } = useLocation();
  const { t } = useLanguage();
  const offerCurrency = useSeoOfferCurrency();
  const address = route ?? stripLocaleFromPathname(pathname);
  const catalogued = findToolByRoute(address);
  // A few tools change their own noun by market: rebar is reinforcement in one
  // country and a skim coat is screeding in another. That copy already exists
  // for the tools list, so the page heading reads it from the same place rather
  // than a page computing a title of its own.
  const { marketCode } = useMarket();
  const tool = catalogued
    ? getMarketToolCopy(catalogued.slug, marketCode, catalogued)
    : undefined;
  const links = useMemo(
    () => relatedLinks ?? (tool ? relatedToolsFor(tool) : []),
    [relatedLinks, tool],
  );

  // Every catalogued tool is the same kind of thing: a free web calculator that
  // answers a named question. Declaring it once here means a newly catalogued
  // tool carries the markup without anyone remembering to write it, and no page
  // can describe itself as something else. A page that needs a different or
  // additional type still passes its own.
  const toolMarkup = useMemo(
    () =>
      tool
        ? {
            "@context": "https://schema.org",
            "@type": "WebApplication",
            name: `FRELUX ${tool.heading ?? tool.title}`,
            description: tool.seoDescription ?? tool.does,
            url: `${SITE_URL}${tool.to}`,
            applicationCategory: "CalculatorApplication",
            operatingSystem: "Web",
            offers: {
              "@type": "Offer",
              price: "0",
              priceCurrency: offerCurrency,
            },
          }
        : undefined,
    [tool, offerCurrency],
  );

  useSeo(
    tool
      ? {
          title: tool.seoTitle ?? tool.title,
          description: tool.seoDescription ?? tool.does,
          canonicalPath: tool.to,
          structuredData: structuredData ?? toolMarkup,
          structuredDataArray,
          ...(noIndex ? { noIndex: true } : {}),
        }
      : null,
  );

  const categoryLabel = tool
    ? TOOL_CATEGORIES.find((c) => c.id === tool.category)?.label
    : undefined;

  const heading = tool ? t(title ?? tool.heading ?? tool.title) : "";
  const categoryPath = tool ? `/tools/${tool.category}` : "";

  // One crumb trail, and the structured data describes that same trail. Pages
  // used to pass their own heading crumbs and a different JSON-LD trail, so the
  // markup could disagree with the page it described. The last crumb is the
  // page itself: shown as text, and given its own address only in the markup.
  // The category crumb is kept because it is the only route back up to the
  // neighbouring tools from a page this deep in the catalogue.
  const trail = tool
    ? [
        { label: t("Home"), path: "/" },
        { label: t("Construction Tools"), path: "/construction-tools" },
        { label: t(categoryLabel ?? ""), path: categoryPath },
        { label: heading },
      ]
    : [];
  const crumbs = trail.map(({ label, path }) =>
    path ? { label, path } : { label },
  );
  // The hook supplies Home itself, so the marked-up trail continues from there.
  useBreadcrumbJsonLd(
    trail.slice(1).map((c) => ({ name: c.label, path: c.path ?? tool!.to })),
  );

  return (
    <>
      {tool ? (
        <PageHeader
          variant="tool"
          eyebrow={t(eyebrow ?? tool.eyebrow ?? categoryLabel ?? "")}
          title={heading}
          subtitle={t(subtitle ?? tool.lede ?? tool.does)}
          actions={actions}
          image={image}
          methodologyLink={methodologyLink}
          backTo={backTo}
          backLabel={backLabel}
          breadcrumbs={crumbs}
        />
      ) : null}

      {/*
        A calculator the admin has put behind a paid feature is wrapped here,
        once, rather than in each page: the shell already knows which catalogue
        tool it is serving, so a new structural calculator inherits the gate by
        being catalogued. Every gate ships off, so this renders the page today.
      */}
      {gatedFeatureForTool(tool?.slug ?? "") ? (
        <FeatureGate feature={gatedFeatureForTool(tool?.slug ?? "")!}>
          {children}
        </FeatureGate>
      ) : (
        children
      )}

      {tool && showAccuracyFeedback ? (
        <EstimateAccuracyFeedback toolId={tool.slug} />
      ) : null}

      {tool ? (
        <AboutThisToolSection
          route={tool.to}
          relatedLinks={showRelated ? links : []}
          showFaq={showFaq}
        />
      ) : null}

      {!tool && showRelated && links.length > 0 ? (
        <RelatedTools links={links} />
      ) : null}

      {hideDisclaimer ? null : <EstimateDisclaimer text={disclaimerText} />}
    </>
  );
}
