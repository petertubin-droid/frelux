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
  Store,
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

type FieldKey =
  | "supplier-name"
  | "opening-hours"
  | "contact-phone"
  | "title"
  | "price"
  | "country"
  | "currency";

/** One tap fills the most common opening hours; the admin can still edit them. */
const OPENING_HOURS_PRESETS = [
  "Mon to Sat, 8am to 6pm",
  "Mon to Fri, 8am to 5pm",
  "Mon to Sun, 8am to 8pm",
  "Open 24 hours",
];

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
  const [errors, setErrors] = useState<Partial<Record<FieldKey, string>>>({});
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

  const isShop = listingKind === "shop";

  /** Shows the problem under its own field and brings that field into view. */
  function flag(field: FieldKey, message: string) {
    setErrors({ [field]: message });
    toastError(message);
    // Wait for the error to render, then move the admin to the field.
    window.setTimeout(() => {
      const el = document.getElementById(`${fieldId}-${field}`);
      el?.scrollIntoView?.({ block: "center", behavior: "smooth" });
      (el as HTMLInputElement | null)?.focus?.();
    }, 0);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrors({});
    if (!supplierName.trim()) {
      flag(
        "supplier-name",
        isShop ? "Shop name is required" : "Supplier name is required",
      );
      return;
    }
    if (isShop && !openingHours.trim()) {
      flag(
        "opening-hours",
        "Say when the shop is open, so a customer knows when to come",
      );
      return;
    }
    if (!contactPhone.trim()) {
      flag("contact-phone", "Contact phone number is required");
      return;
    }
    if (!title.trim()) {
      flag("title", "Listing title is required");
      return;
    }
    if (
      !isShop &&
      (!price || isNaN(parseFloat(price)) || parseFloat(price) <= 0)
    ) {
      flag("price", "Please enter a valid price");
      return;
    }
    if (!country) {
      flag("country", "Choose the country the supplier sells from");
      return;
    }
    if (!currency) {
      flag("currency", "Choose the currency the price is quoted in");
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
        opening_hours: isShop ? openingHours.trim() || undefined : undefined,
        address: isShop ? supplierAddress.trim() || undefined : undefined,
        // A shop sells many things, so it carries no single price.
        price: !isShop && price ? parseFloat(price) : undefined,
        compare_at_price:
          !isShop && compareAtPrice ? parseFloat(compareAtPrice) : undefined,
        currency,
        unit,
        condition,
        quantity:
          !isShop && parseInt(quantity, 10) > 0
            ? parseInt(quantity, 10)
            : undefined,
        brand: !isShop ? brand.trim() || undefined : undefined,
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
        min_order_qty: !isShop ? minOrderQty.trim() || undefined : undefined,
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
      // items-start + my-auto, not items-center: a centred window taller than
      // the screen is pushed above the top edge, where it cannot be scrolled
      // to. That hid the shop/material choice and the opening-hours field.
      className="fixed inset-0 z-50 flex items-start justify-center p-4 bg-black/70 backdrop-blur-sm overflow-y-auto animate-in fade-in duration-200"
      data-testid="admin-add-listing-backdrop"
    >
      <div className="relative my-auto w-full max-w-3xl rounded-2xl border border-border/80 bg-card p-6 shadow-2xl dark:border-white/10 dark:bg-card">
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
          {isShop ? "Add a Shop to the Marketplace" : "Add a Material Listing"}
        </h2>
        <p className="text-xs text-muted-foreground mt-0.5">
          {isShop
            ? "A shop, depot or showroom customers visit or call. It has a name, opening hours, a phone and an address, and no single price."
            : "Goods a supplier sells by quantity, with a price, contact details and location."}{" "}
          Listings are public and indexable unless you turn indexing off.
        </p>

        {/* Form */}
        <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-6">
          {/* What is being added: goods a supplier sells, or a shop a customer
              walks into. The two carry different fields, so the kind comes first. */}
          <div className={SECTION}>
            <h3 className={HEADING}>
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
                    Icon: Package,
                  },
                  {
                    value: "shop",
                    label: "A shop",
                    detail:
                      "A business customers visit, with hours and a phone",
                    Icon: Store,
                  },
                ] as const
              ).map(({ value, label, detail, Icon }) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={listingKind === value}
                  onClick={() => {
                    setListingKind(value);
                    setErrors({});
                  }}
                  className={`rounded-lg border px-3 py-2 text-left transition-colors ${
                    listingKind === value
                      ? "border-brand-purple bg-brand-purple/10"
                      : "border-border hover:bg-muted dark:border-white/10"
                  }`}
                >
                  <span className="flex items-center gap-1.5 text-xs font-bold text-foreground">
                    <Icon aria-hidden="true" className="h-3.5 w-3.5" />
                    {label}
                  </span>
                  <span className="mt-0.5 block text-[11px] text-muted-foreground">
                    {detail}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Section 1: Category */}
          <div className={`${SECTION} space-y-3`}>
            <h3 className={HEADING}>
              <Package className="h-4 w-4 text-brand-purple" />
              <span>{isShop ? "1. What the shop sells" : "1. Material Category"}</span>
            </h3>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className={LABEL} htmlFor={`${fieldId}-select-category`}>
                  {isShop ? "Main category *" : "Select Category *"}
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
                  className={INPUT}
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

              {!isShop && (
                <div>
                  <label
                    className={LABEL}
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
                    className={INPUT}
                  />
                </div>
              )}
            </div>
          </div>

          {/* Section 2: Who sells it, and how to reach them */}
          <div className={`${SECTION} space-y-3`}>
            <h3 className={HEADING}>
              {isShop ? (
                <Store className="h-4 w-4 text-emerald-500" />
              ) : (
                <Building2 className="h-4 w-4 text-emerald-500" />
              )}
              <span>
                {isShop
                  ? "2. Shop Details, Opening Hours & Contact"
                  : "2. Supplier & Contact Details"}
              </span>
            </h3>

            <div className="grid gap-3 sm:grid-cols-2">
              <TextField
                id={`${fieldId}-supplier-name`}
                label={isShop ? "Shop name *" : "Supplier / Company Name *"}
                placeholder={
                  isShop
                    ? "e.g. Eze Building Materials, Ogba"
                    : "e.g. Dangote Direct Supply Depot"
                }
                value={supplierName}
                onChange={setSupplierName}
                error={errors["supplier-name"]}
              />

              {isShop ? (
                <div className="sm:col-span-2">
                  <TextField
                    id={`${fieldId}-opening-hours`}
                    label="Opening hours *"
                    placeholder="Mon to Sat, 8am to 6pm"
                    value={openingHours}
                    onChange={setOpeningHours}
                    error={errors["opening-hours"]}
                  />
                  <div
                    className="mt-1.5 flex flex-wrap gap-1.5"
                    aria-label="Common opening hours"
                  >
                    {OPENING_HOURS_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => {
                          setOpeningHours(preset);
                          setErrors((prev) => ({
                            ...prev,
                            "opening-hours": undefined,
                          }));
                        }}
                        className={`rounded-full border px-2.5 py-1 text-[11px] transition-colors ${
                          openingHours === preset
                            ? "border-brand-purple bg-brand-purple/10 text-foreground"
                            : "border-border text-muted-foreground hover:bg-muted dark:border-white/10"
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <TextField
                  id={`${fieldId}-contact-person-sales-rep`}
                  label="Contact Person / Sales Rep"
                  placeholder="e.g. Alhaji Ibrahim"
                  value={contactPerson}
                  onChange={setContactPerson}
                />
              )}

              <TextField
                id={`${fieldId}-contact-phone`}
                type="tel"
                label={isShop ? "Shop phone number *" : "Contact Phone Number *"}
                placeholder="e.g. +234 803 123 4567"
                value={contactPhone}
                onChange={setContactPhone}
                error={errors["contact-phone"]}
              />

              <TextField
                id={`${fieldId}-whatsapp-number-for-instant-quotes`}
                type="tel"
                label="WhatsApp Number (for instant quotes)"
                placeholder="e.g. +234 803 123 4567"
                value={contactWhatsapp}
                onChange={setContactWhatsapp}
              />

              <TextField
                id={`${fieldId}-contact-email`}
                type="email"
                label="Contact Email"
                placeholder={isShop ? "hello@shop.com" : "sales@supplier.com"}
                value={contactEmail}
                onChange={setContactEmail}
              />

              <div>
                <label
                  className={LABEL}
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
                  className={INPUT}
                >
                  <option value="unverified">Not verified (no badge)</option>
                  <option value="documents_reviewed">
                    {isShop
                      ? "I reviewed this shop's documents (shows badge)"
                      : "I reviewed this supplier's documents (shows badge)"}
                  </option>
                </select>
              </div>

              {isShop && (
                <TextField
                  id={`${fieldId}-contact-person-sales-rep`}
                  label="Contact person"
                  placeholder="e.g. Mrs Eze"
                  value={contactPerson}
                  onChange={setContactPerson}
                />
              )}

              <div className="sm:col-span-2">
                <TextField
                  id={`${fieldId}-depot-yard-physical-address`}
                  label={isShop ? "Shop address" : "Depot / Yard Physical Address"}
                  placeholder={
                    isShop
                      ? "e.g. 12 Aba Road, Port Harcourt"
                      : "e.g. Plot 14 Idu Industrial Estate, Off Airport Road, Abuja"
                  }
                  value={supplierAddress}
                  onChange={setSupplierAddress}
                />
              </div>
            </div>
          </div>

          {/* Section 3: What the buyer sees */}
          <div className={`${SECTION} space-y-3`}>
            <h3 className={HEADING}>
              <DollarSign className="h-4 w-4 text-amber-500" />
              <span>
                {isShop
                  ? "3. Listing Headline & Description"
                  : "3. Listing Title, Specifications & Pricing"}
              </span>
            </h3>

            <TextField
              id={`${fieldId}-title`}
              label={isShop ? "Listing headline *" : "Listing Title / Headline *"}
              placeholder={
                isShop
                  ? "e.g. Eze Building Materials: tiles, paint and plumbing, Ogba"
                  : "e.g. Dangote 3X 42.5R Portland Cement (50kg Bag) - Bulk & Site Delivery"
              }
              value={title}
              onChange={setTitle}
              error={errors.title}
            />

            <div>
              <label
                className={LABEL}
                htmlFor={`${fieldId}-description-specifications`}
              >
                {isShop ? "What the shop offers" : "Description / Specifications"}
              </label>
              <textarea
                id={`${fieldId}-description-specifications`}
                rows={3}
                placeholder={
                  isShop
                    ? "Brands stocked, services such as delivery, cutting or installation, parking..."
                    : "Provide detailed supply terms, grade specifications, minimum orders, test certificates, and site offloading notes..."
                }
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className={INPUT}
              />
            </div>

            {isShop ? (
              <p className="text-[11px] text-muted-foreground">
                Shops show as "Price on request", so no price is needed.
              </p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-3">
                <TextField
                  id={`${fieldId}-price`}
                  type="number"
                  label="Price *"
                  placeholder="e.g. 10500"
                  value={price}
                  onChange={setPrice}
                  error={errors.price}
                  inputProps={{ step: "any", min: "0.01" }}
                />

                <div>
                  <label className={LABEL} htmlFor={`${fieldId}-currency`}>
                    Currency
                  </label>
                  <select
                    id={`${fieldId}-currency`}
                    aria-label="Currency"
                    value={currency}
                    disabled={!country}
                    onChange={(e) => setCurrency(e.target.value)}
                    className={INPUT}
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
                  <FieldError message={errors.currency} />
                </div>

                <div>
                  <label className={LABEL} htmlFor={`${fieldId}-pricing-unit`}>
                    Pricing Unit
                  </label>
                  <select
                    id={`${fieldId}-pricing-unit`}
                    aria-label="Pricing Unit"
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    className={INPUT}
                  >
                    {UNIT_OPTIONS.map((u) => (
                      <option key={u} value={u}>
                        per {u}
                      </option>
                    ))}
                  </select>
                </div>

                <TextField
                  id={`${fieldId}-compare-at-price-discount`}
                  type="number"
                  label="Compare-At Price (Discount)"
                  placeholder="e.g. 12000"
                  value={compareAtPrice}
                  onChange={setCompareAtPrice}
                  inputProps={{ step: "any" }}
                />

                <TextField
                  id={`${fieldId}-minimum-order-moq`}
                  label="Minimum Order (MOQ)"
                  placeholder="e.g. 50 bags, 1 tonne"
                  value={minOrderQty}
                  onChange={setMinOrderQty}
                />

                <TextField
                  id={`${fieldId}-in-stock-quantity`}
                  type="number"
                  label="In-Stock Quantity"
                  value={quantity}
                  onChange={setQuantity}
                />
              </div>
            )}
          </div>

          {/* Section 4: Location & fulfilment */}
          <div className={`${SECTION} space-y-3`}>
            <h3 className={HEADING}>
              <MapPin className="h-4 w-4 text-red-500" />
              <span>
                {isShop ? "4. Location & Services" : "4. Location & Fulfillment Coverage"}
              </span>
            </h3>

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className={LABEL} htmlFor={`${fieldId}-country`}>
                  Country *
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
                    setErrors((prev) => ({
                      ...prev,
                      country: undefined,
                      currency: undefined,
                    }));
                  }}
                  className={INPUT}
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
                <FieldError message={errors.country} />
              </div>

              <TextField
                id={`${fieldId}-state-region`}
                label="State / Region"
                placeholder="e.g. FCT Abuja, Lagos, Rivers"
                value={state}
                onChange={setState}
              />

              <TextField
                id={`${fieldId}-city`}
                label="City"
                placeholder="e.g. Abuja, Ikeja, Port Harcourt"
                value={city}
                onChange={setCity}
              />

              <div className="sm:col-span-2">
                <TextField
                  id={`${fieldId}-area-neighborhood`}
                  label="Area / Neighborhood"
                  placeholder="e.g. Idu Industrial Layout, Jabi, Lekki Phase 1"
                  value={area}
                  onChange={setArea}
                />
              </div>

              {!isShop && (
                <TextField
                  id={`${fieldId}-fulfillment-lead-time`}
                  label="Fulfillment Lead Time"
                  placeholder="e.g. Immediate / 24-48 hrs"
                  value={leadTime}
                  onChange={setLeadTime}
                />
              )}
            </div>

            <div className="flex flex-wrap items-center gap-6 pt-2">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-foreground cursor-pointer">
                <input
                  type="checkbox"
                  checked={deliveryAvailable}
                  onChange={(e) => setDeliveryAvailable(e.target.checked)}
                  className="rounded border-border text-brand-purple focus:ring-brand-purple"
                />
                <span>{isShop ? "Delivers to site" : "Site Delivery Available"}</span>
              </label>

              <label className="inline-flex items-center gap-2 text-xs font-medium text-foreground cursor-pointer">
                <input
                  type="checkbox"
                  checked={pickupAvailable}
                  onChange={(e) => setPickupAvailable(e.target.checked)}
                  className="rounded border-border text-brand-purple focus:ring-brand-purple"
                />
                <span>{isShop ? "Walk-in customers welcome" : "Depot Yard Pickup Available"}</span>
              </label>
            </div>
          </div>

          {/* Section 5: Photographs and search visibility */}
          <div className={`${SECTION} space-y-3`}>
            <h3 className={HEADING}>
              <Globe className="h-4 w-4 text-blue-500" />
              <span>5. Photographs & Search Engine Visibility</span>
            </h3>

            <ImageUploadField
              value={images}
              onChange={setImages}
              max={4}
              label={isShop ? "Storefront photographs" : "Listing photographs"}
              hint="Upload from this device, pick one already in the marketplace gallery, or paste a link. Leave empty and FRELUX renders a category illustration instead."
              folder={isShop ? "shops" : "admin"}
            />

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
                  <span>{isShop ? "Publishing Shop..." : "Publishing Listing..."}</span>
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4" />
                  <span>{isShop ? "Publish Shop to Marketplace" : "Publish Listing to Marketplace"}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

const SECTION =
  "rounded-xl border border-border/60 bg-muted/20 p-4 dark:border-white/5";
const HEADING = "text-sm font-bold text-foreground flex items-center gap-1.5";
const LABEL = "text-xs font-medium text-foreground";
const INPUT =
  "mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-brand-purple focus:outline-none dark:border-white/10";

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="mt-1 text-[11px] font-medium text-red-500">
      {message}
    </p>
  );
}

function TextField({
  id,
  label,
  value,
  onChange,
  placeholder,
  type = "text",
  error,
  inputProps,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  type?: string;
  error?: string;
  inputProps?: React.InputHTMLAttributes<HTMLInputElement>;
}) {
  return (
    <div>
      <label className={LABEL} htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        type={type}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        className={`${INPUT} ${error ? "border-red-500 focus:border-red-500" : ""}`}
        {...inputProps}
      />
      {error ? (
        <p
          id={`${id}-error`}
          role="alert"
          className="mt-1 text-[11px] font-medium text-red-500"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}
