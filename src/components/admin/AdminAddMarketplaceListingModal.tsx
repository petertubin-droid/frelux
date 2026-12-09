import { useState, useEffect, useId } from "react";
import {
  X,
  Plus,
  Loader2,
  Building2,
  MapPin,
  DollarSign,
  Globe,
  Package,
} from "lucide-react";
import ImageUploadField from "@/components/marketplace/ImageUploadField";
import {
  adminCreateSupplierListing,
  fetchProductCategories,
} from "@/lib/marketplace-products";
import type {
  DbProductCategory,
  ProductCondition,
} from "@/types/marketplace-products";
import {
  COUNTRY_OPTIONS,
  getCountryCurrency,
} from "@/lib/international/countries";
import { useToast } from "@/components/ui/Toast";

interface AdminAddMarketplaceListingModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

const DEFAULT_CATEGORIES = [
  { slug: "cement-aggregates", name: "Cement, Sand & Aggregates" },
  { slug: "iron-steel", name: "Structural Steel & Iron Rods" },
  { slug: "building-materials", name: "Blocks, Bricks & Masonry" },
  { slug: "roofing", name: "Roofing Sheets & Gutters" },
  { slug: "painting-materials", name: "Paints, Primers & Wall Finishes" },
  { slug: "flooring", name: "Tiles, Marble & Granite" },
  { slug: "pop-ceiling", name: "POP & Suspended Ceilings" },
  { slug: "plumbing", name: "Plumbing, Pipes & Sanitary Ware" },
  { slug: "electrical", name: "Electrical, Cables & Solar" },
  { slug: "doors-windows", name: "Doors, Windows & Security Glass" },
  { slug: "tools-kits", name: "Construction Equipment & Power Tools" },
  { slug: "services", name: "Specialist Site & Trade Services" },
];

/**
 * Currencies offered for a listing: the selected country's own currency first,
 * then the two most common cross-border quoting currencies. The price is
 * stored exactly as entered; nothing is converted.
 */
function currencyOptionsFor(countryCode: string): string[] {
  const local = countryCode ? getCountryCurrency(countryCode) : "";
  return Array.from(new Set([local, "USD", "EUR"].filter(Boolean)));
}

const UNIT_OPTIONS = [
  "bag",
  "tonne",
  "piece",
  "m²",
  "trip",
  "truckload",
  "litre",
  "bundle",
  "drum",
  "kg",
  "unit",
  "day",
];

export default function AdminAddMarketplaceListingModal({
  isOpen,
  onClose,
  onSuccess,
}: AdminAddMarketplaceListingModalProps) {
  const { success: toastSuccess, error: toastError } = useToast();
  // Unique prefix so each visible label is programmatically tied to its field.
  const fieldId = useId();

  const [categories, setCategories] = useState<DbProductCategory[]>([]);
  const [, setLoadingCats] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Form states
  const [categorySlug, setCategorySlug] = useState("cement-aggregates");
  const [categoryId, setCategoryId] = useState("");

  // Supplier info
  const [supplierName, setSupplierName] = useState("");
  const [contactPerson, setContactPerson] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [contactWhatsapp, setContactWhatsapp] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [supplierAddress, setSupplierAddress] = useState("");
  const [supplierWebsite] = useState("");
  const [verificationLevel, setVerificationLevel] = useState<
    "unverified" | "documents_reviewed"
  >("unverified");

  // Product & pricing
  const [title, setTitle] = useState("");
  const [listingKind, setListingKind] = useState<"material" | "shop">(
    "material",
  );
  const [openingHours, setOpeningHours] = useState("");
  const [shopAddress, setShopAddress] = useState("");
  const [description, setDescription] = useState("");
  const [brand, setBrand] = useState("");
  const [price, setPrice] = useState("");
  const [compareAtPrice, setCompareAtPrice] = useState("");
  const [currency, setCurrency] = useState("");
  const [unit, setUnit] = useState("bag");
  const [condition] = useState<ProductCondition>("new");
  const [quantity, setQuantity] = useState("");
  const [minOrderQty, setMinOrderQty] = useState("");

  // Location & Fulfillment
  const [country, setCountry] = useState("");
  const [state, setState] = useState("");
  const [city, setCity] = useState("");
  const [area, setArea] = useState("");
  const [deliveryAvailable, setDeliveryAvailable] = useState(false);
  const [deliveryFee] = useState("");
  const [deliveryTerms] = useState("");
  const [pickupAvailable, setPickupAvailable] = useState(true);
  const [leadTime, setLeadTime] = useState("");

  // Media & SEO
  const [images, setImages] = useState<string[]>([]);
  const [isFeatured, setIsFeatured] = useState(false);
  const [seoIndexable, setSeoIndexable] = useState(true);
  const [seoTitle] = useState("");
  const [seoDescription] = useState("");

  useEffect(() => {
    if (!isOpen) return;
    setLoadingCats(true);
    fetchProductCategories()
      .then((cats) => {
        setCategories(cats);
        if (cats.length > 0) {
          setCategoryId(cats[0].id);
          setCategorySlug(cats[0].slug);
        }
      })
      .catch(() => {
        // Fallback to default categories
      })
      .finally(() => setLoadingCats(false));
  }, [isOpen]);

  if (!isOpen) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!supplierName.trim()) {
      toastError("Supplier name is required");
      return;
    }
    if (!contactPhone.trim()) {
      toastError("Contact phone number is required");
      return;
    }
    if (!title.trim()) {
      toastError("Listing title is required");
      return;
    }
    if (
      listingKind === "material" &&
      (!price || isNaN(parseFloat(price)) || parseFloat(price) <= 0)
    ) {
      toastError("Please enter a valid price");
      return;
    }
    if (!country) {
      toastError("Choose the country the supplier sells from");
      return;
    }
    if (!currency) {
      toastError("Choose the currency the price is quoted in");
      return;
    }
    if (listingKind === "shop" && !openingHours.trim()) {
      toastError("Say when the shop is open, so a customer knows when to come");
      return;
    }

    setSubmitting(true);
    try {
      await adminCreateSupplierListing({
        title: title.trim(),
        category_id: categoryId || undefined,
        category_slug: categorySlug,
        listing_kind: listingKind,
        business_name: listingKind === "shop" ? supplierName.trim() : undefined,
        opening_hours: openingHours.trim() || undefined,
        address: shopAddress.trim() || undefined,
        price: price ? parseFloat(price) : undefined,
        compare_at_price: compareAtPrice
          ? parseFloat(compareAtPrice)
          : undefined,
        currency,
        unit,
        condition,
        quantity:
          parseInt(quantity, 10) > 0 ? parseInt(quantity, 10) : undefined,
        brand: brand.trim() || undefined,
        description: description.trim() || undefined,
        // Supplier Details
        supplier_name: supplierName.trim(),
        contact_phone: contactPhone.trim(),
        contact_whatsapp: contactWhatsapp.trim() || contactPhone.trim(),
        contact_email: contactEmail.trim() || undefined,
        contact_person: contactPerson.trim() || undefined,
        supplier_address: supplierAddress.trim() || undefined,
        supplier_website: supplierWebsite.trim() || undefined,
        verification_level: verificationLevel,
        // Location & Fulfillment
        location_country: country,
        location_state: state.trim() || undefined,
        location_city: city.trim() || undefined,
        location_area: area.trim() || undefined,
        delivery_available: deliveryAvailable,
        delivery_fee: deliveryFee ? parseFloat(deliveryFee) : undefined,
        delivery_terms: deliveryTerms.trim() || undefined,
        pickup_available: pickupAvailable,
        min_order_qty: minOrderQty.trim() || undefined,
        lead_time: leadTime.trim() || undefined,
        // Media & SEO
        images: images.length > 0 ? images : undefined,
        is_featured: isFeatured,
        seo_indexable: seoIndexable,
        seo_title: seoTitle.trim() || undefined,
        seo_description: seoDescription.trim() || undefined,
      });

      toastSuccess(
        listingKind === "shop"
          ? "Shop published to the marketplace"
          : "Supplier listing published to the marketplace",
      );
      onSuccess?.();
      onClose();
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Failed to publish listing";
      toastError(msg);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-add-listing-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm overflow-y-auto animate-in fade-in duration-200"
    >
      <div className="relative my-8 w-full max-w-3xl rounded-2xl border border-border/80 bg-card p-6 shadow-2xl dark:border-white/10 dark:bg-card">
        {/* Close Button */}
        <button
          onClick={onClose}
          aria-label="Close dialog"
          className="absolute right-4 top-4 rounded-full p-2 text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <X className="h-5 w-5" />
        </button>

        {/* Modal Header */}
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-brand-purple">
          <Building2 className="h-4 w-4" />
          <span>Admin Marketplace Management</span>
        </div>
        <h2
          id="admin-add-listing-title"
          className="mt-1 text-2xl font-bold text-foreground dark:text-primary-foreground"
        >
          Add Supplier Listing by Category
        </h2>
        <p className="text-xs text-muted-foreground mt-0.5">
          Publish a building material supplier listing with contact details,
          location and price. Listings are public and indexable unless you turn
          indexing off.
        </p>

        {/* Form */}
        <form onSubmit={handleSubmit} className="mt-6 space-y-6">
          {/* What is being added: goods a supplier sells, or a shop a customer
              walks into. The two carry different fields, so the kind comes first. */}
          <div className="rounded-xl border border-border/60 bg-muted/20 p-4 dark:border-white/5">
            <h3 className="text-sm font-bold text-foreground flex items-center gap-1.5">
              <Building2 className="h-4 w-4 text-brand-purple" />
              <span>What is being added?</span>
            </h3>
            <div
              role="group"
              aria-label="Listing kind"
              className="mt-2 grid gap-2 sm:grid-cols-2"
            >
              {(
                [
                  {
                    value: "material",
                    label: "A material",
                    detail: "Goods with a price, sold by a supplier",
                  },
                  {
                    value: "shop",
                    label: "A shop",
                    detail:
                      "A business customers visit, with hours and a phone",
                  },
                ] as const
              ).map((option) => (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={listingKind === option.value}
                  onClick={() => setListingKind(option.value)}
                  className={`rounded-lg border px-3 py-2 text-left transition-colors ${
                    listingKind === option.value
                      ? "border-brand-purple bg-brand-purple/10"
                      : "border-border hover:bg-muted dark:border-white/10"
                  }`}
                >
                  <span className="block text-xs font-bold text-foreground">
                    {option.label}
                  </span>
                  <span className="mt-0.5 block text-[11px] text-muted-foreground">
                    {option.detail}
                  </span>
                </button>
              ))}
            </div>
            {listingKind === "shop" && (
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <div>
                  <label
                    className="text-xs font-medium text-foreground"
                    htmlFor={`${fieldId}-opening-hours`}
                  >
                    Opening hours *
                  </label>
                  <input
                    id={`${fieldId}-opening-hours`}
                    value={openingHours}
                    onChange={(e) => setOpeningHours(e.target.value)}
                    placeholder="Mon to Sat, 8am to 6pm"
                    className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-brand-purple focus:outline-none dark:border-white/10"
                  />
                </div>
                <div>
                  <label
                    className="text-xs font-medium text-foreground"
                    htmlFor={`${fieldId}-shop-address`}
                  >
                    Shop address
                  </label>
                  <input
                    id={`${fieldId}-shop-address`}
                    value={shopAddress}
                    onChange={(e) => setShopAddress(e.target.value)}
                    placeholder="12 Aba Road, Port Harcourt"
                    className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-brand-purple focus:outline-none dark:border-white/10"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Section 1: Category & Material Category */}
          <div className="rounded-xl border border-border/60 bg-muted/20 p-4 space-y-3 dark:border-white/5">
            <h3 className="text-sm font-bold text-foreground flex items-center gap-1.5">
              <Package className="h-4 w-4 text-brand-purple" />
              <span>
                {listingKind === "shop"
                  ? "1. Shop Category"
                  : "1. Material Category"}
              </span>
            </h3>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label
                  className="text-xs font-medium text-foreground"
                  htmlFor={`${fieldId}-select-category`}
                >
                  Select Category *
                </label>
                <select
                  id={`${fieldId}-select-category`}
                  aria-label="Select Category"
                  value={categorySlug}
                  onChange={(e) => {
                    const slug = e.target.value;
                    setCategorySlug(slug);
                    const match = categories.find((c) => c.slug === slug);
                    if (match) setCategoryId(match.id);
                  }}
                  className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-brand-purple focus:outline-none dark:border-white/10"
                >
                  {(categories.length > 0
                    ? categories
                    : DEFAULT_CATEGORIES
                  ).map((cat) => (
                    <option key={cat.slug} value={cat.slug}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  className="text-xs font-medium text-foreground"
                  htmlFor={`${fieldId}-brand-manufacturer`}
                >
                  Brand / Manufacturer
                </label>
                <input
                  id={`${fieldId}-brand-manufacturer`}
                  type="text"
                  placeholder="e.g. Dangote, BUA, Lafarge, Dulux"
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-brand-purple focus:outline-none dark:border-white/10"
                />
              </div>
            </div>
          </div>

          {/* Section 2: Supplier & Contact Info */}
          <div className="rounded-xl border border-border/60 bg-muted/20 p-4 space-y-3 dark:border-white/5">
            <h3 className="text-sm font-bold text-foreground flex items-center gap-1.5">
              <Building2 className="h-4 w-4 text-emerald-500" />
              <span>2. Building Material Supplier & Contact Details</span>
            </h3>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label
                  className="text-xs font-medium text-foreground"
                  htmlFor={`${fieldId}-supplier-company-name`}
                >
                  Supplier / Company Name *
                </label>
                <input
                  id={`${fieldId}-supplier-company-name`}
                  type="text"
                  required
                  placeholder="e.g. Dangote Direct Supply Depot"
                  value={supplierName}
                  onChange={(e) => setSupplierName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-brand-purple focus:outline-none dark:border-white/10"
                />
              </div>

              <div>
                <label
                  className="text-xs font-medium text-foreground"
                  htmlFor={`${fieldId}-contact-person-sales-rep`}
                >
                  Contact Person / Sales Rep
                </label>
                <input
                  id={`${fieldId}-contact-person-sales-rep`}
                  type="text"
                  placeholder="e.g. Alhaji Ibrahim"
                  value={contactPerson}
                  onChange={(e) => setContactPerson(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-brand-purple focus:outline-none dark:border-white/10"
                />
              </div>

              <div>
                <label
                  className="text-xs font-medium text-foreground"
                  htmlFor={`${fieldId}-contact-phone-number`}
                >
                  Contact Phone Number *
                </label>
                <input
                  id={`${fieldId}-contact-phone-number`}
                  type="tel"
                  required
                  placeholder="e.g. +234 803 123 4567"
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-brand-purple focus:outline-none dark:border-white/10"
                />
              </div>

              <div>
                <label
                  className="text-xs font-medium text-foreground"
                  htmlFor={`${fieldId}-whatsapp-number-for-instant-quotes`}
                >
                  WhatsApp Number (for instant quotes)
                </label>
                <input
                  id={`${fieldId}-whatsapp-number-for-instant-quotes`}
                  type="tel"
                  placeholder="e.g. +234 803 123 4567"
                  value={contactWhatsapp}
                  onChange={(e) => setContactWhatsapp(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-brand-purple focus:outline-none dark:border-white/10"
                />
              </div>

              <div>
                <label
                  className="text-xs font-medium text-foreground"
                  htmlFor={`${fieldId}-contact-email`}
                >
                  Contact Email
                </label>
                <input
                  id={`${fieldId}-contact-email`}
                  type="email"
                  placeholder="sales@supplier.com"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-brand-purple focus:outline-none dark:border-white/10"
                />
              </div>

              <div>
                <label
                  className="text-xs font-medium text-foreground"
                  htmlFor={`${fieldId}-verification-status`}
                >
                  Verification status
                </label>
                <select
                  id={`${fieldId}-verification-status`}
                  aria-label="Verification status"
                  value={verificationLevel}
                  onChange={(e) =>
                    setVerificationLevel(
                      e.target.value === "documents_reviewed"
                        ? "documents_reviewed"
                        : "unverified",
                    )
                  }
                  className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-brand-purple focus:outline-none dark:border-white/10"
                >
                  <option value="unverified">Not verified (no badge)</option>
                  <option value="documents_reviewed">
                    I reviewed this supplier's documents (shows badge)
                  </option>
                </select>
              </div>

              <div className="sm:col-span-2">
                <label
                  className="text-xs font-medium text-foreground"
                  htmlFor={`${fieldId}-depot-yard-physical-address`}
                >
                  Depot / Yard Physical Address *
                </label>
                <input
                  id={`${fieldId}-depot-yard-physical-address`}
                  type="text"
                  required
                  placeholder="e.g. Plot 14 Idu Industrial Estate, Off Airport Road, Abuja"
                  value={supplierAddress}
                  onChange={(e) => setSupplierAddress(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-brand-purple focus:outline-none dark:border-white/10"
                />
              </div>
            </div>
          </div>

          {/* Section 3: Product Listing Details & Pricing */}
          <div className="rounded-xl border border-border/60 bg-muted/20 p-4 space-y-3 dark:border-white/5">
            <h3 className="text-sm font-bold text-foreground flex items-center gap-1.5">
              <DollarSign className="h-4 w-4 text-amber-500" />
              <span>3. Listing Title, Specifications & Pricing</span>
            </h3>

            <div>
              <label
                className="text-xs font-medium text-foreground"
                htmlFor={`${fieldId}-listing-title-headline`}
              >
                Listing Title / Headline *
              </label>
              <input
                id={`${fieldId}-listing-title-headline`}
                type="text"
                required
                placeholder="e.g. Dangote 3X 42.5R Portland Cement (50kg Bag) - Bulk & Site Delivery"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-brand-purple focus:outline-none dark:border-white/10"
              />
            </div>

            <div>
              <label
                className="text-xs font-medium text-foreground"
                htmlFor={`${fieldId}-description-specifications`}
              >
                Description / Specifications
              </label>
              <textarea
                id={`${fieldId}-description-specifications`}
                rows={3}
                placeholder="Provide detailed supply terms, grade specifications, minimum orders, test certificates, and site offloading notes..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-brand-purple focus:outline-none dark:border-white/10"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label
                  className="text-xs font-medium text-foreground"
                  htmlFor={`${fieldId}-price`}
                >
                  Price *
                </label>
                <input
                  id={`${fieldId}-price`}
                  type="number"
                  required
                  step="any"
                  min="0.01"
                  placeholder="e.g. 10500"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-brand-purple focus:outline-none dark:border-white/10"
                />
              </div>

              <div>
                <label
                  className="text-xs font-medium text-foreground"
                  htmlFor={`${fieldId}-currency`}
                >
                  Currency
                </label>
                <select
                  id={`${fieldId}-currency`}
                  aria-label="Currency"
                  value={currency}
                  disabled={!country}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-brand-purple focus:outline-none dark:border-white/10"
                >
                  <option value="" disabled>
                    {country ? "Select currency" : "Choose a country first"}
                  </option>
                  {currencyOptionsFor(country).map((code) => (
                    <option key={code} value={code}>
                      {code}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  className="text-xs font-medium text-foreground"
                  htmlFor={`${fieldId}-pricing-unit`}
                >
                  Pricing Unit
                </label>
                <select
                  id={`${fieldId}-pricing-unit`}
                  aria-label="Pricing Unit"
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-brand-purple focus:outline-none dark:border-white/10"
                >
                  {UNIT_OPTIONS.map((u) => (
                    <option key={u} value={u}>
                      per {u}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  className="text-xs font-medium text-foreground"
                  htmlFor={`${fieldId}-compare-at-price-discount`}
                >
                  Compare-At Price (Discount)
                </label>
                <input
                  id={`${fieldId}-compare-at-price-discount`}
                  type="number"
                  step="any"
                  placeholder="e.g. 12000"
                  value={compareAtPrice}
                  onChange={(e) => setCompareAtPrice(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-brand-purple focus:outline-none dark:border-white/10"
                />
              </div>

              <div>
                <label
                  className="text-xs font-medium text-foreground"
                  htmlFor={`${fieldId}-minimum-order-moq`}
                >
                  Minimum Order (MOQ)
                </label>
                <input
                  id={`${fieldId}-minimum-order-moq`}
                  type="text"
                  placeholder="e.g. 50 bags, 1 tonne"
                  value={minOrderQty}
                  onChange={(e) => setMinOrderQty(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-brand-purple focus:outline-none dark:border-white/10"
                />
              </div>

              <div>
                <label
                  className="text-xs font-medium text-foreground"
                  htmlFor={`${fieldId}-in-stock-quantity`}
                >
                  In-Stock Quantity
                </label>
                <input
                  id={`${fieldId}-in-stock-quantity`}
                  type="number"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-brand-purple focus:outline-none dark:border-white/10"
                />
              </div>
            </div>
          </div>

          {/* Section 4: Location & Delivery Logistics */}
          <div className="rounded-xl border border-border/60 bg-muted/20 p-4 space-y-3 dark:border-white/5">
            <h3 className="text-sm font-bold text-foreground flex items-center gap-1.5">
              <MapPin className="h-4 w-4 text-red-500" />
              <span>4. Location & Fulfillment Coverage</span>
            </h3>

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label
                  className="text-xs font-medium text-foreground"
                  htmlFor={`${fieldId}-country`}
                >
                  Country
                </label>
                <select
                  id={`${fieldId}-country`}
                  aria-label="Country"
                  value={country}
                  onChange={(e) => {
                    const next = e.target.value;
                    setCountry(next);
                    // Default to the country's own currency; the admin can
                    // still pick USD or EUR if the supplier quotes in those.
                    setCurrency(next ? getCountryCurrency(next) : "");
                  }}
                  className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-brand-purple focus:outline-none dark:border-white/10"
                >
                  <option value="" disabled>
                    Select country
                  </option>
                  {COUNTRY_OPTIONS.map((grp) => (
                    <optgroup key={grp.group} label={grp.group}>
                      {grp.countries.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.name}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </div>

              <div>
                <label
                  className="text-xs font-medium text-foreground"
                  htmlFor={`${fieldId}-state-region`}
                >
                  State / Region
                </label>
                <input
                  id={`${fieldId}-state-region`}
                  type="text"
                  placeholder="e.g. FCT Abuja, Lagos, Rivers"
                  value={state}
                  onChange={(e) => setState(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-brand-purple focus:outline-none dark:border-white/10"
                />
              </div>

              <div>
                <label
                  className="text-xs font-medium text-foreground"
                  htmlFor={`${fieldId}-city`}
                >
                  City
                </label>
                <input
                  id={`${fieldId}-city`}
                  type="text"
                  placeholder="e.g. Abuja, Ikeja, Port Harcourt"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-brand-purple focus:outline-none dark:border-white/10"
                />
              </div>

              <div className="sm:col-span-2">
                <label
                  className="text-xs font-medium text-foreground"
                  htmlFor={`${fieldId}-area-neighborhood`}
                >
                  Area / Neighborhood
                </label>
                <input
                  id={`${fieldId}-area-neighborhood`}
                  type="text"
                  placeholder="e.g. Idu Industrial Layout, Jabi, Lekki Phase 1"
                  value={area}
                  onChange={(e) => setArea(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-brand-purple focus:outline-none dark:border-white/10"
                />
              </div>

              <div>
                <label
                  className="text-xs font-medium text-foreground"
                  htmlFor={`${fieldId}-fulfillment-lead-time`}
                >
                  Fulfillment Lead Time
                </label>
                <input
                  id={`${fieldId}-fulfillment-lead-time`}
                  type="text"
                  placeholder="e.g. Immediate / 24-48 hrs"
                  value={leadTime}
                  onChange={(e) => setLeadTime(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-brand-purple focus:outline-none dark:border-white/10"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-6 pt-2">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-foreground cursor-pointer">
                <input
                  type="checkbox"
                  checked={deliveryAvailable}
                  onChange={(e) => setDeliveryAvailable(e.target.checked)}
                  className="rounded border-border text-brand-purple focus:ring-brand-purple"
                />
                <span>Site Delivery Available</span>
              </label>

              <label className="inline-flex items-center gap-2 text-xs font-medium text-foreground cursor-pointer">
                <input
                  type="checkbox"
                  checked={pickupAvailable}
                  onChange={(e) => setPickupAvailable(e.target.checked)}
                  className="rounded border-border text-brand-purple focus:ring-brand-purple"
                />
                <span>Depot Yard Pickup Available</span>
              </label>
            </div>
          </div>

          {/* Section 5: Media & Search Engine Visibility */}
          <div className="rounded-xl border border-border/60 bg-muted/20 p-4 space-y-3 dark:border-white/5">
            <h3 className="text-sm font-bold text-foreground flex items-center gap-1.5">
              <Globe className="h-4 w-4 text-blue-500" />
              <span>5. Photographs & Fulfilment</span>
            </h3>

            <ImageUploadField
              value={images}
              onChange={setImages}
              max={4}
              label="Listing photographs"
              hint="Upload from this device, pick one already in the marketplace gallery, or paste a link. Leave empty and FRELUX renders a category illustration instead."
              folder="admin"
            />

            <div className="flex flex-wrap items-center gap-6 pt-2">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-foreground cursor-pointer">
                <input
                  type="checkbox"
                  checked={deliveryAvailable}
                  onChange={(e) => setDeliveryAvailable(e.target.checked)}
                  className="rounded border-border text-brand-purple focus:ring-brand-purple"
                />
                <span>Site Delivery Available</span>
              </label>

              <label className="inline-flex items-center gap-2 text-xs font-medium text-foreground cursor-pointer">
                <input
                  type="checkbox"
                  checked={pickupAvailable}
                  onChange={(e) => setPickupAvailable(e.target.checked)}
                  className="rounded border-border text-brand-purple focus:ring-brand-purple"
                />
                <span>Depot Yard Pickup Available</span>
              </label>
            </div>
          </div>

          {/* Section 5: Media & Search Engine Visibility */}
          <div className="rounded-xl border border-border/60 bg-muted/20 p-4 space-y-3 dark:border-white/5">
            <h3 className="text-sm font-bold text-foreground flex items-center gap-1.5">
              <Globe className="h-4 w-4 text-blue-500" />
              <span>6. Search Engine Visibility</span>
            </h3>

            <div className="flex flex-wrap items-center gap-6 pt-2">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-foreground cursor-pointer">
                <input
                  type="checkbox"
                  checked={deliveryAvailable}
                  onChange={(e) => setDeliveryAvailable(e.target.checked)}
                  className="rounded border-border text-brand-purple focus:ring-brand-purple"
                />
                <span>Site Delivery Available</span>
              </label>

              <label className="inline-flex items-center gap-2 text-xs font-medium text-foreground cursor-pointer">
                <input
                  type="checkbox"
                  checked={pickupAvailable}
                  onChange={(e) => setPickupAvailable(e.target.checked)}
                  className="rounded border-border text-brand-purple focus:ring-brand-purple"
                />
                <span>Depot Yard Pickup Available</span>
              </label>
            </div>
          </div>

          {/* Section 5: Media & Search Engine Visibility */}
          <div className="rounded-xl border border-border/60 bg-muted/20 p-4 space-y-3 dark:border-white/5">
            <h3 className="text-sm font-bold text-foreground flex items-center gap-1.5">
              <Globe className="h-4 w-4 text-blue-500" />
              <span>5. Media & Search Engine Prerendering</span>
            </h3>

            <ImageUploadField
              value={images}
              onChange={setImages}
              max={4}
              label="Listing photographs"
              hint="Upload from this device, pick one already in the marketplace gallery, or paste a link. Leave empty and FRELUX renders a category illustration instead."
              folder="admin"
            />

            <div className="flex flex-wrap items-center gap-6 pt-2">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-foreground cursor-pointer">
                <input
                  type="checkbox"
                  checked={deliveryAvailable}
                  onChange={(e) => setDeliveryAvailable(e.target.checked)}
                  className="rounded border-border text-brand-purple focus:ring-brand-purple"
                />
                <span>Site Delivery Available</span>
              </label>

              <label className="inline-flex items-center gap-2 text-xs font-medium text-foreground cursor-pointer">
                <input
                  type="checkbox"
                  checked={pickupAvailable}
                  onChange={(e) => setPickupAvailable(e.target.checked)}
                  className="rounded border-border text-brand-purple focus:ring-brand-purple"
                />
                <span>Depot Yard Pickup Available</span>
              </label>
            </div>
          </div>

          {/* Section 5: Media & Search Engine Visibility */}
          <div className="rounded-xl border border-border/60 bg-muted/20 p-4 space-y-3 dark:border-white/5">
            <h3 className="text-sm font-bold text-foreground flex items-center gap-1.5">
              <Globe className="h-4 w-4 text-blue-500" />
              <span>5. Media & Search Engine Prerendering</span>
            </h3>

            <div className="flex flex-wrap items-center gap-6 pt-2">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-foreground cursor-pointer">
                <input
                  type="checkbox"
                  checked={isFeatured}
                  onChange={(e) => setIsFeatured(e.target.checked)}
                  className="rounded border-border text-brand-purple focus:ring-brand-purple"
                />
                <span>Featured on Marketplace Homepage</span>
              </label>

              <label className="inline-flex items-center gap-2 text-xs font-medium text-foreground cursor-pointer">
                <input
                  type="checkbox"
                  checked={seoIndexable}
                  onChange={(e) => setSeoIndexable(e.target.checked)}
                  className="rounded border-border text-brand-purple focus:ring-brand-purple"
                />
                <span>Prerender & Index on Search Engines (Google/Bing)</span>
              </label>
            </div>
          </div>

          {/* Modal Actions */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-border">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-xl border border-border px-4 py-2.5 text-sm font-medium text-foreground hover:bg-muted"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-xl bg-brand-purple px-5 py-2.5 text-sm font-semibold text-white shadow-md transition hover:bg-brand-purple/90 disabled:opacity-50"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Publishing Listing...</span>
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4" />
                  <span>Publish Listing to Marketplace</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
