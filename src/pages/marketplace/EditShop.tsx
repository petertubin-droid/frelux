import { useEffect, useState } from "react";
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
        if (!user || found.seller_id !== user.id) {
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
        if (alive) setError(getSafeError(err, "Could not load this shop."));
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [id]);

  async function handleSave(event: React.FormEvent) {
    event.preventDefault();
    if (!product) return;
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
            <p className="text-sm text-foreground">{error}</p>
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
                  onChange={(e) => setBusinessName(e.target.value)}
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
                  onChange={(e) => setOpeningHours(e.target.value)}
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
                  onChange={(e) => setContactPhone(e.target.value)}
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
                  onChange={(e) => setCity(e.target.value)}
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
                onChange={(e) => setAddress(e.target.value)}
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
                onChange={(e) => setTitle(e.target.value)}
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
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Brands stocked, delivery, who to ask for when you arrive."
                className="mt-1 w-full rounded-lg border border-border px-3 py-2.5 text-sm dark:border-white/10 dark:bg-background"
              />
            </div>

            <ImageUploadField
              value={images}
              onChange={setImages}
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
