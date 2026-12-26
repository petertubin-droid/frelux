import { digitalCheckoutBlock } from "@/lib/payments/app-store-policy";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, BadgeCheck, Loader2, Rocket } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useSeo } from "@/lib/seo";
import { useLanguage } from "@/lib/i18n";
import { formatByCode } from "@/lib/international/currency-format";
import { getSafeError } from "@/lib/safeError";
import PageHeader from "@/components/ui/PageHeader";
import Container from "@/components/ui/Container";
import { Button } from "@/components/ui/shadcn/button";

interface PackageRow {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  days: number;
  placements: string[] | null;
  price_ngn_minor: number | null;
  price_usd_minor: number | null;
}

const MY_PRODUCTS_PATH = "/marketplace/products/my";

const PLACEMENT_LABELS: Record<string, string> = {
  marketplace_native: "Marketplace grid",
  marketplace_sidebar: "Marketplace sidebar",
  calculator_results: "Calculator result pages",
};

// Products that buyers cannot see must not be sold placement.
const STATUS_BLOCKS: Record<string, string> = {
  paused: "This product is paused. Activate it in My Products before promoting it.",
  sold: "This product is marked sold. Buyers cannot order it, so it cannot be promoted.",
  removed: "This product was removed, so it cannot be promoted.",
};

/** Problems that stop the page; each says what happened in its own words. */
type Blocker =
  | { kind: "load"; message: string }
  | { kind: "missing" }
  | { kind: "not-yours" }
  | { kind: "hidden"; message: string };

// t() has no placeholders, so values are swapped in after translation.
function fill(template: string, values: Record<string, string>) {
  return Object.entries(values).reduce(
    (out, [key, value]) => out.split(`{${key}}`).join(value),
    template,
  );
}

function priceFor(pack: PackageRow, currency: "NGN" | "USD") {
  const minor = Number(
    currency === "NGN" ? pack.price_ngn_minor : pack.price_usd_minor,
  );
  return Number.isFinite(minor) && minor > 0 ? minor : null;
}

/**
 * A seller buys placement for one product.
 *
 * The page only chooses a package. The price it shows comes from the same table
 * the checkout function reads, and the function re-reads it, so what is quoted
 * here is what is charged.
 */
export default function PromoteProduct() {
  const { t, language } = useLanguage();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [productTitle, setProductTitle] = useState("");
  const [currency, setCurrency] = useState<"NGN" | "USD">("NGN");
  const [packages, setPackages] = useState<PackageRow[]>([]);
  const [activeUntil, setActiveUntil] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [blocker, setBlocker] = useState<Blocker | null>(null);
  const [starting, setStarting] = useState<string | null>(null);
  const [payError, setPayError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  // Synchronous guard: two fast clicks must not open two checkouts.
  const startingRef = useRef(false);

  const promotePath = `/marketplace/products/${id}/promote`;
  const toLogin = useCallback(
    () =>
      navigate(`/login?next=${encodeURIComponent(promotePath)}`, {
        replace: true,
      }),
    [navigate, promotePath],
  );

  useSeo({
    title: t("Promote a product, FRELUX Marketplace"),
    description: t(
      "Put your product in front of buyers across the FRELUX marketplace and its calculators.",
    ),
    canonicalPath: promotePath,
    noIndex: true,
  });

  // Coming back from the payment page with the browser's Back button can
  // restore this page with its spinner still turning and every button off.
  useEffect(() => {
    const onShow = (e: PageTransitionEvent) => {
      if (e.persisted) {
        startingRef.current = false;
        setStarting(null);
      }
    };
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, []);

  useEffect(() => {
    let alive = true;
    // A different product in the address must not keep the last one's details.
    setLoading(true);
    setBlocker(null);
    setPayError(null);
    setProductTitle("");
    setPackages([]);
    setActiveUntil(null);
    (async () => {
      try {
        const { data: auth } = await supabase.auth.getUser();
        if (!alive) return;
        const user = auth?.user;
        if (!user) {
          toLogin();
          return;
        }
        const { data: product, error: productError } = await supabase
          .from("marketplace_products")
          .select("id,title,currency,seller_id,status,admin_removed")
          .eq("id", id)
          .maybeSingle();
        if (!alive) return;
        // A failed read is not "not found": it gets Try again.
        if (productError) throw productError;
        if (!product) {
          setBlocker({ kind: "missing" });
          return;
        }
        if (product.seller_id !== user.id) {
          setBlocker({ kind: "not-yours" });
          return;
        }
        setProductTitle(product.title ?? "");
        if (product.admin_removed) {
          setBlocker({
            kind: "hidden",
            message:
              "This product was taken down by FRELUX moderators, so it cannot be promoted.",
          });
          return;
        }
        const status = String(product.status ?? "active");
        if (status !== "active") {
          setBlocker({
            kind: "hidden",
            message:
              STATUS_BLOCKS[status] ??
              "Only products that buyers can see can be promoted.",
          });
          return;
        }

        const [packageRes, liveRes] = await Promise.all([
          supabase
            .from("marketplace_promotion_packages")
            .select(
              "id,slug,name,description,days,placements,price_ngn_minor,price_usd_minor",
            )
            .eq("is_active", true)
            .order("sort_order", { ascending: true }),
          supabase
            .from("marketplace_promotions")
            .select("id,ends_at")
            .eq("product_id", product.id)
            .eq("status", "active")
            .gt("ends_at", new Date().toISOString())
            .order("ends_at", { ascending: false })
            .limit(1),
        ]);
        if (!alive) return;
        if (packageRes.error) throw packageRes.error;
        if (liveRes.error) throw liveRes.error;
        setCurrency(
          String(product.currency || "").toUpperCase() === "NGN"
            ? "NGN"
            : "USD",
        );
        setPackages((packageRes.data ?? []) as PackageRow[]);
        const live = (liveRes.data ?? [])[0] as
          | { ends_at: string | null }
          | undefined;
        setActiveUntil(live?.ends_at ?? null);
      } catch (e) {
        if (alive)
          setBlocker({
            kind: "load",
            message: getSafeError(e, "Could not load promotion options"),
          });
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [id, toLogin, attempt]);

  async function start(packageId: string) {
    if (startingRef.current) return;
    startingRef.current = true;
    setStarting(packageId);
    setPayError(null);
    const stop = (message: string) => {
      setPayError(message);
      setStarting(null);
      startingRef.current = false;
    };
    try {
      // Promotion is a digital service: no outside checkout in the Play app.
      const appBlock = digitalCheckoutBlock();
      if (appBlock) {
        stop(appBlock);
        return;
      }
      const baseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
      if (!baseUrl) {
        stop("Payments are not available right now. Please try again later.");
        return;
      }
      const {
        data: { session },
      } = await supabase.auth.getSession();
      // Without a session the checkout answers 401; send the seller to sign in.
      if (!session?.access_token) {
        startingRef.current = false;
        toLogin();
        return;
      }
      const res = await fetch(`${baseUrl}/functions/v1/promotion-checkout`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: import.meta.env.VITE_SUPABASE_ANON_KEY as string,
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ product_id: id, package_id: packageId }),
      });
      if (res.status === 401) {
        startingRef.current = false;
        toLogin();
        return;
      }
      const payload = await res.json().catch(() => ({}));
      const url =
        typeof payload?.authorization_url === "string"
          ? payload.authorization_url
          : "";
      // Only follow a real https payment address.
      if (!res.ok || !/^https:\/\//i.test(url)) {
        throw new Error(payload?.error || "Could not start the payment");
      }
      window.location.assign(url);
    } catch (e) {
      stop(getSafeError(e, "Could not start the payment"));
    }
  }

  const buyable = packages
    .map((pack) => ({ pack, minor: priceFor(pack, currency) }))
    .filter(
      (row): row is { pack: PackageRow; minor: number } =>
        row.minor !== null && Number(row.pack.days) > 0,
    );
  const activeUntilLabel = activeUntil
    ? new Date(activeUntil).toLocaleDateString(language || undefined, {
        year: "numeric",
        month: "long",
        day: "numeric",
      })
    : "";

  const blockerText = (b: Blocker) => {
    switch (b.kind) {
      case "load":
        return t(b.message);
      case "missing":
        return t("We could not find that product.");
      case "not-yours":
        return t("You can only promote your own products.");
      case "hidden":
        return t(b.message);
    }
  };

  return (
    <>
      <PageHeader
        variant="data"
        breadcrumbs={[
          { label: t("Marketplace"), path: "/marketplace" },
          { label: t("My Products"), path: MY_PRODUCTS_PATH },
          { label: t("Promote") },
        ]}
        eyebrow={t("Marketplace")}
        title={t("Promote this product")}
        subtitle={
          productTitle
            ? `${productTitle} · ${t("paid placement on FRELUX")}`
            : t("paid placement on FRELUX")
        }
      />

      <Container className="max-w-4xl pb-16 pt-6">
        {blocker && (
          <div
            role="alert"
            className="mb-5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200"
          >
            <p>{blockerText(blocker)}</p>
            {blocker.kind === "load" && (
              <button
                type="button"
                onClick={() => setAttempt((n) => n + 1)}
                className="mt-2 text-xs font-semibold underline"
              >
                {t("Try again")}
              </button>
            )}
          </div>
        )}

        {payError && (
          <div
            role="alert"
            className="mb-5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200"
          >
            {t(payError)}
          </div>
        )}

        {activeUntil && !blocker && (
          <p
            role="status"
            className="mb-5 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200"
          >
            {fill(
              t(
                "This product is already promoted until {date}. A new promotion would run at the same time, not after it, so you can buy the next one once this one ends.",
              ),
              { date: activeUntilLabel },
            )}
          </p>
        )}

        {loading ? (
          <div className="flex justify-center py-16" role="status">
            <Loader2
              aria-hidden="true"
              className="h-6 w-6 animate-spin text-brand-purple"
            />
            <span className="sr-only">{t("Loading…")}</span>
          </div>
        ) : blocker ? null : buyable.length === 0 ? (
          <p className="rounded-xl border border-border p-8 text-center text-sm text-muted-foreground">
            {t("No promotion packages are on sale right now.")}
          </p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {buyable.map(({ pack, minor }) => {
              const days = Number(pack.days);
              const daysLabel = `${days} ${days === 1 ? t("day") : t("days")}`;
              return (
                <div
                  key={pack.id}
                  className="flex flex-col rounded-xl border border-border bg-card p-5 dark:border-white/10"
                >
                  <div className="flex items-center gap-2">
                    <Rocket
                      aria-hidden="true"
                      className="h-4 w-4 text-brand-purple"
                    />
                    <h2 className="text-sm font-bold text-foreground dark:text-primary-foreground">
                      {pack.name}
                    </h2>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                    {pack.description ||
                      fill(t("{days} of sponsored placement."), {
                        days: daysLabel,
                      })}
                  </p>
                  <ul className="mt-3 space-y-1">
                    {(pack.placements ?? []).map((placement) => (
                      <li
                        key={placement}
                        className="flex items-center gap-1.5 text-xs text-muted-foreground"
                      >
                        <BadgeCheck
                          aria-hidden="true"
                          className="h-3 w-3 text-emerald-500"
                        />
                        {PLACEMENT_LABELS[placement]
                          ? t(PLACEMENT_LABELS[placement])
                          : placement}
                      </li>
                    ))}
                  </ul>
                  <div className="mt-4 flex items-end justify-between">
                    <div>
                      <p className="text-lg font-bold text-brand-purple">
                        {formatByCode(minor / 100, currency)}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {daysLabel}
                      </p>
                    </div>
                    <Button
                      onClick={() => start(pack.id)}
                      disabled={starting !== null || Boolean(activeUntil)}
                      aria-label={`${t("Pay and promote")}: ${pack.name}`}
                      className="h-8 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground"
                    >
                      {starting === pack.id ? (
                        <>
                          <Loader2
                            aria-hidden="true"
                            className="h-3.5 w-3.5 animate-spin"
                          />
                          <span className="sr-only">
                            {t("Opening payment…")}
                          </span>
                        </>
                      ) : (
                        t("Pay and promote")
                      )}
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <p className="mt-6 text-xs text-muted-foreground">
          {t(
            "Paid placement is labelled Sponsored on the site, and stops on its own when the period ends.",
          )}
        </p>

        <Link
          to={MY_PRODUCTS_PATH}
          className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-brand-purple"
        >
          <ArrowLeft aria-hidden="true" className="h-3.5 w-3.5" />
          {t("Back to my products")}
        </Link>
      </Container>
    </>
  );
}
