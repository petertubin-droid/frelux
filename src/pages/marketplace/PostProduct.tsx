import { useState, useEffect, useRef } from "react";
import {
  getRegions,
  NIGERIA_STATES as NIGERIAN_STATES,
} from "@/lib/international/regions";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Loader2, Send, Plus, Store, X } from "lucide-react";
import { supabase } from "@/lib/supabase";
import {
  createProduct,
  fetchProductCategories,
} from "@/lib/marketplace-products";
import ImageUploadField from "@/components/marketplace/ImageUploadField";
import LocationPicker from "@/components/ui/LocationPicker";
import { useLocation } from "@/lib/location";
import type {
  DbProductCategory,
  ProductCondition,
} from "@/types/marketplace-products";
import { useSeo } from "@/lib/seo";
import {
  checkCompareAtPrice,
  checkDeliveryFee,
  checkListingPrice,
  checkQuantity,
  createSubmitLock,
} from "@/lib/marketplace/listing-rules";
import { getSafeError } from "@/lib/safeError";
import { Button } from "@/components/ui/shadcn/button";
import {
  APPROVED_MARKET_CODES,
  COUNTRY_OPTIONS,
} from "@/lib/international/countries";
import { toE164 } from "@/lib/phone/msisdn";
import { useMarket } from "@/lib/international/market-context";
import { getCurrencySymbol } from "@/lib/international/currency-format";
import { useLanguage } from "@/lib/i18n";
import PageHeader from "@/components/ui/PageHeader";
import Container from "@/components/ui/Container";

const CONDITIONS: { value: ProductCondition; label: string }[] = [
  { value: "new", label: "New" },
  { value: "like_new", label: "Like New" },
  { value: "good", label: "Good" },
  { value: "fair", label: "Fair" },
];

export default function PostProduct() {
  const { t: tr } = useLanguage();
  // Prices are entered in the visitor's market currency (NG visitors
  // still see ₦ — zero behavior change for the reference market).
  const { market } = useMarket();
  const priceSymbol = getCurrencySymbol(market.currencyCode) ?? "";
  useSeo({
    description: "FRELUX marketplace",
    title: "Post a Product, FRELUX Marketplace",
    canonicalPath: "/marketplace/products/post",
  });
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [compareAtPrice, setCompareAtPrice] = useState("");
  const [negotiable, setNegotiable] = useState(false);
  const [condition, setCondition] = useState<ProductCondition>("new");
  const [quantity, setQuantity] = useState("1");
  const [unit, setUnit] = useState("");
  const [brand, setBrand] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [state, setState] = useState("");
  // The listing opens in the visitor's own market (a US seller is not filed
  // under Nigeria) and follows the market until the seller picks a country.
  const marketCountry = APPROVED_MARKET_CODES.includes(market.marketCode)
    ? market.marketCode
    : "OTHER";
  const [country, setCountry] = useState(marketCountry);
  const countryChosen = useRef(false);
  const [city, setCity] = useState("");
  const [area, setArea] = useState("");
  const [deliveryAvailable, setDeliveryAvailable] = useState(false);
  const [deliveryFee, setDeliveryFee] = useState("");
  const [pickupAvailable, setPickupAvailable] = useState(true);
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState("");
  const [images, setImages] = useState<string[]>([]);
  // A material has a price and a quantity. A shop is a business a customer
  // visits: it has opening hours and a phone number, and no single price.
  // A link can open the form straight on the shop side, so a shop owner is not
  // asked to find the switch.
  const [listingKind, setListingKind] = useState<"material" | "shop">(
    searchParams.get("kind") === "shop" ? "shop" : "material",
  );
  const [businessName, setBusinessName] = useState("");
  const [openingHours, setOpeningHours] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [address, setAddress] = useState("");
  const [submitting, setSubmitting] = useState(false);
  // The button's disabled attribute only lands after a re-render, so the lock
  // is what actually stops a fast second click publishing the same product.
  const submitLock = useRef(createSubmitLock());
  const [error, setError] = useState("");
  const [categories, setCategories] = useState<DbProductCategory[]>([]);
  const [userLocation, setUserLocation] =
    useState<ReturnType<typeof useLocation>["location"]>(null);

  useEffect(() => {
    fetchProductCategories()
      .then(setCategories)
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (countryChosen.current || country === marketCountry) return;
    setCountry(marketCountry);
    setState("");
  }, [marketCountry]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    // A location picked in another country moves the listing there, with
    // that place's region; otherwise it only fills the boxes left empty.
    const picked = userLocation?.country?.toUpperCase();
    if (picked && APPROVED_MARKET_CODES.includes(picked) && picked !== country) {
      countryChosen.current = true;
      setCountry(picked);
      setState(userLocation?.state ?? "");
      if (userLocation?.city) setCity(userLocation.city);
      return;
    }
    if (userLocation?.state && !state) setState(userLocation.state);
    if (userLocation?.city && !city) setCity(userLocation.city);
  }, [userLocation]); // eslint-disable-line react-hooks/exhaustive-deps

  function addTag() {
    const t = tagInput.trim().toLowerCase();
    if (t && !tags.includes(t)) setTags([...tags, t]);
    setTagInput("");
  }

  async function handleSubmit() {
    if (!submitLock.current.acquire()) return;
    try {
      await publish();
    } finally {
      submitLock.current.release();
    }
  }

  async function publish() {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      navigate("/login");
      return;
    }
    setError("");
    if (!title.trim()) {
      setError(
        listingKind === "shop"
          ? "Please enter the shop's listing headline"
          : "Please enter a product title",
      );
      return;
    }
    // A price is what the buyer pays: zero, a negative and a non-number are all
    // refused here rather than stored and rendered as an offer.
    const priceCheck =
      listingKind === "material" ? checkListingPrice(price) : { ok: true as const };
    if (!priceCheck.ok) {
      setError(priceCheck.error ?? "Please enter a price");
      return;
    }
    // A shop has no price, quantity or "was" price: whatever was typed on the
    // material side before switching is hidden, so it is neither checked nor
    // published.
    const isMaterial = listingKind === "material";
    const compareCheck = isMaterial
      ? checkCompareAtPrice(compareAtPrice, priceCheck.value)
      : { ok: true as const, value: undefined };
    if (!compareCheck.ok) {
      setError(compareCheck.error ?? "Check the compare-at price");
      return;
    }
    // An unticked delivery box has no fee, whatever was typed before.
    const feeCheck = deliveryAvailable
      ? checkDeliveryFee(deliveryFee)
      : { ok: true as const, value: undefined };
    if (!feeCheck.ok) {
      setError(feeCheck.error ?? "Check the delivery fee");
      return;
    }
    const quantityCheck = isMaterial
      ? checkQuantity(quantity)
      : { ok: true as const, value: 1 };
    if (!quantityCheck.ok) {
      setError(quantityCheck.error ?? "Check the quantity");
      return;
    }
    if (listingKind === "shop" && !businessName.trim()) {
      setError("Please enter the shop name");
      return;
    }
    // Buyers call and WhatsApp the shop from its page, which dials the number
    // in international form; a number that cannot be read for the listing's
    // country would publish a shop nobody can reach.
    if (
      listingKind === "shop" &&
      contactPhone.trim() &&
      !toE164(contactPhone, country === "OTHER" ? null : country)
    ) {
      setError(
        country === "OTHER"
          ? "Enter the phone number with its country code, for example +233 24 123 4567."
          : "We could not read that phone number. Check it, or enter it with its country code.",
      );
      return;
    }
    // A material is bought from its photograph. A shop is found by its name,
    // hours and address, so a storefront photograph is welcome but optional.
    if (listingKind === "material" && images.length === 0) {
      setError("Please upload at least one product image");
      return;
    }

    setSubmitting(true);
    try {
      const product = await createProduct({
        seller_id: user.id,
        title: title.trim(),
        description: description.trim() || undefined,
        category_id: categoryId || undefined,
        listing_kind: listingKind,
        business_name: listingKind === "shop" ? businessName.trim() : undefined,
        opening_hours:
          listingKind === "shop" ? openingHours.trim() || undefined : undefined,
        contact_phone:
          listingKind === "shop" ? contactPhone.trim() || undefined : undefined,
        address:
          listingKind === "shop" ? address.trim() || undefined : undefined,
        price: priceCheck.value,
        compare_at_price: compareCheck.value,
        currency: market.currencyCode,
        negotiable: isMaterial ? negotiable : false,
        condition: isMaterial ? condition : "new",
        quantity: quantityCheck.value ?? 1,
        unit: isMaterial ? unit.trim() || undefined : undefined,
        images,
        primary_image_idx: 0,
        location_country: country === "OTHER" ? undefined : country,
        location_state: state || undefined,
        location_city: city || undefined,
        location_area: area || undefined,
        latitude: userLocation?.latitude || undefined,
        longitude: userLocation?.longitude || undefined,
        delivery_available: deliveryAvailable,
        delivery_fee: feeCheck.value,
        pickup_available: pickupAvailable,
        tags,
        brand: isMaterial ? brand.trim() || undefined : undefined,
      });
      navigate(`/marketplace/products/${product.id}/`);
    } catch (e) {
      setError(
        getSafeError(
          e,
          listingKind === "shop" ? "Failed to publish shop" : "Failed to post product",
        ),
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <PageHeader
        variant="data"
        breadcrumbs={[
          { label: "Home", path: "/" },
          { label: tr("Marketplace"), path: "/marketplace" },
          { label: tr("Post a Product") },
        ]}
        eyebrow={tr("Marketplace")}
        title={
          listingKind === "shop"
            ? tr("Add Your Shop to the Marketplace")
            : tr("Post a Product for Sale")
        }
        subtitle={
          listingKind === "shop"
            ? "A shop, depot or showroom customers can visit, call or message."
            : "Building materials, painting supplies, interior design products, tools and more."
        }
        backTo="/marketplace/products/my/"
        backLabel={tr("My Products")}
      />

      <Container className="max-w-3xl pb-12 pt-6">
        <div className="space-y-5 rounded-xl border border-border p-6 dark:border-white/10">
          {/* Material or shop */}
          <div>
            <span className="text-sm font-medium text-card-foreground dark:text-muted-foreground/60">
              {tr("What are you listing?")}
            </span>
            <div
              role="radiogroup"
              aria-label={tr("What are you listing?")}
              className="mt-1 grid grid-cols-2 gap-2"
            >
              {[
                {
                  kind: "material" as const,
                  label: tr("Material or product"),
                  detail: "Sold by quantity, with a price",
                },
                {
                  kind: "shop" as const,
                  label: tr("Shop or business"),
                  detail: "Customers visit, call or message",
                },
              ].map((option) => (
                <button
                  key={option.kind}
                  type="button"
                  role="radio"
                  aria-checked={listingKind === option.kind}
                  onClick={() => {
                    setListingKind(option.kind);
                    setError("");
                    // Keep the choice in the address, so a refresh or a shared
                    // link opens the same form.
                    const next = new URLSearchParams(searchParams);
                    if (option.kind === "shop") next.set("kind", "shop");
                    else next.delete("kind");
                    setSearchParams(next, { replace: true });
                  }}
                  className={`rounded-lg border p-3 text-left transition-colors ${
                    listingKind === option.kind
                      ? "border-primary bg-primary/5"
                      : "border-border hover:border-brand-purple/60 dark:border-white/10"
                  }`}
                >
                  <span className="flex items-center gap-1.5 text-sm font-semibold text-foreground dark:text-primary-foreground">
                    {option.kind === "shop" && (
                      <Store aria-hidden="true" className="h-4 w-4" />
                    )}
                    {option.label}
                  </span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">
                    {option.detail}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Title */}
          <div>
            <label className="text-sm font-medium text-card-foreground dark:text-muted-foreground/60">
              {listingKind === "shop"
                ? tr("Shop listing headline *")
                : tr("Product Title *")}
            </label>
            <input
              aria-label={
                listingKind === "shop"
                  ? "Listing headline *"
                  : "Product Title *"
              }
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                listingKind === "shop"
                  ? "e.g. Eze Building Materials, Ogba"
                  : "e.g. Dulux Vinyl Matt Emulsion, 4 Litres (White)"
              }
              className="mt-1 w-full rounded-lg border border-border px-3 py-2.5 text-sm dark:border-white/10 dark:bg-background dark:text-primary-foreground"
            />
          </div>

          {/* Category + Brand */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="text-sm font-medium text-card-foreground dark:text-muted-foreground/60">
                {tr("Category")}
              </label>
              <select
                aria-label={tr("Category")}
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-border px-3 py-2.5 text-sm dark:border-white/10 dark:bg-background dark:text-primary-foreground"
              >
                <option value="">{tr("Select category")}</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
{listingKind === "material" && (
            <div>
              <label className="text-sm font-medium text-card-foreground dark:text-muted-foreground/60">
                {tr("Brand")}
              </label>
              <input
                aria-label={tr("Brand")}
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="e.g. Dulux"
                className="mt-1 w-full rounded-lg border border-border px-3 py-2.5 text-sm dark:border-white/10 dark:bg-background dark:text-primary-foreground"
              />
            </div>
            )}
          </div>

          {/* Description */}
          <div>
            <label className="text-sm font-medium text-card-foreground dark:text-muted-foreground/60">
              {tr("Description")}
            </label>
            <textarea
              aria-label={tr("Description")}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={
                listingKind === "shop"
                  ? tr(
                      "What the shop sells, brands stocked, services such as delivery or cutting...",
                    )
                  : tr(
                      "Describe the product, condition, specifications, what's included...",
                    )
              }
              rows={4}
              className="mt-1 w-full rounded-lg border border-border px-3 py-2.5 text-sm dark:border-white/10 dark:bg-background dark:text-primary-foreground"
            />
          </div>

          {/* A shop is a place and a phone number, not a price and a quantity. */}
          {listingKind === "shop" && (
            <div className="space-y-4 rounded-lg border border-primary/20 bg-primary/5 p-4">
              <div>
                <label
                  htmlFor="shop-name"
                  className="text-sm font-medium text-card-foreground dark:text-muted-foreground/60"
                >
                  {tr("Shop name *")}
                </label>
                <input
                  id="shop-name"
                  aria-label={tr("Shop name *")}
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  placeholder="e.g. Eze Building Materials"
                  className="mt-1 w-full rounded-lg border border-border px-3 py-2.5 text-sm dark:border-white/10 dark:bg-background dark:text-primary-foreground"
                />
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="shop-hours"
                    className="text-sm font-medium text-card-foreground dark:text-muted-foreground/60"
                  >
                    {tr("Opening hours")}
                  </label>
                  <input
                    id="shop-hours"
                    aria-label={tr("Opening hours")}
                    value={openingHours}
                    onChange={(e) => setOpeningHours(e.target.value)}
                    placeholder="Mon to Sat, 8am to 6pm"
                    className="mt-1 w-full rounded-lg border border-border px-3 py-2.5 text-sm dark:border-white/10 dark:bg-background dark:text-primary-foreground"
                  />
                </div>
                <div>
                  <label
                    htmlFor="shop-phone"
                    className="text-sm font-medium text-card-foreground dark:text-muted-foreground/60"
                  >
                    {tr("Phone or WhatsApp")}
                  </label>
                  <input
                    id="shop-phone"
                    aria-label={tr("Phone or WhatsApp")}
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    placeholder="0803 000 0000"
                    className="mt-1 w-full rounded-lg border border-border px-3 py-2.5 text-sm dark:border-white/10 dark:bg-background dark:text-primary-foreground"
                  />
                </div>
              </div>
              <div>
                <label
                  htmlFor="shop-address"
                  className="text-sm font-medium text-card-foreground dark:text-muted-foreground/60"
                >
                  {tr("Shop address")}
                </label>
                <input
                  id="shop-address"
                  aria-label={tr("Shop address")}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="12 Ogba Road, Ikeja, Lagos"
                  className="mt-1 w-full rounded-lg border border-border px-3 py-2.5 text-sm dark:border-white/10 dark:bg-background dark:text-primary-foreground"
                />
              </div>
            </div>
          )}

          {/* Price + Condition */}
          <div
            hidden={listingKind === "shop"}
            className={
              listingKind === "shop"
                ? "hidden"
                : "grid grid-cols-1 gap-4 sm:grid-cols-3"
            }
          >
            <div>
              <label className="text-sm font-medium text-card-foreground dark:text-muted-foreground/60">
                Price ({priceSymbol}) *
              </label>
              <input
                aria-label={`Price (${priceSymbol}) *`}
                type="number"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="e.g. 15000"
                className="mt-1 w-full rounded-lg border border-border px-3 py-2.5 text-sm dark:border-white/10 dark:bg-background dark:text-primary-foreground"
              />
            </div>
            <div>
              <label className="text-sm font-medium text-card-foreground dark:text-muted-foreground/60">
                {tr("Compare-at Price")}
              </label>
              <input
                aria-label={tr("Compare-at Price")}
                type="number"
                value={compareAtPrice}
                onChange={(e) => setCompareAtPrice(e.target.value)}
                placeholder="e.g. 20000"
                className="mt-1 w-full rounded-lg border border-border px-3 py-2.5 text-sm dark:border-white/10 dark:bg-background dark:text-primary-foreground"
              />
            </div>
            <div>
              <label className="text-sm font-medium text-card-foreground dark:text-muted-foreground/60">
                {tr("Condition")}
              </label>
              <select
                aria-label={tr("Condition")}
                value={condition}
                onChange={(e) =>
                  setCondition(e.target.value as ProductCondition)
                }
                className="mt-1 w-full rounded-lg border border-border px-3 py-2.5 text-sm dark:border-white/10 dark:bg-background dark:text-primary-foreground"
              >
                {CONDITIONS.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Quantity + Unit + Negotiable */}
          <div
            hidden={listingKind === "shop"}
            className={
              listingKind === "shop"
                ? "hidden"
                : "grid grid-cols-1 gap-4 sm:grid-cols-3"
            }
          >
            <div>
              <label className="text-sm font-medium text-card-foreground dark:text-muted-foreground/60">
                {tr("Quantity")}
              </label>
              <input
                aria-label={tr("Quantity")}
                type="number"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                min="1"
                className="mt-1 w-full rounded-lg border border-border px-3 py-2.5 text-sm dark:border-white/10 dark:bg-background dark:text-primary-foreground"
              />
            </div>
            <div>
              <label className="text-sm font-medium text-card-foreground dark:text-muted-foreground/60">
                {tr("Unit")}
              </label>
              <input
                aria-label={tr("Unit")}
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                placeholder="e.g. bag, litre, piece"
                className="mt-1 w-full rounded-lg border border-border px-3 py-2.5 text-sm dark:border-white/10 dark:bg-background dark:text-primary-foreground"
              />
            </div>
            <div className="flex items-end pb-2">
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={negotiable}
                  onChange={(e) => setNegotiable(e.target.checked)}
                  className="rounded"
                />
                <span className="text-card-foreground dark:text-muted-foreground/60">
                  {tr("Price negotiable")}
                </span>
              </label>
            </div>
          </div>

          {/* Photographs */}
          <ImageUploadField
            value={images}
            onChange={setImages}
            max={8}
            required={listingKind === "material"}
            label={
              listingKind === "shop"
                ? tr("Storefront photographs")
                : undefined
            }
            hint={
              listingKind === "shop"
                ? tr(
                    "Optional. A photo of the shopfront or shelves helps customers recognise it.",
                  )
                : undefined
            }
            folder={listingKind === "shop" ? "shops" : "materials"}
          />

          {/* Location */}
          <div className="mb-2">
            <LocationPicker
              onLocationChange={setUserLocation}
              showRadius={false}
              compact
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="text-sm font-medium text-card-foreground dark:text-muted-foreground/60">
                {tr("Country")}
              </label>
              <select
                aria-label={tr("Country")}
                value={country}
                onChange={(e) => {
                  countryChosen.current = true;
                  // A region belongs to its country: Greater Accra is not a
                  // Nigerian state, so it never travels to the next country.
                  if (e.target.value !== country) setState("");
                  setCountry(e.target.value);
                }}
                className="mt-1 w-full rounded-lg border border-border px-3 py-2.5 text-sm dark:border-white/10 dark:bg-background dark:text-primary-foreground"
              >
                {COUNTRY_OPTIONS.map((g) => (
                  <optgroup key={g.group} label={g.group}>
                    {g.countries.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.name}
                      </option>
                    ))}
                  </optgroup>
                ))}
                <option value="OTHER">
                  {tr("Other (specify in city/area)")}
                </option>
              </select>
            </div>
            <div>
              <label className="text-sm font-medium text-card-foreground dark:text-muted-foreground/60">
                {tr("State / Region")}
              </label>
              {country === "NG" ? (
                <select
                  aria-label={tr("State / Region")}
                  value={state}
                  onChange={(e) => setState(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-border px-3 py-2.5 text-sm dark:border-white/10 dark:bg-background dark:text-primary-foreground"
                >
                  <option value="">{tr("Select state")}</option>
                  {NIGERIAN_STATES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              ) : getRegions(country) ? (
                <select
                  aria-label={tr("State / Region")}
                  value={state}
                  onChange={(e) => setState(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-border px-3 py-2.5 text-sm dark:border-white/10 dark:bg-background dark:text-primary-foreground"
                >
                  <option value="">{tr("Select region")}</option>
                  {getRegions(country)!.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  aria-label={tr("State / Region")}
                  type="text"
                  value={state}
                  onChange={(e) => setState(e.target.value)}
                  placeholder={tr("Region, e.g. Greater Accra")}
                  className="mt-1 w-full rounded-lg border border-border px-3 py-2.5 text-sm dark:border-white/10 dark:bg-background dark:text-primary-foreground"
                />
              )}
            </div>
            <div>
              <label className="text-sm font-medium text-card-foreground dark:text-muted-foreground/60">
                {tr("City")}
              </label>
              <input
                aria-label={tr("City")}
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="e.g. Lekki"
                className="mt-1 w-full rounded-lg border border-border px-3 py-2.5 text-sm dark:border-white/10 dark:bg-background dark:text-primary-foreground"
              />
            </div>
            <div>
              <label className="text-sm font-medium text-card-foreground dark:text-muted-foreground/60">
                {tr("Area")}
              </label>
              <input
                aria-label={tr("Area")}
                value={area}
                onChange={(e) => setArea(e.target.value)}
                placeholder="e.g. Phase 1"
                className="mt-1 w-full rounded-lg border border-border px-3 py-2.5 text-sm dark:border-white/10 dark:bg-background dark:text-primary-foreground"
              />
            </div>
          </div>

          {/* Delivery / Pickup */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={deliveryAvailable}
                  onChange={(e) => setDeliveryAvailable(e.target.checked)}
                  className="rounded"
                />
                <span className="text-card-foreground dark:text-muted-foreground/60">
                  {tr("Delivery available")}
                </span>
              </label>
              {deliveryAvailable && (
                <input
                  aria-label={`Delivery fee (${priceSymbol})`}
                  type="number"
                  value={deliveryFee}
                  onChange={(e) => setDeliveryFee(e.target.value)}
                  placeholder={`Delivery fee (${priceSymbol})`}
                  className="w-full rounded-lg border border-border px-3 py-2 text-sm dark:border-white/10 dark:bg-background dark:text-primary-foreground"
                />
              )}
            </div>
            <div>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={pickupAvailable}
                  onChange={(e) => setPickupAvailable(e.target.checked)}
                  className="rounded"
                />
                <span className="text-card-foreground dark:text-muted-foreground/60">
                  {tr("Pickup available")}
                </span>
              </label>
            </div>
          </div>

          {/* Tags */}
          <div>
            <div className="text-sm font-medium text-card-foreground dark:text-muted-foreground/60">
              {tr("Tags")}
            </div>
            <div
              role="group"
              aria-label={tr("Tags")}
              className="mt-1 flex flex-wrap gap-1"
            >
              {tags.map((t) => (
                <span
                  key={t}
                  className="inline-flex items-center gap-1 rounded-md bg-primary/10 px-2 py-1 text-xs text-brand-purple"
                >
                  {t}
                  <Button
                    variant="ghost"
                    aria-label={`Remove tag ${t}`}
                    onClick={() => setTags(tags.filter((x) => x !== t))}
                    className="text-brand-purple/60 hover:text-brand-purple"
                  >
                    <X aria-hidden="true" className="h-3 w-3" />
                  </Button>
                </span>
              ))}
            </div>
            <div className="mt-1 flex gap-2">
              <input
                aria-label={tr("Add a tag and press Enter")}
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={(e) =>
                  e.key === "Enter" && (e.preventDefault(), addTag())
                }
                placeholder={tr("Add a tag and press Enter")}
                className="flex-1 rounded-lg border border-border px-3 py-2 text-sm dark:border-white/10 dark:bg-background dark:text-primary-foreground"
              />
              <Button
                variant="ghost"
                aria-label="Add tag"
                onClick={addTag}
                className="rounded-lg border border-border px-3 py-2 text-sm dark:border-white/10"
              >
                <Plus aria-hidden="true" className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {error && (
            <p role="alert" className="text-sm text-red-500">
              {error}
            </p>
          )}

          <div className="flex gap-3 border-t border-border/50 pt-4 dark:border-white/5">
            <Button
              variant="default"
              onClick={handleSubmit}
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold hover:bg-primary/90 disabled:opacity-50"
            >
              {submitting ? (
                <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
              ) : (
                <Send aria-hidden="true" className="h-4 w-4" />
              )}
              {listingKind === "shop" ? tr("Publish shop") : tr("Post Product")}
            </Button>
            <Button
              variant="ghost"
              onClick={() => navigate("/marketplace")}
              className="rounded-lg border border-border px-5 py-2.5 text-sm font-medium text-muted-foreground dark:border-white/10 dark:text-muted-foreground/80"
            >
              {tr("Cancel")}
            </Button>
          </div>
        </div>
      </Container>
    </>
  );
}
