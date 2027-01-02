import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import {
  MapPin,
  ArrowRight,
  Loader2,
  Package,
  ShieldCheck,
  Store,
  Briefcase,
  Plus,
} from "lucide-react";
import { fetchCategories } from "@/lib/pro-connect";
import { fetchListings } from "@/lib/marketplace";
import {
  searchProducts,
  fetchProductCategories,
} from "@/lib/marketplace-products";
import { useSeo } from "@/lib/seo";
import { breadcrumbSchema } from "@/lib/structured-data";
import type { DbMarketplaceProduct } from "@/types/marketplace-products";
import type { DbMarketplaceListing } from "@/types/marketplace";
import { PROJECT_TYPE_LABELS } from "@/types/marketplace";
import LocationPicker from "@/components/ui/LocationPicker";
import AdSlot from "@/components/ui/AdSlot";
import { formatByCode } from "@/lib/international/currency-format";
import { useLanguage } from "@/lib/i18n";
import PageHeader from "@/components/ui/PageHeader";
import PremiumListingCard from "@/components/marketplace/PremiumListingCard";
import QuickContactModal from "@/components/marketplace/QuickContactModal";

interface CategoryMeta {
  id?: string;
  slug: string;
  name: string;
  description?: string;
  seo_description?: string;
}

const STATIC_CATEGORY_REGISTRY: Record<string, CategoryMeta> = {
  "building-materials": {
    slug: "building-materials",
    name: "Building Materials & Masonry",
    description:
      "Find blocks, bricks, stone, and foundation masonry supplies from local depots and manufacturers.",
  },
  "cement-aggregates": {
    slug: "cement-aggregates",
    name: "Cement, Sand & Aggregates",
    description:
      "Compare Portland cement, sharp sand, granite, and gravel rates with direct depot offloading and site haulage.",
  },
  "iron-steel": {
    slug: "iron-steel",
    name: "Structural Steel & Iron Rods",
    description:
      "High-tensile rebar, BRC wire mesh, structural steel H-beams, and binding wire from mills and distributors.",
  },
  "sand-gravel": {
    slug: "sand-gravel",
    name: "Sand, Gravel & Aggregates",
    description:
      "Quarry-direct tipper trips of sharp sand, plaster sand, granite gravel and hardcore filling. Compare supplier listings and request delivery.",
  },
  "painting-materials": {
    slug: "painting-materials",
    name: "Paints, Primers & Wall Finishes",
    description:
      "Premium emulsion, satin, gloss, screeding putty, and exterior textured finishes from top paint brands.",
  },
  roofing: {
    slug: "roofing",
    name: "Roofing Sheets & Gutters",
    description:
      "Stone-coated metal tiles, aluminium corrugated sheets, timber trusses and rainwater guttering. Compare roofing suppliers in your city.",
  },
  flooring: {
    slug: "flooring",
    name: "Tiles, Marble & Flooring",
    description:
      "Vitrified porcelain floor tiles, ceramic wall tiles, granite slabs, tile adhesive, and epoxy grouts.",
  },
  "pop-ceiling": {
    slug: "pop-ceiling",
    name: "POP & Suspended Ceilings",
    description:
      "Plaster of Paris (POP) cement, gypsum plasterboards, suspended metal grid tees and cornices. Compare ceiling suppliers near your site.",
  },
  plumbing: {
    slug: "plumbing",
    name: "Plumbing, Pipes & Sanitary",
    description:
      "PPR, PVC, and HDPE pressure pipes, brass fittings, borehole submersible pumps, and bathroom sanitary fixtures.",
  },
  electrical: {
    slug: "electrical",
    name: "Electrical, Cables & Solar",
    description:
      "Pure copper building wiring cables, conduit pipes, distribution boards, inverters, and solar panels.",
  },
  "doors-windows": {
    slug: "doors-windows",
    name: "Doors, Windows & Glass",
    description:
      "Armoured security steel doors, hardwood interior doors, aluminium casement windows, and architectural glass.",
  },
  "tools-kits": {
    slug: "tools-kits",
    name: "Construction Tools & Equipment",
    description:
      "Concrete mixers, power tools, tile cutters, scaffolding and site safety equipment to buy or hire. Compare tool and equipment suppliers.",
  },
  services: {
    slug: "services",
    name: "Specialist Construction Services",
    description:
      "Contractors, equipment leasing, site soil testing and construction trade services. Compare providers and request quotes for your project.",
  },
};

function formatBudget(
  min: number | null,
  max: number | null,
  currency: string,
) {
  if (min && max)
    return `${formatByCode(min, currency)} – ${formatByCode(max, currency)}`;
  if (min) return `From ${formatByCode(min, currency)}`;
  if (max) return `Up to ${formatByCode(max, currency)}`;
  return "Budget negotiable";
}

export default function MarketplaceCategoryPage() {
  const { t } = useLanguage();
  const { categorySlug } = useParams<{ categorySlug: string }>();

  const [category, setCategory] = useState<CategoryMeta | null>(null);
  const [products, setProducts] = useState<DbMarketplaceProduct[]>([]);
  const [jobListings, setJobListings] = useState<DbMarketplaceListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [selectedProductForContact, setSelectedProductForContact] =
    useState<DbMarketplaceProduct | null>(null);
  const [activeTab, setActiveTab] = useState<"products" | "jobs">("products");
  /** The category itself could not be looked up (both lookups failed). */
  const [lookupFailed, setLookupFailed] = useState(false);
  /** The category was found but its listings could not be read. */
  const [productsFailed, setProductsFailed] = useState(false);
  const [jobsFailed, setJobsFailed] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!categorySlug) return;
    // A visitor moving from one category to the next must never see the
    // previous category's listings, tab or errors, and a slow answer for the
    // category they left must not land on the one they are now reading.
    let cancelled = false;
    setLoading(true);
    setNotFound(false);
    setLookupFailed(false);
    setProductsFailed(false);
    setJobsFailed(false);
    setCategory(null);
    setProducts([]);
    setJobListings([]);
    setActiveTab("products");
    setSelectedProductForContact(null);

    (async () => {
      try {
        let matchedCat: CategoryMeta | null = null;
        // Product categories and Pro Connect trade categories are separate
        // tables. An id from one must never be used to query the other.
        let kind: "product" | "pro" | "static" = "static";
        let productLookupOk = true;
        let proLookupOk = true;

        // 1. Check product categories
        try {
          const productCats = await fetchProductCategories();
          const pMatch = productCats.find(
            (c) =>
              c.slug === categorySlug ||
              c.slug === categorySlug.replace(/-/g, ""),
          );
          if (pMatch) {
            matchedCat = {
              id: pMatch.id,
              slug: pMatch.slug,
              name: pMatch.name,
              seo_description: pMatch.seo_description || undefined,
            };
            kind = "product";
          }
        } catch {
          productLookupOk = false;
        }

        // 2. Check pro categories if not found
        if (!matchedCat) {
          try {
            const proCats = await fetchCategories();
            const proMatch = proCats.find((c) => c.slug === categorySlug);
            if (proMatch) {
              matchedCat = {
                id: proMatch.id,
                slug: proMatch.slug,
                name: proMatch.name,
                description: proMatch.description || undefined,
                seo_description: proMatch.seo_description || undefined,
              };
              kind = "pro";
            }
          } catch {
            proLookupOk = false;
          }
        }

        // 3. Fallback to static category registry
        let fellBackAfterOutage = false;
        if (!matchedCat && STATIC_CATEGORY_REGISTRY[categorySlug]) {
          matchedCat = STATIC_CATEGORY_REGISTRY[categorySlug];
          // The built-in description is shown, but the listings were never
          // read: an empty grid here would wrongly say nobody sells this.
          fellBackAfterOutage = !productLookupOk || !proLookupOk;
        }

        if (cancelled) return;

        if (!matchedCat) {
          // "Not found" is only true when the lookups answered. If either
          // failed, the category may well exist: say so instead.
          if (productLookupOk && proLookupOk) setNotFound(true);
          else setLookupFailed(true);
          return;
        }

        setCategory(matchedCat);

        // Fetch both products and jobs in parallel
        // Without a real category id there is nothing to filter by, and an
        // unfiltered query would show every listing under the wrong heading.
        const [productsResult, jobsResult] = await Promise.allSettled([
          kind === "product" && matchedCat.id
            ? searchProducts({ category_id: matchedCat.id, limit: 50 })
            : Promise.resolve({
                products: [] as DbMarketplaceProduct[],
                total: 0,
              }),
          kind === "pro" && matchedCat.id
            ? fetchListings({ category_id: matchedCat.id, limit: 50 })
            : Promise.resolve({ listings: [] }),
        ]);

        if (cancelled) return;

        if (fellBackAfterOutage) {
          setProductsFailed(true);
        } else if (productsResult.status === "fulfilled") {
          setProducts(productsResult.value.products || []);
        } else {
          setProductsFailed(true);
        }

        if (jobsResult.status === "fulfilled") {
          setJobListings(jobsResult.value.listings || []);
        } else {
          setJobsFailed(true);
        }

        // If there are no products but there are job listings, show jobs tab by default
        if (
          productsResult.status === "fulfilled" &&
          productsResult.value.products.length === 0 &&
          jobsResult.status === "fulfilled" &&
          jobsResult.value.listings.length > 0
        ) {
          setActiveTab("jobs");
        }
      } catch (err) {
        console.error("Failed to load category:", err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [categorySlug, reloadKey]);

  // SEO & Structured Data
  const seoTitle = category
    ? `${category.name} - Suppliers & Prices | FRELUX Marketplace`
    : "Marketplace Category | FRELUX";

  const seoDesc =
    category?.seo_description ||
    category?.description ||
    `Browse ${category?.name || "construction"} building materials and supplies on FRELUX Marketplace. Listed prices, supplier locations and published contact details.`;

  useSeo({
    title: seoTitle,
    description: seoDesc,
    canonicalPath: `/marketplace/category/${categorySlug}`,
    // Populated categories are indexed; empty ones stay out of search results
    // so crawlers do not treat them as thin doorway pages.
    noIndex:
      !loading &&
      !lookupFailed &&
      !productsFailed &&
      !jobsFailed &&
      products.length === 0 &&
      jobListings.length === 0,
    structuredData: [
      breadcrumbSchema([
        { name: "Home", path: "/" },
        { name: "Marketplace", path: "/marketplace" },
        {
          name: category?.name || "Category",
          path: `/marketplace/category/${categorySlug}`,
        },
      ]),
      {
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        name: seoTitle,
        description: seoDesc,
        url: `https://freluxtools.com/marketplace/category/${categorySlug}`,
        mainEntity: {
          "@type": "ItemList",
          numberOfItems: products.length,
          itemListElement: products.slice(0, 10).map((p, idx) => ({
            "@type": "ListItem",
            position: idx + 1,
            url: `https://freluxtools.com/marketplace/products/${p.id}`,
            name: p.title,
          })),
        },
      },
    ],
  });

  if (lookupFailed) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center">
        <Package
          aria-hidden="true"
          className="mx-auto h-12 w-12 text-muted-foreground/80"
        />
        <h1 className="mt-4 text-xl font-bold text-foreground dark:text-primary-foreground">
          {t("This category could not be loaded")}
        </h1>
        <p role="alert" className="mt-2 text-sm text-muted-foreground">
          {t(
            "The marketplace did not answer. Check your connection and try again.",
          )}
        </p>
        <button
          type="button"
          onClick={() => setReloadKey((k) => k + 1)}
          className="mt-6 inline-flex items-center gap-1.5 rounded-xl bg-brand-purple px-5 py-2.5 text-sm font-semibold text-white"
        >
          {t("Try again")}
        </button>
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center">
        <Package
          aria-hidden="true"
          className="mx-auto h-12 w-12 text-muted-foreground/80"
        />
        <h1 className="mt-4 text-xl font-bold text-foreground dark:text-primary-foreground">
          {t("Category Not Found")}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {t("This category doesn't exist or is no longer active.")}
        </p>
        <Link
          to="/marketplace/"
          className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-purple"
        >
          <ArrowRight aria-hidden="true" className="h-4 w-4 rotate-180" /> Back
          to Marketplace
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-muted/50 dark:bg-background">
      <PageHeader
        variant="data"
        breadcrumbs={[
          { label: t("Home"), path: "/" },
          { label: t("Marketplace"), path: "/marketplace/" },
          { label: category?.name || "Loading..." },
        ]}
        eyebrow={t("Marketplace Category")}
        title={category?.name || "Loading..."}
        subtitle={
          category?.description ||
          `Building materials and supplies for ${category?.name || "construction"} listed on FRELUX Marketplace.`
        }
      >
        <div className="mt-4">
          <LocationPicker compact />
        </div>
      </PageHeader>

      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        {/* Trust Header Banner */}
        <div className="mb-6 rounded-2xl border border-emerald-500/20 bg-emerald-500/5 p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-emerald-500/20 p-2.5 text-emerald-600 dark:text-emerald-400">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-foreground dark:text-primary-foreground">
                Building material suppliers in this category
              </h2>
              <p className="text-xs text-muted-foreground">
                Listed prices, supplier locations and published contact details.
                Confirm stock, price and delivery with the supplier.
              </p>
            </div>
          </div>
          <Link
            to="/suppliers"
            className="text-xs font-semibold text-brand-purple hover:underline"
          >
            Browse All Registered Suppliers &rsaquo;
          </Link>
        </div>

        {/* Category Tabs (Products vs Jobs) */}
        <div className="mb-6 flex items-center gap-2 border-b border-border dark:border-white/10 pb-2">
          <button
            type="button"
            onClick={() => setActiveTab("products")}
            aria-pressed={activeTab === "products"}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
              activeTab === "products"
                ? "bg-primary text-primary-foreground shadow"
                : "text-muted-foreground hover:bg-muted hover:text-foreground"
            }`}
          >
            <Store className="h-4 w-4" />
            <span>Building Materials & Supplies</span>
            <span className="ml-1 rounded-full bg-black/20 px-2 py-0.5 text-xs">
              {products.length}
            </span>
          </button>

          {jobListings.length > 0 && (
            <button
              type="button"
              onClick={() => setActiveTab("jobs")}
              aria-pressed={activeTab === "jobs"}
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
                activeTab === "jobs"
                  ? "bg-primary text-primary-foreground shadow"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              <Briefcase className="h-4 w-4" />
              <span>Project Jobs & Bids</span>
              <span className="ml-1 rounded-full bg-black/20 px-2 py-0.5 text-xs">
                {jobListings.length}
              </span>
            </button>
          )}
        </div>

        {jobsFailed && !loading && (
          <p role="alert" className="mb-4 text-sm text-muted-foreground">
            {t("Job listings could not be loaded. Try again shortly.")}
          </p>
        )}

        {/* Content Area */}
        {loading ? (
          <div className="flex items-center justify-center py-24">
            <Loader2
              aria-hidden="true"
              className="h-8 w-8 animate-spin text-brand-purple"
            />
          </div>
        ) : activeTab === "products" ? (
          productsFailed ? (
            <div
              role="alert"
              className="rounded-2xl border border-dashed border-border py-20 text-center dark:border-white/10"
            >
              <h2 className="text-lg font-semibold text-foreground dark:text-primary-foreground">
                {t("Supplier listings could not be loaded")}
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {t(
                  "This does not mean the category is empty. Check your connection and try again.",
                )}
              </p>
              <button
                type="button"
                onClick={() => setReloadKey((k) => k + 1)}
                className="mt-6 rounded-xl border border-border px-5 py-2.5 text-sm font-medium text-foreground hover:bg-muted"
              >
                {t("Try again")}
              </button>
            </div>
          ) : products.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border py-20 text-center dark:border-white/10">
              <Store
                aria-hidden="true"
                className="mx-auto h-12 w-12 text-muted-foreground/60"
              />
              <h2 className="mt-4 text-lg font-semibold text-foreground dark:text-primary-foreground">
                No active material supplier listings in this category yet
              </h2>
              <p className="mt-1 text-sm text-muted-foreground max-w-md mx-auto">
                No supplier has listed {category?.name} yet. Check back, or post
                what you need.
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <Link
                  to="/marketplace/products/post/"
                  className="inline-flex items-center gap-2 rounded-xl bg-brand-purple px-5 py-2.5 text-sm font-semibold text-white shadow hover:bg-brand-purple/90"
                >
                  <Plus className="h-4 w-4" />
                  <span>List Materials as a Supplier</span>
                </Link>
                <Link
                  to="/prices/"
                  className="rounded-xl border border-border px-5 py-2.5 text-sm font-medium text-foreground hover:bg-muted"
                >
                  View Material Price Index
                </Link>
              </div>
            </div>
          ) : (
            <div>
              <div className="mb-4 flex items-center justify-between text-xs text-muted-foreground">
                <span>
                  Showing {products.length}{" "}
                  {products.length === 1 ? "listing" : "listings"} in{" "}
                  {category?.name}
                </span>
                <span>Prices as listed by each supplier</span>
              </div>

              {/* Premium Product Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {products.map((product) => (
                  <PremiumListingCard
                    key={product.id}
                    product={product}
                    onQuickContact={(p) => setSelectedProductForContact(p)}
                  />
                ))}
              </div>
            </div>
          )
        ) : /* Jobs Tab */
        jobListings.length === 0 ? (
          <div className="py-20 text-center">
            <Package
              aria-hidden="true"
              className="mx-auto h-12 w-12 text-muted-foreground/80"
            />
            <h2 className="mt-4 text-lg font-semibold text-card-foreground">
              No Active Job Listings
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              There are currently no active open bidding jobs in this category.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {jobListings.map((listing) => (
              <Link
                key={listing.id}
                to={`/marketplace/${listing.id}/`}
                className="group rounded-xl border border-border/60 bg-card p-4 transition-all hover:border-brand-purple/30 hover:shadow-md dark:border-white/5 dark:bg-card"
              >
                <div className="flex items-center justify-between">
                  <span className="rounded-md bg-primary/10 px-2 py-1 text-xs font-semibold text-brand-purple">
                    {PROJECT_TYPE_LABELS[listing.project_type] ||
                      listing.project_type}
                  </span>
                  {listing.urgency === "urgent" && (
                    <span className="rounded-md bg-red-50 px-2 py-1 text-xs font-semibold text-red-600 dark:bg-red-500/10 dark:text-red-400">
                      {t("Urgent")}
                    </span>
                  )}
                </div>
                <h3 className="mt-3 text-sm font-bold text-foreground dark:text-primary-foreground group-hover:text-brand-purple">
                  {listing.title}
                </h3>
                {listing.description && (
                  <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                    {listing.description}
                  </p>
                )}
                <div className="mt-3 flex items-center justify-between">
                  <span className="text-xs font-semibold text-card-foreground">
                    {formatBudget(
                      listing.budget_min,
                      listing.budget_max,
                      listing.currency,
                    )}
                  </span>
                  {listing.location_city && (
                    <span className="inline-flex items-center gap-0.5 text-xs text-muted-foreground">
                      <MapPin aria-hidden="true" className="h-3 w-3" />
                      {listing.location_city}
                    </span>
                  )}
                </div>
              </Link>
            ))}
          </div>
        )}

        {/* Quick Contact Modal */}
        {selectedProductForContact && (
          <QuickContactModal
            isOpen={!!selectedProductForContact}
            onClose={() => setSelectedProductForContact(null)}
            product={selectedProductForContact}
          />
        )}
      </div>

      <AdSlot slotKey="marketplace_sidebar" className="mt-8" />
      <AdSlot slotKey="marketplace_native" className="mt-8" />
    </div>
  );
}
