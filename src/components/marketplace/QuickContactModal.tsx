import { useState } from "react";
import {
  X,
  Phone,
  MessageSquare,
  Mail,
  MapPin,
  ShieldCheck,
  Check,
  Copy,
  ExternalLink,
  Truck,
  Building2,
  Clock,
} from "lucide-react";
import type { DbMarketplaceProduct } from "@/types/marketplace-products";
import { extractSupplierSpecs } from "@/types/marketplace-products";
import { formatByCode } from "@/lib/international/currency-format";
import { getCategoryFallbackIllustration } from "@/lib/marketplace-images";

interface QuickContactModalProps {
  isOpen: boolean;
  onClose: () => void;
  product: DbMarketplaceProduct;
}

export default function QuickContactModal({
  isOpen,
  onClose,
  product,
}: QuickContactModalProps) {
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const specs = extractSupplierSpecs(product.specs);
  const supplierName =
    specs.supplier_name ||
    product.seller?.full_name ||
    "Verified Material Supplier";
  const phone = specs.contact_phone || "+234 800 000 0000";
  const whatsapp = specs.contact_whatsapp || specs.contact_phone;
  const email = specs.contact_email;
  const contactPerson = specs.contact_person;
  const address =
    specs.supplier_address ||
    [product.location_area, product.location_city, product.location_state]
      .filter(Boolean)
      .join(", ");

  const cleanPhone = (whatsapp || phone).replace(/[^0-9]/g, "");

  const inquiryText = encodeURIComponent(
    `Hello ${supplierName}, I am contacting you from FRELUX Marketplace regarding "${product.title}" (${formatByCode(product.price, product.currency)} / ${product.unit || "unit"}). Is this available for immediate order/delivery to my site?`,
  );
  const whatsappUrl = `https://wa.me/${cleanPhone}?text=${inquiryText}`;

  const imageSrc =
    product.images?.[0] ||
    getCategoryFallbackIllustration(
      product.category?.slug,
      product.brand || undefined,
    );

  async function handleCopyPhone() {
    try {
      await navigator.clipboard.writeText(phone);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // ignore
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-contact-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200"
    >
      <div className="relative w-full max-w-lg overflow-hidden rounded-2xl border border-border/70 bg-card p-6 shadow-2xl dark:border-white/10 dark:bg-card">
        {/* Close Button */}
        <button
          onClick={onClose}
          aria-label="Close dialog"
          className="absolute right-4 top-4 rounded-full p-2 text-muted-foreground transition hover:bg-muted hover:text-foreground"
        >
          <X className="h-5 w-5" />
        </button>

        {/* Modal Header */}
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-brand-purple">
          <ShieldCheck className="h-4 w-4 text-emerald-500" />
          <span>Verified Supplier Contact</span>
        </div>
        <h2
          id="quick-contact-title"
          className="mt-1 text-xl font-bold text-foreground dark:text-primary-foreground"
        >
          {supplierName}
        </h2>
        {contactPerson && (
          <p className="text-xs text-muted-foreground">
            Contact Person:{" "}
            <span className="font-medium text-foreground">{contactPerson}</span>
          </p>
        )}

        {/* Product Summary Preview */}
        <div className="mt-4 flex items-center gap-3 rounded-xl border border-border/50 bg-muted/30 p-3 dark:border-white/5 dark:bg-muted/10">
          <img
            src={imageSrc}
            alt={product.title}
            className="h-14 w-14 shrink-0 rounded-lg object-cover border border-border/40"
          />
          <div className="min-w-0 flex-1">
            <h3 className="truncate text-sm font-semibold text-foreground">
              {product.title}
            </h3>
            <p className="text-xs font-bold text-brand-purple">
              {formatByCode(product.price, product.currency)}
              <span className="text-muted-foreground font-normal">
                {" "}
                / {product.unit || "unit"}
              </span>
            </p>
          </div>
        </div>

        {/* Direct Action Buttons */}
        <div className="mt-5 grid grid-cols-2 gap-3">
          {/* Call Phone */}
          <a
            href={`tel:${phone.replace(/\s+/g, "")}`}
            className="flex items-center justify-center gap-2 rounded-xl bg-brand-purple px-4 py-3 text-sm font-semibold text-white shadow-md transition hover:bg-brand-purple/90"
          >
            <Phone className="h-4 w-4" />
            <span>Call Supplier</span>
          </a>

          {/* WhatsApp Quote */}
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white shadow-md transition hover:bg-emerald-700"
          >
            <MessageSquare className="h-4 w-4" />
            <span>WhatsApp</span>
          </a>
        </div>

        {/* Contact Numbers with Copy */}
        <div className="mt-4 rounded-xl border border-border/60 bg-muted/20 p-3.5 space-y-2 text-sm dark:border-white/5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-foreground font-mono font-medium">
              <Phone className="h-4 w-4 text-muted-foreground" />
              <span>{phone}</span>
            </div>
            <button
              onClick={handleCopyPhone}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-brand-purple hover:bg-brand-purple/10"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-500" />
                  <span className="text-emerald-500">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>

          {email && (
            <div className="flex items-center justify-between pt-1 border-t border-border/40">
              <div className="flex items-center gap-2 text-xs text-foreground truncate">
                <Mail className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                <span className="truncate">{email}</span>
              </div>
              <a
                href={`mailto:${email}?subject=Inquiry for ${encodeURIComponent(product.title)}`}
                className="shrink-0 text-xs font-semibold text-brand-purple hover:underline"
              >
                Send Email
              </a>
            </div>
          )}
        </div>

        {/* Location & Logistics */}
        <div className="mt-4 space-y-2 text-xs text-muted-foreground">
          {address && (
            <div className="flex items-start gap-2">
              <MapPin className="h-4 w-4 shrink-0 text-red-500 mt-0.5" />
              <div className="flex-1">
                <span className="font-semibold text-foreground">
                  Depot / Yard Address:{" "}
                </span>
                <span>{address}</span>
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-0.5 ml-1 text-brand-purple font-medium hover:underline"
                >
                  <span>Open map</span>
                  <ExternalLink className="h-2.5 w-2.5" />
                </a>
              </div>
            </div>
          )}

          {specs.lead_time && (
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 shrink-0 text-amber-500" />
              <span>
                <span className="font-semibold text-foreground">
                  Fulfillment:{" "}
                </span>
                {specs.lead_time}
              </span>
            </div>
          )}

          {specs.min_order_qty && (
            <div className="flex items-center gap-2">
              <Building2 className="h-4 w-4 shrink-0 text-brand-purple" />
              <span>
                <span className="font-semibold text-foreground">
                  Minimum Order:{" "}
                </span>
                {specs.min_order_qty}
              </span>
            </div>
          )}

          {product.delivery_available && (
            <div className="flex items-center gap-2">
              <Truck className="h-4 w-4 shrink-0 text-blue-500" />
              <span>
                <span className="font-semibold text-foreground">
                  Site Delivery:{" "}
                </span>
                {specs.delivery_terms || "Available across state/region"}
              </span>
            </div>
          )}
        </div>

        {/* Guarantee Banner */}
        <div className="mt-5 rounded-lg bg-emerald-500/10 p-2.5 border border-emerald-500/20 text-[11px] text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-500" />
          <span>
            Verified platform listing. Quote directly or pay upon site delivery
            verification.
          </span>
        </div>
      </div>
    </div>
  );
}
