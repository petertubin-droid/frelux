import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Loader2, Save, Store } from "lucide-react";

import Container from "@/components/ui/Container";
import PageHeader from "@/components/ui/PageHeader";
import ImageUploadField from "@/components/marketplace/ImageUploadField";
import { Button } from "@/components/ui/shadcn/button";
import { useLanguage } from "@/lib/i18n";
import { useSeo } from "@/lib/seo";
import { getSafeError } from "@/lib/safeError";
import { supabase } from "@/lib/supabase";
import { fetchProduct, updateProduct } from "@/lib/marketplace-products";
import { toE164 } from "@/lib/phone/msisdn";
import type { DbMarketplaceProduct } from "@/types/marketplace-products";

/**
 * Editing a shop is not editing a bag of cement.
 *
 * A shop has a name, opening hours, a phone number and an address, and no
 * single price, so the material form (price, condition, stock, brand) asked the
 * owner for things a shop does not have and hid the things it does. This screen
 * asks only the shop's own fields, and refuses to edit a material.
 */
export default function EditShop() {
  const { t: tr } = useLanguage();
  const { id = "" } = useParams();
  const navigate = useNavigate();

  const [product, setProduct] = useState<DbMarketplaceProduct | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [signedOut, setSignedOut] = useState(false);
  // Only a failed read is worth retrying; "not yours" or "a material" is not.
  const [retryable, setRetryable] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  // One save at a time: a double tap must not send two updates.
  const savingRef = useRef(false);

  const [businessName, setBusinessName] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [openingHours, setOpeningHours] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [images, setImages] = useState<string[]>([]);

  useSeo({
    title: "Edit your shop, FRELUX Marketplace",
    description:
      "Update your shop's name, opening hours, phone and photographs.",
    canonicalPath: `/marketplace/shops/${id}/edit/`,
  });

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError("");
    setSignedOut(false);
    setRetryable(false);
    (async () => {
      try {
        const found = await fetchProduct(id);
        if (!alive) return;
        if (!found) {
          setError("That shop could not be found.");
          return;
        }
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!alive) return;
        if (!user) {
          // Signed out is not "someone else's shop": ask them to sign in
          // and bring them back here.
          setSignedOut(true);
          setError("Sign in to edit your shop.");
          return;
        }
        if (found.seller_id !== user.id) {
          setError("This shop belongs to another account.");
          return;
        }
        if (found.listing_kind !== "shop") {
          setError(
            "This listing is a material, so it is edited with the product form.",
          );
          return;
        }
        setProduct(found);
        setBusinessName(found.business_name ?? "");
        setTitle(found.title);
        setDescription(found.description ?? "");
        setOpeningHours(found.opening_hours ?? "");
        setContactPhone(found.contact_phone ?? "");
        setAddress(found.address ?? "");
        setCity(found.location_city ?? "");
        setImages(found.images ?? []);
      } catch (err) {
        if (alive) {
          setError(getSafeError(err, "Could not load this shop."));
          setRetryable(true);
        }
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [id, loadAttempt]);

  // Any edit after a save means the "Saved" line no longer describes the form.
  function edit(setter: (v: string) => void) {
    return (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      setter(e.target.value);
      setSaved(false);
    };
  }

  async function handleSave(event: React.FormEvent) {
    event.preventDefault();
    if (!product || savingRef.current) return;
    setSaved(false);
    if (!businessName.trim()) {
      setError("Enter the shop's name.");
      return;
    }
    if (!openingHours.trim()) {
      setError("Say when the shop is open, so a customer knows when to come.");
      return;
    }
    if (!contactPhone.trim()) {
      setError("Enter the phone number a customer should call.");
      return;
    }
    // The shop page dials this number in international form for Call and
    // WhatsApp, read against the listing's country, exactly as when the shop
    // was posted. A number that cannot be read would leave a shop nobody
    // can reach.
    const country = product.location_country?.toUpperCase() || null;
    if (!toE164(contactPhone, country)) {
      setError(
        country
          ? "We could not read that phone number. Check it, or enter it with its country code."
          : "Enter the phone number with its country code, for example +233 24 123 4567.",
      );
      return;
    }
    savingRef.current = true;
    setSaving(true);
    setError("");
    setSaved(false);
    try {
      await updateProduct(product.id, {
        title: title.trim() || businessName.trim(),
        business_name: businessName.trim(),
        description: description.trim() || null,
        opening_hours: openingHours.trim(),
        contact_phone: contactPhone.trim(),
        address: address.trim() || null,
        location_city: city.trim() || null,
        images,
      });
      setSaved(true);
    } catch (err) {
      setError(getSafeError(err, "Could not save this shop."));
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  return (
    <>
      <PageHeader
        variant="data"
        breadcrumbs={[
          { label: "Home", path: "/" },
          { label: tr("Marketplace"), path: "/marketplace/" },
          { label: tr("My Listings"), path: "/marketplace/my-products/" },
          { label: tr("Edit Shop") },
        ]}
        eyebrow={tr("Marketplace")}
        title={tr("Edit your shop")}
        subtitle={tr(
          "The name, hours, phone and photographs a customer sees before they travel to you.",
        )}
        backTo="/marketplace/my-products/"
        backLabel={tr("My Listings")}
      />

      <Container className="max-w-3xl pb-12 pt-6">
        {loading ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
            {tr("Loading your shop…")}
          </p>
        ) : !product ? (
          <div className="rounded-xl border border-border p-6 dark:border-white/10">
            <p role="alert" className="text-sm text-foreground">
              {error}
            </p>
            {signedOut ? (
              <Link
                to={`/login?redirect=${encodeURIComponent(`/marketplace/shops/${id}/edit/`)}`}
                className="mt-3 mr-4 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-purple"
              >
                {tr("Sign in")}
              </Link>
            ) : null}
            {retryable ? (
              <Button
                type="button"
                variant="outline"
                className="mt-3 mr-4"
                onClick={() => setLoadAttempt((n) => n + 1)}
              >
                {tr("Try again")}
              </Button>
            ) : null}
            <Link
              to="/marketplace/my-products/"
              className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-purple"
            >
              <ArrowLeft aria-hidden="true" className="h-4 w-4" />
              {tr("Back to my listings")}
            </Link>
          </div>
        ) : (
          <form
            onSubmit={handleSave}
            className="space-y-5 rounded-xl border border-border p-6 dark:border-white/10"
          >
            <div className="flex items-center gap-2 text-sm font-semibold text-brand-purple">
              <Store aria-hidden="true" className="h-4 w-4" />
              {tr("Shop details")}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="shop-name"
                  className="text-sm font-medium text-card-foreground dark:text-muted-foreground/60"
                >
                  {tr("Shop name")} *
                </label>
                <input
                  id="shop-name"
                  value={businessName}
                  onChange={edit(setBusinessName)}
                  className="mt-1 w-full rounded-lg border border-border px-3 py-2.5 text-sm dark:border-white/10 dark:bg-background"
                />
              </div>
              <div>
                <label
                  htmlFor="shop-hours"
                  className="text-sm font-medium text-card-foreground dark:text-muted-foreground/60"
                >
                  {tr("Opening hours")} *
                </label>
                <input
                  id="shop-hours"
                  value={openingHours}
                  onChange={edit(setOpeningHours)}
                  placeholder="Mon to Sat, 8am to 6pm"
                  className="mt-1 w-full rounded-lg border border-border px-3 py-2.5 text-sm dark:border-white/10 dark:bg-background"
                />
              </div>
              <div>
                <label
                  htmlFor="shop-phone"
                  className="text-sm font-medium text-card-foreground dark:text-muted-foreground/60"
                >
                  {tr("Phone a customer calls")} *
                </label>
                <input
                  id="shop-phone"
                  inputMode="tel"
                  value={contactPhone}
                  onChange={edit(setContactPhone)}
                  className="mt-1 w-full rounded-lg border border-border px-3 py-2.5 text-sm dark:border-white/10 dark:bg-background"
                />
              </div>
              <div>
                <label
                  htmlFor="shop-city"
                  className="text-sm font-medium text-card-foreground dark:text-muted-foreground/60"
                >
                  {tr("City")}
                </label>
                <input
                  id="shop-city"
                  value={city}
                  onChange={edit(setCity)}
                  className="mt-1 w-full rounded-lg border border-border px-3 py-2.5 text-sm dark:border-white/10 dark:bg-background"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="shop-address"
                className="text-sm font-medium text-card-foreground dark:text-muted-foreground/60"
              >
                {tr("Address")}
              </label>
              <input
                id="shop-address"
                value={address}
                onChange={edit(setAddress)}
                placeholder="12 Aba Road, Port Harcourt"
                className="mt-1 w-full rounded-lg border border-border px-3 py-2.5 text-sm dark:border-white/10 dark:bg-background"
              />
            </div>

            <div>
              <label
                htmlFor="shop-headline"
                className="text-sm font-medium text-card-foreground dark:text-muted-foreground/60"
              >
                {tr("What the shop sells")}
              </label>
              <input
                id="shop-headline"
                value={title}
                onChange={edit(setTitle)}
                placeholder="Paints, tiles and plumbing fittings"
                className="mt-1 w-full rounded-lg border border-border px-3 py-2.5 text-sm dark:border-white/10 dark:bg-background"
              />
            </div>

            <div>
              <label
                htmlFor="shop-description"
                className="text-sm font-medium text-card-foreground dark:text-muted-foreground/60"
              >
                {tr("Description")}
              </label>
              <textarea
                id="shop-description"
                rows={4}
                value={description}
                onChange={edit(setDescription)}
                placeholder="Brands stocked, delivery, who to ask for when you arrive."
                className="mt-1 w-full rounded-lg border border-border px-3 py-2.5 text-sm dark:border-white/10 dark:bg-background"
              />
            </div>

            <ImageUploadField
              value={images}
              onChange={(next) => {
                setImages(next);
                setSaved(false);
              }}
              max={8}
              label={tr("Shop photographs")}
              hint={tr(
                "The shopfront, the counter, the shelves. Upload, pick from the gallery, or paste a link.",
              )}
              folder="shops"
            />

            {error ? (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            ) : null}
            {saved ? (
              <p role="status" className="text-sm font-medium text-emerald-700">
                {tr("Saved. Your shop is updated on the marketplace.")}
              </p>
            ) : null}

            <div className="flex flex-wrap items-center gap-3">
              <Button type="submit" disabled={saving}>
                {saving ? (
                  <Loader2
                    aria-hidden="true"
                    className="h-4 w-4 animate-spin"
                  />
                ) : (
                  <Save aria-hidden="true" className="h-4 w-4" />
                )}
                {tr("Save shop")}
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={() => navigate(`/marketplace/products/${product.id}/`)}
              >
                {tr("View listing")}
              </Button>
            </div>
          </form>
        )}
      </Container>
    </>
  );
}
