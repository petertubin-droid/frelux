import Container from "@/components/ui/Container";
import PageHeader from "@/components/ui/PageHeader";
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Copy, Check, AlertCircle, Loader2 } from "lucide-react";
import {
  fetchColorBySlug,
  fetchRelatedColors,
  fetchColorCategories,
} from "@/lib/queries";
import { logAnalyticsEvent } from "@/lib/queries";
import { useSeo, useBreadcrumbJsonLd } from "@/lib/seo";
import type { DbColorCombination, DbColorCategory } from "@/types/database";
import AdSlot from "@/components/ui/AdSlot";
import NotFound from "@/pages/NotFound";
import { Button } from "@/components/ui/shadcn/button";
import { useLanguage } from "@/lib/i18n";

type Status = "loading" | "ready" | "error";

export default function ColorDetail() {
  const { t } = useLanguage();
  const { slug } = useParams<{ slug: string }>();
  const [status, setStatus] = useState<Status>("loading");
  const [color, setColor] = useState<DbColorCombination | null>(null);
  const [related, setRelated] = useState<DbColorCombination[]>([]);
  const [categories, setCategories] = useState<DbColorCategory[]>([]);
  const [copied, setCopied] = useState<string | null>(null);

  useBreadcrumbJsonLd([
    { name: "Color library", path: "/colors" },
    {
      name: color?.title ?? "Color combination",
      path: `/colors/${slug ?? ""}`,
    },
  ]);
  useSeo({
    title: color ? `${color.title}: Color Combination` : "Color Combination",
    description:
      color?.description ??
      "View this curated paint color combination with color codes, recommended rooms, and styling tips.",
    canonicalPath: color ? `/colors/${color.slug}` : "/colors",
    ogType: "article",
    ogImage: color?.image_url,
    noIndex: status !== "loading" && (!color || !color.is_published),
  });

  useEffect(() => {
    async function load() {
      if (!slug) return;
      setStatus("loading");
      const { data, error } = await fetchColorBySlug(slug);
      if (error) {
        setStatus("error");
        return;
      }
      if (!data) {
        setStatus("ready");
        setColor(null);
        return;
      }
      setColor(data);
      const [relRes, catRes] = await Promise.all([
        fetchRelatedColors(data.category_ids ?? [], data.id),
        fetchColorCategories(),
      ]);
      setRelated(relRes.data);
      setCategories(catRes.data);
      setStatus("ready");
      logAnalyticsEvent("color_page_viewed", { slug: data.slug });
    }
    load();
  }, [slug]);

  function copy(hex: string) {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(hex);
      setCopied(hex);
      window.setTimeout(() => setCopied((c) => (c === hex ? null : c)), 1500);
    }
  }

  if (status === "loading") {
    return (
      <div className="flex items-center justify-center gap-2 py-32 text-sm text-muted-foreground">
        <Loader2 aria-hidden="true" className="h-5 w-5 animate-spin" /> Loading…
      </div>
    );
  }

  if (status === "error") {
    return (
      <div className="mx-auto max-w-md py-20 text-center">
        <AlertCircle
          aria-hidden="true"
          className="mx-auto h-8 w-8 text-red-400"
        />
        <p className="mt-3 text-sm font-semibold text-red-700">
          Couldn’t load this color combination.
        </p>
        <Link
          to="/colors/"
          className="mt-4 inline-block text-sm font-semibold text-brand-purple hover:underline"
        >
          {t("Back to color ideas")}
        </Link>
      </div>
    );
  }

  if (!color) return <NotFound />;

  const swatches = [
    {
      label: "Main color",
      name: color.main_color_name,
      hex: color.main_color_code,
    },
    {
      label: "Secondary color",
      name: color.secondary_color_name,
      hex: color.secondary_color_code,
    },
    {
      label: "Accent color",
      name: color.accent_color_name,
      hex: color.accent_color_code,
    },
  ];
  const colorCats = categories.filter((c) =>
    (color.category_ids ?? []).includes(c.id),
  );

  return (
    <>
      <PageHeader
        breadcrumbs={[
          { label: t("Home"), path: "/" },
          { label: t("Colour ideas"), path: "/colors/" },
          { label: color.title },
        ]}
        eyebrow={colorCats.map((c) => c.name).join(" · ") || undefined}
        title={color.title}
        subtitle={color.description ?? undefined}
      />

      <Container className="max-w-6xl pb-12 pt-8">
        <div className="grid gap-8 lg:grid-cols-2">
          <div className="overflow-hidden rounded-xl border border-border">
            <img
              src={color.image_url}
              alt={color.title}
              className="h-full w-full object-cover"
              loading="lazy" decoding="async" />
          </div>

          <div>
            <div className="flex flex-wrap gap-1.5">
              {colorCats.map((cat) => (
                <span
                  key={cat.id}
                  className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-brand-purple"
                >
                  {cat.name}
                </span>
              ))}
            </div>
            <div className="mt-6 space-y-3">
              {swatches.map((s) => (
                <div
                  key={s.hex}
                  className="flex items-center gap-4 rounded-lg border border-border bg-card p-3 dark:border-white/5 dark:bg-card"
                >
                  <div
                    className="h-12 w-12 shrink-0 rounded-md ring-1 ring-black/10"
                    style={{ background: s.hex }}
                  />
                  <div className="flex-1">
                    <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground dark:text-muted-foreground">
                      {s.label}
                    </p>
                    <p className="text-sm font-semibold text-foreground dark:text-primary-foreground">
                      {s.name}
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    type="button"
                    onClick={() => copy(s.hex)}
                    className="inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1.5 text-xs font-semibold text-muted-foreground hover:border-border hover:text-brand-purple dark:border-white/5 dark:text-muted-foreground/80 dark:hover:text-brand-purple-lighter"
                  >
                    {copied === s.hex ? (
                      <Check
                        aria-hidden="true"
                        className="h-3.5 w-3.5 text-accent-green"
                      />
                    ) : (
                      <Copy aria-hidden="true" className="h-3.5 w-3.5" />
                    )}
                    {copied === s.hex ? "Copied" : s.hex}
                  </Button>
                </div>
              ))}
            </div>

            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <Info
                label="Recommended rooms"
                value={(color.recommended_rooms ?? []).join(", ") || "N/A"}
              />
              <Info label="Style" value={color.style} />
            </div>
          </div>
        </div>

        <AdSlot slotKey="color_detail_mid" className="my-10" />
        {/* Native banner slot, placement "color_detail_native" */}
        <AdSlot slotKey="color_detail_native" className="my-10" />

        {related.length > 0 && (
          <div>
            <h2 className="text-xl font-bold text-foreground dark:text-primary-foreground">
              {t("Related combinations")}
            </h2>
            <div className="mt-4 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((c) => (
                <Link
                  key={c.id}
                  to={`/colors/${c.slug}/`}
                  className="group overflow-hidden rounded-xl border border-border bg-card transition-all dark:border-white/5 dark:bg-card hover:-translate-y-1 hover:shadow-lg"
                >
                  <div className="relative aspect-[4/3] overflow-hidden">
                    <img
                      src={c.image_url}
                      alt={c.title}
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      loading="lazy" decoding="async" />
                    <div className="absolute bottom-0 left-0 right-0 flex gap-1 bg-background/90 p-2 backdrop-blur">
                      {[
                        c.main_color_code,
                        c.secondary_color_code,
                        c.accent_color_code,
                      ].map((hex) => (
                        <div
                          key={hex}
                          className="h-5 flex-1 rounded ring-1 ring-black/5"
                          style={{ background: hex }}
                        />
                      ))}
                    </div>
                  </div>
                  <div className="p-4">
                    <h3 className="text-base font-bold text-foreground dark:text-primary-foreground">
                      {c.title}
                    </h3>
                    <p className="mt-1 text-sm text-muted-foreground line-clamp-2">
                      {c.description}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}
      </Container>
    </>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border bg-card p-4 dark:border-white/5 dark:bg-white/5 dark:border-white/5 dark:bg-card">
      <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground dark:text-muted-foreground">
        {label}
      </p>
      <p className="mt-1 text-sm text-card-foreground">{value}</p>
    </div>
  );
}
