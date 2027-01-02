import { useEffect, useState, useCallback } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import {
  Loader2,
  MapPin,
  Tag,
  MessageCircle,
  ArrowLeft,
  Share2,
  Eye,
  Shield,
  Truck,
  Store,
  Send,
  Phone,
  ShieldCheck,
} from "lucide-react";
import {
  fetchProduct,
  incrementProductView,
  createInquiry,
  fetchProductCategories,
  listingPriceText,
} from "@/lib/marketplace-products";
import { supabase } from "@/lib/supabase";
import InquiryThread from "@/components/marketplace/InquiryThread";
import { getMyInquiryForProduct } from "@/lib/marketplace-inquiry-thread";
import { TurnstileWidget } from "@/components/security/TurnstileWidget";
import { useTurnstileGate } from "@/components/security/useTurnstileGate";
import type {
  DbMarketplaceProduct,
  DbProductCategory,
} from "@/types/marketplace-products";
import {
  extractSupplierSpecs,
  isSupplierDocumentsReviewed,
} from "@/types/marketplace-products";
import { getCategoryFallbackIllustration } from "@/lib/marketplace-images";
import { PRODUCT_CONDITION_LABELS } from "@/types/marketplace-products";
import { useSeo } from "@/lib/seo";
import { marketplaceListingSchema } from "@/lib/marketplace-product-schema";
import { classNames } from "@/lib/utils";
import AdSlot from "@/components/ui/AdSlot";
import { Button } from "@/components/ui/shadcn/button";
import { useLanguage } from "@/lib/i18n";
import {
  formatByCode,
  getCurrencySymbol,
} from "@/lib/international/currency-format";
import { toE164 } from "@/lib/phone/msisdn";
import PageHeader from "@/components/ui/PageHeader";
import Container from "@/components/ui/Container";

export default function ProductDetail() {
  const { t: tr } = useLanguage();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [product, setProduct] = useState<DbMarketplaceProduct | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedImage, setSelectedImage] = useState(0);
  const [showInquiry, setShowInquiry] = useState(false);

  // "Message seller" on a grid card lands here with ?contact=1: open the form
  // rather than making the buyer hunt for the button again.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("contact") === "1") {
      setShowInquiry(true);
    }
  }, []);
  const [inquiryMessage, setInquiryMessage] = useState("");
  const [inquiryPrice, setInquiryPrice] = useState("");
  const [inquiryPhone, setInquiryPhone] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [inquirySent, setInquirySent] = useState(false);
  const [inquiryError, setInquiryError] = useState<string | null>(null);
  // The buyer's own inquiry on this product, so a seller's reply has somewhere
  // to land instead of the buyer having to remember which listing they asked.
  const [myInquiry, setMyInquiry] = useState<{
    id: string;
    viewerId: string;
  } | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [relatedProducts, setRelatedProducts] = useState<
    DbMarketplaceProduct[]
  >([]);
  const [categories, setCategories] = useState<DbProductCategory[]>([]);
  const [shareNote, setShareNote] = useState<string | null>(null);

  // "Similar Products" links reuse this page for another id. Everything that
  // belongs to the previous listing (its inquiry, its thread, the photo
  // picked) must go, or the buyer sees "Your inquiry has been sent" and the
  // last seller's conversation on a product they never asked about.
  useEffect(() => {
    setSelectedImage(0);
    setInquirySent(false);
    setInquiryError(null);
    setInquiryMessage("");
    setInquiryPrice("");
    setInquiryPhone("");
    setMyInquiry(null);
    setShareNote(null);
    setRelatedProducts([]);
  }, [id]);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setLoadFailed(false);
    try {
      const p = await fetchProduct(id);
      setProduct(p);
      if (!p) return;
      // Open on the photo the seller chose as the cover; the thumbnails then
      // change it.
      const images = p.images ?? [];
      setSelectedImage(
        p.primary_image_idx >= 0 && p.primary_image_idx < images.length
          ? p.primary_image_idx
          : 0,
      );

      incrementProductView(id);

      // Related stock, same category. A failure here must not blank the page that
      // already loaded, so it stays inside its own guard.
      if (p.category_id) {
        const { data: related } = await supabase
          .from("marketplace_products")
          .select(
            "id, title, price, currency, images, primary_image_idx, location_city, created_at",
          )
          .eq("category_id", p.category_id)
          .eq("status", "active")
          .eq("admin_removed", false)
          .neq("id", id)
          .order("created_at", { ascending: false })
          .limit(4);
        setRelatedProducts(
          (related ?? []) as unknown as DbMarketplaceProduct[],
        );
      }
    } catch {
      // Without this the spinner ran forever: the old code had no catch, so a
      // rejected read left the page loading with nothing to show or retry.
      setLoadFailed(true);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);
  useEffect(() => {
    fetchProductCategories()
      .then(setCategories)
      .catch(() => {});
  }, []);

  const coverImages = (product?.images ?? []).filter(
    (u) => typeof u === "string" && /^https?:\/\//i.test(u.trim()),
  );
  const coverImage =
    coverImages[
      product &&
      product.primary_image_idx >= 0 &&
      product.primary_image_idx < coverImages.length
        ? product.primary_image_idx
        : 0
    ];

  useSeo({
    title:
      product?.seo_title ||
      product?.title ||
      "Marketplace Listing, FRELUX Marketplace",
    description:
      product?.seo_description ||
      product?.description?.slice(0, 160) ||
      "Building materials, supply shops and interior design products on FRELUX Marketplace.",
    canonicalPath: `/marketplace/products/${id}/`,
    ogType: product?.listing_kind === "shop" ? "website" : "product",
    ...(coverImage ? { ogImage: coverImage } : {}),
    // A removed or admin-withheld listing leaves the index.
    noIndex:
      product?.status === "removed" ||
      product?.admin_removed === true ||
      product?.seo_indexable === false,
    // HardwareStore markup for shops, Product/Offer markup for priced goods.
    structuredData: marketplaceListingSchema(product),
  });

  const turnstile = useTurnstileGate("inquiry");

  useEffect(() => {
    if (!product?.id) return;
    let cancelled = false;
    (async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user || cancelled) return;
      const existing = await getMyInquiryForProduct(product.id);
      if (!cancelled && existing) {
        setMyInquiry({ id: existing.id, viewerId: user.id });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [product?.id]);

  async function handleInquiry() {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      navigate("/login");
      return;
    }
    if (!product) return;

    const message = inquiryMessage.trim();
    if (message.length < 10) {
      setInquiryError(
        tr(
          "Add a short message (at least 10 characters) so the seller can reply.",
        ),
      );
      return;
    }
    // A half-typed price must not be sent as NaN: PostgREST would reject the row
    // and the buyer would see nothing at all.
    const offered = inquiryPrice.trim() ? Number(inquiryPrice) : undefined;
    if (offered !== undefined && (!Number.isFinite(offered) || offered < 0)) {
      setInquiryError(tr("Enter a valid offer price, or leave it blank."));
      return;
    }

    const verdict = await turnstile.gate();
    if (!verdict.ok) {
      setInquiryError(turnstile.errorMessage(verdict));
      return;
    }

    setSubmitting(true);
    setInquiryError(null);
    try {
      const created = await createInquiry({
        product_id: product.id,
        buyer_id: user.id,
        message,
        offered_price: offered,
        contact_phone: inquiryPhone.trim() || undefined,
      });
      setInquirySent(true);
      // The question just sent is the first message of the thread.
      if (created?.id) setMyInquiry({ id: created.id, viewerId: user.id });
    } catch (_e) {
      // The old code swallowed this, so a rejected inquiry looked like a sent one.
      setInquiryError(
        tr(
          "The inquiry could not be sent. Please try again, or contact the seller directly from their profile.",
        ),
      );
    } finally {
      setSubmitting(false);
    }
  }

  function formatPrice(p: number, currency: string) {
    // Central currency layer: non-NGN products render their real symbol.
    return formatByCode(p, currency);
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2
          aria-hidden="true"
          className="h-6 w-6 animate-spin text-brand-purple"
        />
      </div>
    );
  }

  if (!product) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <p className="text-lg font-medium text-foreground dark:text-primary-foreground">
          {loadFailed
            ? tr("We could not load this product")
            : tr("Product not found")}
        </p>
        <div className="mt-3 flex items-center justify-center gap-4">
          {loadFailed && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => load()}
              className="text-xs font-semibold"
            >
              {tr("Try again")}
            </Button>
          )}
          <Link
            to="/marketplace/"
            className="inline-flex items-center gap-2 text-sm text-brand-purple"
          >
            <ArrowLeft aria-hidden="true" className="h-4 w-4" /> Back to
            Marketplace
          </Link>
        </div>
      </div>
    );
  }

  const discount =
    product.price !== null &&
    product.compare_at_price !== null &&
    product.compare_at_price > product.price
      ? Math.round(
          ((product.compare_at_price - product.price) /
            product.compare_at_price) *
            100,
        )
      : null;

  const category = categories.find((c) => c.id === product.category_id);

  return (
    <>
      <PageHeader
        variant="data"
        breadcrumbs={[
          { label: "Home", path: "/" },
          { label: tr("Marketplace"), path: "/marketplace/" },
          { label: tr("Products"), path: "/marketplace/?tab=products" },
          ...(category
            ? [
                {
                  label: category.name,
                  path: `/marketplace/products/?category=${category.slug}`,
                },
              ]
            : []),
          { label: product.title },
        ]}
        eyebrow={category?.name ?? tr("Marketplace")}
        title={product.title}
        backTo="/marketplace/?tab=products"
        backLabel={tr("Products")}
      />

      <Container className="max-w-5xl pb-12 pt-6">
        <div className="grid gap-8 lg:grid-cols-2">
          {/* Images */}
          <div>
            <div className="overflow-hidden rounded-xl border border-border dark:border-white/10">
              <img
                src={
                  product.images && product.images.length > 0
                    ? // The picked thumbnail wins. The cover photo used to be
                      // checked first, so clicking a thumbnail changed only
                      // its border and never the photo.
                      product.images[selectedImage] || product.images[0]
                    : getCategoryFallbackIllustration(
                        category?.slug || product.category?.slug,
                        product.brand || undefined,
                      )
                }
                alt={product.title}
                className="aspect-square w-full object-cover"
                loading="lazy"
                decoding="async"
              />
            </div>
            {(product.images ?? []).length > 1 && (
              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5">
                {product.images.map((img, idx) => (
                  <Button
                    variant="ghost"
                    key={idx}
                    onClick={() => setSelectedImage(idx)}
                    aria-label={`Show photo ${idx + 1} of ${product.images.length}`}
                    aria-pressed={selectedImage === idx}
                    className={classNames(
                      "aspect-square overflow-hidden rounded-lg border-2",
                      selectedImage === idx
                        ? "border-brand-purple"
                        : "border-transparent",
                    )}
                  >
                    <img
                      src={img}
                      alt="Product photo"
                      className="h-full w-full object-cover"
                      loading="lazy"
                      decoding="async"
                    />
                  </Button>
                ))}
              </div>
            )}
          </div>

          {/* Details */}
          <div>
            {/* A saving that rounds to 0% is no saving; `discount &&` also
                printed a bare "0" on the page. */}
            {discount !== null && discount > 0 && (
              <span className="inline-block rounded-md bg-red-50 px-2 py-1 text-xs font-bold text-red-600 dark:bg-red-500/10">
                {discount}% OFF
              </span>
            )}
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-2xl font-bold text-brand-purple">
                {listingPriceText(product)}
              </span>
              {product.price !== null &&
                product.compare_at_price !== null &&
                product.compare_at_price > product.price && (
                  <span className="text-sm text-muted-foreground line-through">
                    {formatPrice(product.compare_at_price, product.currency)}
                  </span>
                )}
              {product.negotiable && (
                <span className="rounded-md bg-muted px-2 py-0.5 text-xs text-muted-foreground dark:bg-white/5">
                  {tr("Negotiable")}
                </span>
              )}
            </div>

            {/* A shop is a place to visit, so it leads with where and when. */}
            {product.listing_kind === "shop" && (
              <div className="mt-4 rounded-lg border border-border/50 p-3 text-sm dark:border-white/5">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  {tr("Shop")}
                </p>
                {product.business_name && (
                  <p className="mt-1 font-semibold text-foreground dark:text-primary-foreground">
                    {product.business_name}
                  </p>
                )}
                {product.address && (
                  <p className="mt-1 text-muted-foreground">
                    {product.address}
                  </p>
                )}
                {product.opening_hours && (
                  <p className="mt-1 text-muted-foreground">
                    {tr("Open")}: {product.opening_hours}
                  </p>
                )}
                {product.contact_phone && (
                  <a
                    href={`tel:${product.contact_phone}`}
                    className="mt-1 inline-block font-medium text-brand-purple hover:underline"
                  >
                    {product.contact_phone}
                  </a>
                )}
              </div>
            )}

            {/* Quick specs */}
            {product.listing_kind !== "shop" && (
              <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
                <div className="rounded-lg border border-border/50 p-3 dark:border-white/5">
                  <p className="text-xs text-muted-foreground">
                    {tr("Condition")}
                  </p>
                  <p className="mt-0.5 font-medium text-foreground dark:text-primary-foreground">
                    {PRODUCT_CONDITION_LABELS[product.condition]}
                  </p>
                </div>
                <div className="rounded-lg border border-border/50 p-3 dark:border-white/5">
                  <p className="text-xs text-muted-foreground">
                    {tr("Quantity")}
                  </p>
                  <p className="mt-0.5 font-medium text-foreground dark:text-primary-foreground">
                    {product.quantity} {product.unit || "available"}
                  </p>
                </div>
                {product.brand && (
                  <div className="rounded-lg border border-border/50 p-3 dark:border-white/5">
                    <p className="text-xs text-muted-foreground">
                      {tr("Brand")}
                    </p>
                    <p className="mt-0.5 font-medium text-foreground dark:text-primary-foreground">
                      {product.brand}
                    </p>
                  </div>
                )}
                <div className="rounded-lg border border-border/50 p-3 dark:border-white/5">
                  <p className="text-xs text-muted-foreground">
                    {tr("Category")}
                  </p>
                  <p className="mt-0.5 font-medium text-foreground dark:text-primary-foreground">
                    {category?.name || "Other"}
                  </p>
                </div>
              </div>
            )}

            {/* Supplier & Direct Contact Card */}
            {(() => {
              const specs = extractSupplierSpecs(product.specs);
              const supplierName =
                specs.supplier_name ||
                product.seller?.full_name ||
                "Marketplace supplier";
              const reviewed = isSupplierDocumentsReviewed(specs);
              const phone = specs.contact_phone;
              const whatsapp = specs.contact_whatsapp || specs.contact_phone;
              // Sellers type numbers as they dial at home (0803...). wa.me
              // and tel: need the international form, so a local number is
              // given the listing country's code; one that cannot be read is
              // not turned into a WhatsApp link to someone else's number.
              const country = product.location_country;
              const cleanPhone = toE164(whatsapp || phone, country) ?? "";
              const callNumber = toE164(phone, country);
              const address =
                specs.supplier_address ||
                [
                  product.location_area,
                  product.location_city,
                  product.location_state,
                ]
                  .filter(Boolean)
                  .join(", ");
              const inquiryText = encodeURIComponent(
                `Hello ${supplierName}, I am contacting you from FRELUX Marketplace regarding "${product.title}" (${listingPriceText(product)}). Is this available for delivery to my site?`,
              );
              const whatsappUrl = cleanPhone
                ? `https://wa.me/${cleanPhone}?text=${inquiryText}`
                : "";

              return (
                <div className="mt-5 rounded-2xl border border-emerald-500/20 bg-emerald-500/5 p-4 dark:border-emerald-500/20 dark:bg-emerald-500/5 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="rounded-lg bg-emerald-500/20 p-2 text-emerald-600 dark:text-emerald-400">
                        <Store className="h-5 w-5" />
                      </div>
                      <div>
                        <div className="flex items-center gap-1.5">
                          <p className="text-sm font-bold text-foreground dark:text-primary-foreground">
                            {supplierName}
                          </p>
                          {reviewed && (
                            <ShieldCheck
                              className="h-4 w-4 text-emerald-500"
                              aria-label="Documents reviewed by FRELUX"
                            />
                          )}
                        </div>
                        {specs.contact_person && (
                          <p className="text-xs text-muted-foreground">
                            Rep:{" "}
                            <span className="font-medium text-foreground">
                              {specs.contact_person}
                            </span>
                          </p>
                        )}
                      </div>
                    </div>
                    {reviewed && (
                      <span className="rounded-md bg-emerald-600/10 px-2 py-0.5 text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                        DOCUMENTS REVIEWED
                      </span>
                    )}
                  </div>

                  {/* Supplier Logistics Notes */}
                  <div className="grid grid-cols-2 gap-2 text-xs pt-1 border-t border-emerald-500/10">
                    {specs.min_order_qty && (
                      <p className="text-muted-foreground">
                        <span className="font-semibold text-foreground">
                          MOQ:
                        </span>{" "}
                        {specs.min_order_qty}
                      </p>
                    )}
                    {specs.lead_time && (
                      <p className="text-muted-foreground">
                        <span className="font-semibold text-foreground">
                          Lead:
                        </span>{" "}
                        {specs.lead_time}
                      </p>
                    )}
                    {address && (
                      <p className="col-span-2 text-muted-foreground truncate">
                        <span className="font-semibold text-foreground">
                          Yard:
                        </span>{" "}
                        {address}
                      </p>
                    )}
                  </div>

                  {/* Direct Contact Buttons */}
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    {phone && (
                      <a
                        href={
                          callNumber
                            ? `tel:+${callNumber}`
                            : `tel:${phone.replace(/[^0-9+]/g, "")}`
                        }
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-brand-purple px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-brand-purple/90"
                      >
                        <Phone className="h-4 w-4" />
                        <span>Call Supplier</span>
                      </a>
                    )}
                    {whatsappUrl && (
                      <a
                        href={whatsappUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700"
                      >
                        <MessageCircle className="h-4 w-4" />
                        <span>WhatsApp Quote</span>
                      </a>
                    )}
                  </div>
                </div>
              );
            })()}

            {/* Delivery / Pickup */}
            <div className="mt-3 flex flex-wrap gap-2">
              {product.delivery_available && (
                <span className="inline-flex items-center gap-1 rounded-md bg-blue-50 px-2 py-1 text-xs font-medium text-blue-600 dark:bg-blue-500/10">
                  <Truck className="h-3 w-3" /> Delivery
                  {product.delivery_fee
                    ? ` (${formatByCode(product.delivery_fee, product.currency)})`
                    : " available"}
                </span>
              )}
              {product.pickup_available && (
                <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-600 dark:bg-emerald-500/10">
                  <Store className="h-3 w-3" /> {tr("Pickup available")}
                </span>
              )}
            </div>

            {/* Location */}
            {product.location_city && (
              <div className="mt-3 flex items-center gap-1.5 text-sm text-muted-foreground">
                <MapPin aria-hidden="true" className="h-4 w-4" />
                {[
                  product.location_area,
                  product.location_city,
                  product.location_state,
                ]
                  .filter(Boolean)
                  .join(", ")}
              </div>
            )}

            {/* Tags */}
            {(product.tags ?? []).length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1">
                {product.tags.map((t) => (
                  <span
                    key={t}
                    className="inline-flex items-center gap-0.5 rounded-md bg-muted px-2 py-0.5 text-xs text-muted-foreground dark:bg-white/5"
                  >
                    <Tag aria-hidden="true" className="h-2.5 w-2.5" />
                    {t}
                  </span>
                ))}
              </div>
            )}

            {/* Description */}
            {product.description && (
              <div className="mt-4 border-t border-border/50 pt-4 dark:border-white/5">
                <h3 className="text-sm font-semibold text-foreground dark:text-primary-foreground">
                  {tr("Description")}
                </h3>
                <p className="mt-2 whitespace-pre-wrap text-sm text-muted-foreground dark:text-muted-foreground/80">
                  {product.description}
                </p>
              </div>
            )}

            {/* Seller */}
            {product.seller && (
              <div className="mt-4 flex items-center gap-3 rounded-lg border border-border/50 p-3 dark:border-white/5">
                <div className="h-10 w-10 overflow-hidden rounded-full bg-muted dark:bg-white/5">
                  {product.seller.avatar_url ? (
                    <img
                      src={product.seller.avatar_url}
                      alt="Seller profile photo"
                      className="h-full w-full object-cover"
                      loading="lazy"
                      decoding="async"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-sm font-bold text-brand-purple">
                      {product.seller.full_name?.charAt(0).toUpperCase()}
                    </div>
                  )}
                </div>
                <div>
                  <p className="text-sm font-medium text-foreground dark:text-primary-foreground">
                    {product.seller.full_name}
                  </p>
                  {product.seller.marketplace_id && (
                    <p className="text-xs text-muted-foreground">
                      @{product.seller.marketplace_id}
                    </p>
                  )}
                </div>
              </div>
            )}

            {product.listing_kind !== "shop" && product.quantity <= 0 && (
              <p className="mt-4 rounded-lg bg-amber-50 px-3 py-2 text-xs font-medium text-amber-700 dark:bg-amber-500/10 dark:text-amber-400">
                {tr(
                  "This seller has nothing left in stock. You can still ask when it is back.",
                )}
              </p>
            )}

            {/* Actions */}
            <div className="mt-5 flex flex-col gap-2 sm:flex-row">
              <Button
                variant="ghost"
                onClick={() => setShowInquiry(!showInquiry)}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
              >
                <MessageCircle aria-hidden="true" className="h-4 w-4" />
                {product.listing_kind !== "shop" && product.quantity <= 0
                  ? tr("Ask about restock")
                  : tr("Contact Seller")}
              </Button>
              <Button
                variant="ghost"
                onClick={async () => {
                  setShareNote(null);
                  const url = window.location.href;
                  if (navigator.share) {
                    try {
                      await navigator.share({ title: product.title, url });
                    } catch {
                      // Closing the share sheet rejects; nothing to report.
                    }
                    return;
                  }
                  // The copy used to happen, or fail, without a word.
                  try {
                    await navigator.clipboard.writeText(url);
                    setShareNote(tr("Link copied"));
                  } catch {
                    setShareNote(`${tr("Could not copy the link.")} ${url}`);
                  }
                }}
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-border px-5 py-2.5 text-sm font-medium text-muted-foreground dark:border-white/10 dark:text-muted-foreground/80"
              >
                <Share2 className="h-4 w-4" /> {tr("Share")}
              </Button>
            </div>
            {shareNote && (
              <p role="status" className="mt-2 text-xs text-muted-foreground">
                {shareNote}
              </p>
            )}

            {/* Inquiry form */}
            {showInquiry && !inquirySent && (
              <div className="mt-4 space-y-3 rounded-xl border border-border p-4 dark:border-white/10">
                <h3 className="text-sm font-semibold text-foreground dark:text-primary-foreground">
                  {tr("Send an inquiry")}
                </h3>
                <textarea
                  value={inquiryMessage}
                  onChange={(e) => setInquiryMessage(e.target.value)}
                  placeholder={tr(
                    "I'm interested in this product. Is it still available?",
                  )}
                  rows={3}
                  className="w-full rounded-lg border border-border px-3 py-2 text-sm dark:border-white/10 dark:bg-background dark:text-primary-foreground"
                />
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="number"
                    value={inquiryPrice}
                    onChange={(e) => setInquiryPrice(e.target.value)}
                    placeholder={`Offer price (${getCurrencySymbol(product.currency) ?? ""})`}
                    className="rounded-lg border border-border px-3 py-2 text-sm dark:border-white/10 dark:bg-background dark:text-primary-foreground"
                  />
                  <input
                    type="tel"
                    value={inquiryPhone}
                    onChange={(e) => setInquiryPhone(e.target.value)}
                    placeholder={tr("Phone (optional)")}
                    className="rounded-lg border border-border px-3 py-2 text-sm dark:border-white/10 dark:bg-background dark:text-primary-foreground"
                  />
                </div>
                <TurnstileWidget
                  key={turnstile.attempt}
                  action="inquiry"
                  onToken={turnstile.setToken}
                />
                {inquiryError && (
                  <p
                    role="alert"
                    className="rounded-lg bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive"
                  >
                    {inquiryError}
                  </p>
                )}
                <Button
                  variant="default"
                  onClick={handleInquiry}
                  disabled={
                    submitting ||
                    !inquiryMessage.trim() ||
                    (turnstile.required && !turnstile.token)
                  }
                  className="inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold disabled:opacity-50"
                >
                  {submitting ? (
                    <Loader2
                      aria-hidden="true"
                      className="h-3.5 w-3.5 animate-spin"
                    />
                  ) : (
                    <Send aria-hidden="true" className="h-3.5 w-3.5" />
                  )}
                  Send Inquiry
                </Button>
              </div>
            )}

            {inquirySent && (
              <div className="mt-4 flex items-center gap-2 rounded-lg bg-emerald-50 p-4 text-sm text-emerald-700 dark:bg-emerald-500/10">
                <Shield aria-hidden="true" className="h-4 w-4" />
                {tr(
                  "Your inquiry has been sent. The seller will get back to you.",
                )}
              </div>
            )}

            {myInquiry && (
              <div className="mt-4">
                <h2 className="mb-2 text-sm font-semibold text-card-foreground dark:text-foreground">
                  {tr("Your conversation with the seller")}
                </h2>
                <InquiryThread
                  inquiryId={myInquiry.id}
                  viewerId={myInquiry.viewerId}
                />
              </div>
            )}

            {/* Stats */}
            <div className="mt-3 flex items-center gap-3 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <Eye aria-hidden="true" className="h-3 w-3" />{" "}
                {product.view_count} views
              </span>
              <span>·</span>
              <span>
                Posted {new Date(product.created_at).toLocaleDateString()}
              </span>
            </div>
          </div>
        </div>

        {/* Related products */}
        {relatedProducts.length > 0 && (
          <div className="mt-12">
            <h2 className="mb-4 text-lg font-bold text-foreground dark:text-primary-foreground">
              {tr("Similar Products")}
            </h2>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              {relatedProducts.map((rp) => (
                <Link
                  key={rp.id}
                  to={`/marketplace/products/${rp.id}/`}
                  className="group rounded-xl border border-border p-3 transition-all hover:border-brand-purple/30 hover:shadow-md dark:border-white/10"
                >
                  <div className="aspect-square overflow-hidden rounded-lg bg-muted dark:bg-white/5">
                    {(rp.images ?? []).length > 0 ? (
                      <img
                        src={rp.images[rp.primary_image_idx] || rp.images[0]}
                        alt="Related product photo"
                        className="h-full w-full object-cover transition-transform group-hover:scale-105"
                        loading="lazy"
                        decoding="async"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-muted-foreground/80">
                        <Store className="h-8 w-8" />
                      </div>
                    )}
                  </div>
                  <p className="mt-2 truncate text-sm font-medium text-foreground dark:text-primary-foreground group-hover:text-brand-purple">
                    {rp.title}
                  </p>
                  <p className="mt-0.5 text-sm font-bold text-brand-purple">
                    {listingPriceText(rp)}
                  </p>
                </Link>
              ))}
            </div>
          </div>
        )}
        <AdSlot slotKey="marketplace_sidebar" className="mt-8" />
        {/* Native banner slot, placement "marketplace_native" */}
        <AdSlot slotKey="marketplace_native" className="mt-8" />
      </Container>
    </>
  );
}
